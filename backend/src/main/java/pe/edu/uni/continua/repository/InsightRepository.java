package pe.edu.uni.continua.repository;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import pe.edu.uni.continua.domain.InsightModels.*;
import pe.edu.uni.continua.service.Commands.ReviewSignal;

@Repository
public class InsightRepository {
    private final JdbcTemplate jdbc;

    public InsightRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public List<CutMetadata> metadata(long studentId) {
        return jdbc.query("SELECT week,model_version,source FROM risk_snapshot WHERE student_id=? ORDER BY week",
            (row, index) -> new CutMetadata(row.getInt("week"), row.getString("model_version"),
                row.getString("source")), studentId);
    }

    public List<SignalReview> reviews(long studentId) {
        return jdbc.query("SELECT * FROM signal_review WHERE student_id=? ORDER BY id DESC",
            (row, index) -> new SignalReview(row.getLong("id"), row.getInt("week"),
                row.getString("dimension"), row.getString("status"), row.getString("note"),
                row.getString("actor"), row.getObject("created_at", OffsetDateTime.class)), studentId);
    }

    public void lockStudent(long studentId) {
        jdbc.queryForObject("SELECT id FROM student WHERE id=? FOR UPDATE", Long.class, studentId);
    }

    public void addReview(long studentId, String actor, ReviewSignal body) {
        jdbc.update("INSERT INTO signal_review(student_id,week,dimension,status,note,actor) VALUES (?,?,?,?,?,?)",
            studentId, body.week(), body.dimension(), body.status(), body.note().trim(), actor);
    }

    public void updateReviewFlag(long studentId, boolean pending, boolean qualityPassed) {
        jdbc.update("UPDATE alert SET human_review=? WHERE student_id=? AND status='ACTIVE'", pending, studentId);
        jdbc.update("UPDATE alert SET human_review=? WHERE student_id=? AND status='QUEUED'",
            pending || !qualityPassed, studentId);
    }

    public boolean hasPendingCurrentReviews(long studentId) {
        Integer count = jdbc.queryForObject("""
            SELECT COUNT(*) FROM signal_review r
            WHERE r.student_id=? AND r.status='QUESTIONED'
              AND r.week=(SELECT MAX(s.week) FROM risk_snapshot s WHERE s.student_id=r.student_id)
              AND NOT EXISTS (SELECT 1 FROM signal_review newer
                WHERE newer.student_id=r.student_id AND newer.week=r.week
                  AND newer.dimension=r.dimension AND newer.id>r.id)
            """, Integer.class, studentId);
        return count != null && count > 0;
    }
}
