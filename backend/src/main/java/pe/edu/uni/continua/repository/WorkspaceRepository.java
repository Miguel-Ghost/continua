package pe.edu.uni.continua.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import pe.edu.uni.continua.domain.Models.*;
import pe.edu.uni.continua.domain.RiskEngine;
import java.time.OffsetDateTime;
import java.util.*;

@Repository
public class WorkspaceRepository {
    private final JdbcTemplate jdbc;
    private final RiskEngine risk;
    public WorkspaceRepository(JdbcTemplate jdbc, RiskEngine risk) { this.jdbc = jdbc; this.risk = risk; }

    public User user(String username) {
        return jdbc.queryForObject("SELECT * FROM user_account WHERE username=?", (r,n) ->
            new User(r.getString("username"), r.getString("display_name"), r.getString("role"),
                    r.getObject("tutor_id", Long.class)), username);
    }
    public List<Student> students(User user) {
        String faculty = faculty(user);
        String scope = faculty == null ? "" : " WHERE s.faculty=?";
        Object[] args = faculty == null ? new Object[0] : new Object[]{faculty};
        Map<Long, List<Snapshot>> history = new HashMap<>();
        jdbc.query("SELECT r.* FROM risk_snapshot r JOIN student s ON s.id=r.student_id" + scope + " ORDER BY r.week",
            r -> { history.computeIfAbsent(r.getLong("student_id"), k -> new ArrayList<>()).add(
                new Snapshot(r.getInt("week"), r.getDouble("probability"), r.getInt("academic"),
                    r.getInt("disengagement"), r.getInt("economic"), r.getInt("institutional"), r.getInt("trajectory"))); }, args);
        return jdbc.query("SELECT s.* FROM student s" + scope + " ORDER BY s.name", (r,n) -> {
            List<Snapshot> snapshots = history.getOrDefault(r.getLong("id"), List.of());
            String f = r.getString("faculty");
            return new Student(r.getLong("id"), r.getString("code"), r.getString("name"), r.getString("email"), f,
                r.getString("program"), r.getInt("cycle"), r.getBoolean("opted_out"), r.getBoolean("materialized"),
                snapshots, risk.level(snapshots, f, r.getBoolean("materialized"), r.getBoolean("opted_out")), risk.qualityPassed(f));
        }, args);
    }
    public String faculty(User user) {
        return user.role().equals("TUTOR") ? jdbc.queryForObject("SELECT faculty FROM tutor WHERE id=?", String.class, user.tutorId()) : null;
    }
    public List<Alert> alerts(User user) {
        String faculty = faculty(user);
        String scope = faculty == null ? "" : " WHERE s.faculty=?";
        return jdbc.query("SELECT a.* FROM alert a JOIN student s ON s.id=a.student_id" + scope +
            " ORDER BY CASE a.level WHEN 'HIGH' THEN 0 ELSE 1 END, a.created_at", (r,n) ->
            new Alert(r.getLong("id"), r.getLong("student_id"), r.getString("level"), r.getString("status"),
                r.getBoolean("human_review"), r.getString("dimension"), r.getString("action"),
                r.getObject("created_at", OffsetDateTime.class), r.getObject("due_at", OffsetDateTime.class)),
            faculty == null ? new Object[0] : new Object[]{faculty});
    }
    public List<Tutor> tutors(User user) {
        String faculty = faculty(user);
        return jdbc.query("SELECT t.*, (SELECT COUNT(*) FROM intervention i WHERE i.tutor_id=t.id AND i.status IN ('PLANNED','IN_PROGRESS','REFERRED')) AS active_cases FROM tutor t" +
            (faculty == null ? "" : " WHERE t.faculty=?") + " ORDER BY t.id", (r,n) ->
            new Tutor(r.getLong("id"), r.getString("name"), r.getString("faculty"), r.getInt("capacity"), r.getInt("active_cases")),
            faculty == null ? new Object[0] : new Object[]{faculty});
    }
    public List<Intervention> interventions(User user) {
        String faculty = faculty(user);
        return jdbc.query("SELECT i.*,a.student_id FROM intervention i JOIN alert a ON a.id=i.alert_id JOIN student s ON s.id=a.student_id" +
            (faculty == null ? "" : " WHERE s.faculty=?") + " ORDER BY i.updated_at DESC", (r,n) ->
            new Intervention(r.getLong("id"), r.getLong("alert_id"), r.getLong("student_id"), r.getLong("tutor_id"),
                r.getString("action"), r.getString("status"), r.getString("note"),
                r.getObject("created_at", OffsetDateTime.class), r.getObject("updated_at", OffsetDateTime.class)),
            faculty == null ? new Object[0] : new Object[]{faculty});
    }
    public List<AuditEvent> audit(User user) {
        if (!user.role().equals("ADMIN")) return List.of();
        return jdbc.query("SELECT * FROM audit_event ORDER BY id DESC LIMIT 60", (r,n) ->
            new AuditEvent(r.getLong("id"), r.getString("actor"), r.getString("action"), r.getString("detail"),
                r.getObject("created_at", OffsetDateTime.class)));
    }
    public void audit(String actor, String action, String detail) {
        jdbc.update("INSERT INTO audit_event(actor,action,detail) VALUES (?,?,?)", actor, action, detail);
    }
}
