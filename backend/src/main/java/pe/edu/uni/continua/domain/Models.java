package pe.edu.uni.continua.domain;

import java.time.OffsetDateTime;
import java.util.List;

public final class Models {
    private Models() {}
    public record User(String username, String name, String role, Long tutorId) {}
    public record Snapshot(int week, double probability, int academic, int disengagement,
                           int economic, int institutional, int trajectory) {}
    public record Student(long id, String code, String name, String email, String faculty,
                          String program, int cycle, boolean optedOut, boolean materialized,
                          List<Snapshot> history, String level, boolean qualityPassed) {}
    public record Alert(long id, long studentId, String level, String status, boolean humanReview,
                        String dimension, String action, OffsetDateTime createdAt, OffsetDateTime dueAt) {}
    public record Tutor(long id, String name, String faculty, int capacity, int activeCases) {}
    public record Intervention(long id, long alertId, long studentId, long tutorId, String action,
                               String status, String note, OffsetDateTime createdAt, OffsetDateTime updatedAt) {}
    public record AuditEvent(long id, String actor, String action, String detail, OffsetDateTime createdAt) {}
    public record Workspace(User user, List<Student> students, List<Alert> alerts, List<Tutor> tutors,
                            List<Intervention> interventions, List<AuditEvent> audit, boolean demo) {}
}
