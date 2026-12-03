package pe.edu.uni.continua.service;

import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pe.edu.uni.continua.domain.Models.*;
import pe.edu.uni.continua.domain.RiskEngine;
import pe.edu.uni.continua.repository.WorkspaceRepository;
import pe.edu.uni.continua.repository.InsightRepository;
import pe.edu.uni.continua.service.Commands.*;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class WorkspaceService {
    private final WorkspaceRepository repository;
    private final JdbcTemplate jdbc;
    private final RiskEngine risk;
    private final Environment environment;
    private final InsightRepository insights;
    public WorkspaceService(WorkspaceRepository repository, JdbcTemplate jdbc, RiskEngine risk, Environment environment, InsightRepository insights) {
        this.repository = repository; this.jdbc = jdbc; this.risk = risk; this.environment = environment;
        this.insights = insights;
    }
    public Workspace workspace(String username) {
        User user = repository.user(username);
        repository.audit(username, "READ_WORKSPACE", "Consulta del panel de acompañamiento");
        return new Workspace(user, repository.students(user), repository.alerts(user), repository.tutors(user),
            repository.interventions(user), repository.audit(user), environment.matchesProfiles("demo"));
    }
    private void coordinator(User user) {
        if (user.role().equals("TUTOR")) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Esta acción requiere coordinación.");
    }
    private void lockStudent(long id) {
        if (jdbc.queryForList("SELECT id FROM student WHERE id=? FOR UPDATE", Long.class, id).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Estudiante no encontrado.");
    }
    @Transactional
    public void createStudent(String username, CreateStudent body) {
        User user = repository.user(username); coordinator(user);
        if (!RiskEngine.FACULTIES.contains(body.faculty())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facultad no válida.");
        jdbc.update("INSERT INTO student(code,name,email,faculty,program,cycle) VALUES (?,?,?,?,?,?)",
            body.code().trim().toUpperCase(Locale.ROOT), body.name().trim(), body.email().trim(), body.faculty(), body.program().trim(), body.cycle());
        repository.audit(username, "CREATE_STUDENT", "Estudiante registrado");
    }
    @Transactional
    public void updateStudent(String username, long id, CreateStudent body) {
        User user = repository.user(username); coordinator(user);
        if (!RiskEngine.FACULTIES.contains(body.faculty())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facultad no válida.");
        String faculty = jdbc.query("SELECT faculty FROM student WHERE id=?", (r,n)->r.getString(1),id).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Estudiante no encontrado."));
        if (!faculty.equals(body.faculty())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"La rectificación no cambia la facultad de casos existentes.");
        jdbc.update("UPDATE student SET code=?,name=?,email=?,program=?,cycle=? WHERE id=?",
            body.code().trim().toUpperCase(Locale.ROOT),body.name().trim(),body.email().trim(),body.program().trim(),body.cycle(),id);
        repository.audit(username,"RECTIFY_STUDENT","Rectificación de datos del estudiante #"+id);
    }
    @Transactional
    public void snapshot(String username, long id, CreateSnapshot body) {
        User user = repository.user(username); coordinator(user);
        lockStudent(id);
        Student student = repository.students(user).stream().filter(s -> s.id()==id).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Estudiante no encontrado."));
        if (student.optedOut() || student.materialized()) throw new ResponseStatusException(HttpStatus.CONFLICT, "El estudiante no participa en evaluación preventiva.");
        if (student.history().stream().anyMatch(s -> s.week() >= body.week())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Registra un corte posterior al último disponible, sin sobrescribir el historial.");
        double probability = risk.demonstrate(body.academic(), body.disengagement(), body.economic(), body.institutional(), body.trajectory());
        jdbc.update("INSERT INTO risk_snapshot(student_id,week,probability,academic,disengagement,economic,institutional,trajectory) VALUES (?,?,?,?,?,?,?,?)",
            id, body.week(), probability, body.academic(), body.disengagement(), body.economic(), body.institutional(), body.trajectory());
        var history = new ArrayList<>(student.history());
        var snapshot = new Snapshot(body.week(), probability, body.academic(), body.disengagement(), body.economic(), body.institutional(), body.trajectory());
        history.add(snapshot);
        String level = risk.level(history, student.faculty(), false, false);
        if (Set.of("HIGH", "MEDIUM").contains(level)) {
            String dimension = risk.dominant(snapshot);
            var existing = jdbc.queryForList("SELECT id FROM alert WHERE student_id=?", Long.class, id);
            if (existing.isEmpty()) jdbc.update("INSERT INTO alert(student_id,level,human_review,dimension,action,due_at) VALUES (?,?,?,?,?,?)",
                id, level, !risk.qualityPassed(student.faculty()), dimension, risk.recommendation(level, dimension), OffsetDateTime.now().plus(risk.deadline(level,dimension)));
            else jdbc.update("UPDATE alert SET level=?,human_review=?,dimension=?,action=? WHERE student_id=? AND status<>'CLOSED'",
                level, !risk.qualityPassed(student.faculty()), dimension, risk.recommendation(level,dimension), id);
        }
        repository.audit(username, "CREATE_SNAPSHOT", "Estudiante #" + id + ", semana " + body.week());
    }
    @Transactional
    public void assign(String username, long id, AssignAlert body) {
        User user = repository.user(username);
        Alert alert = repository.alerts(user).stream().filter(a -> a.id()==id).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alerta no encontrada."));
        lockStudent(alert.studentId());
        Boolean excluded=jdbc.queryForObject("SELECT (opted_out OR materialized) FROM student WHERE id=?",Boolean.class,alert.studentId());
        if (Boolean.TRUE.equals(excluded)) throw new ResponseStatusException(HttpStatus.CONFLICT,"El estudiante está fuera de la evaluación preventiva.");
        if (!body.reviewed()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Debes verificar el caso antes de asignarlo.");
        if (user.role().equals("TUTOR") && !Objects.equals(user.tutorId(), body.tutorId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo puedes asumir tus propios casos.");
        var tutor = jdbc.query("SELECT * FROM tutor WHERE id=? FOR UPDATE", (r,n) ->
            new Tutor(r.getLong("id"),r.getString("name"),r.getString("faculty"),r.getInt("capacity"),0), body.tutorId()).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tutor no encontrado."));
        String studentFaculty = jdbc.queryForObject("SELECT faculty FROM student WHERE id=?",String.class,alert.studentId());
        if (!tutor.faculty().equals(studentFaculty)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"El tutor debe pertenecer a la misma facultad.");
        int active = jdbc.queryForObject("SELECT COUNT(*) FROM intervention WHERE tutor_id=? AND status IN ('PLANNED','IN_PROGRESS','REFERRED')",Integer.class,tutor.id());
        if (active >= tutor.capacity()) throw new ResponseStatusException(HttpStatus.CONFLICT,"El tutor alcanzó su capacidad de 15 casos activos.");
        if (jdbc.update("UPDATE alert SET status='ACTIVE',human_review=? WHERE id=? AND status='QUEUED'", insights.hasPendingCurrentReviews(alert.studentId()), id)!=1)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Esta alerta ya fue asignada o cerrada.");
        jdbc.update("INSERT INTO intervention(alert_id,tutor_id,action,status,note) VALUES (?,?,?,'PLANNED',?)",id,tutor.id(),body.action().trim(),body.note().trim());
        repository.audit(username,"ASSIGN_ALERT","Alerta #"+id+" asignada al tutor #"+tutor.id()+" con revisión humana");
    }
    @Transactional
    public void updateIntervention(String username, long id, UpdateIntervention body) {
        User user = repository.user(username);
        var intervention = repository.interventions(user).stream().filter(i->i.id()==id).findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Intervención no encontrada."));
        if (user.role().equals("TUTOR") && !Objects.equals(user.tutorId(), intervention.tutorId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Solo el tutor responsable puede modificar este caso.");
        lockStudent(intervention.studentId());
        String currentStatus=jdbc.queryForObject("SELECT status FROM intervention WHERE id=? FOR UPDATE",String.class,id);
        if ("COMPLETED".equals(currentStatus)) throw new ResponseStatusException(HttpStatus.CONFLICT,"El caso está cerrado.");
        if (!Set.of("PLANNED","IN_PROGRESS","COMPLETED","REFERRED").contains(body.status()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Estado no válido.");
        jdbc.update("UPDATE intervention SET status=?,note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",body.status(),body.note().trim(),id);
        if (body.status().equals("COMPLETED")) jdbc.update("UPDATE alert SET status='CLOSED' WHERE id=?",intervention.alertId());
        repository.audit(username,"UPDATE_INTERVENTION","Intervención #"+id+": "+body.status());
    }
    @Transactional
    public void optOut(String username, long id) {
        User user = repository.user(username); coordinator(user);
        lockStudent(id);
        if (jdbc.update("UPDATE student SET opted_out=TRUE WHERE id=? AND opted_out=FALSE",id)!=1)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Estudiante no encontrado o ya retirado del piloto.");
        jdbc.update("UPDATE intervention SET status='COMPLETED',note='Cierre por retiro del piloto',updated_at=CURRENT_TIMESTAMP WHERE alert_id IN (SELECT id FROM alert WHERE student_id=?) AND status<>'COMPLETED'",id);
        jdbc.update("UPDATE alert SET status='CLOSED' WHERE student_id=?",id);
        repository.audit(username,"OPT_OUT","Retiro del piloto del estudiante #"+id);
    }
}
