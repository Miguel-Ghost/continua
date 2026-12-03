package pe.edu.uni.continua.domain;

import org.springframework.stereotype.Component;
import pe.edu.uni.continua.domain.Models.Snapshot;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

/** Demonstration policy, NOT the trained model or SHAP from the article. */
@Component
public class RiskEngine {
    public static final String MODEL_VERSION = "continua-demo-v1";
    public static final String SOURCE = "DEMO_NORMALIZED";
    public static final double BASE = .035;
    public static final double SCALE = .50;
    public static final double MEDIUM = 0.164;
    public static final double HIGH = 0.273;
    public static final Set<String> FACULTIES = Set.of("FIIS", "FC", "FIEE", "FIM", "FIC", "FIQT", "FAUA");
    private static final Set<String> QUALITY_PASSED = Set.of("FIIS", "FC", "FIEE", "FIC");
    public boolean qualityPassed(String faculty) { return QUALITY_PASSED.contains(faculty); }

    public double demonstrate(int academic, int disengagement, int economic, int institutional, int trajectory) {
        double score = academic * RiskDimension.ACADEMIC.weight()
            + disengagement * RiskDimension.DISENGAGEMENT.weight()
            + economic * RiskDimension.ECONOMIC.weight()
            + institutional * RiskDimension.INSTITUTIONAL.weight()
            + trajectory * RiskDimension.TRAJECTORY.weight();
        return Math.round((BASE + score / 100 * SCALE) * 10000) / 10000.0;
    }

    public String level(List<Snapshot> history, String faculty, boolean materialized, boolean optedOut) {
        if (optedOut) return "EXCLUDED";
        if (materialized) return "MATERIALIZED";
        var sorted = history.stream().sorted(Comparator.comparingInt(Snapshot::week)).toList();
        if (sorted.isEmpty()) return "PENDING";
        Snapshot last = sorted.getLast();
        if (last.probability() < MEDIUM) return "LOW";
        if (sorted.size() < 2) return "PENDING";
        Snapshot previous = sorted.get(sorted.size() - 2);
        if (previous.week() != last.week() - 1 || previous.probability() < MEDIUM) return "PENDING";
        return last.probability() >= HIGH && qualityPassed(faculty) ? "HIGH" : "MEDIUM";
    }

    public String dominant(Snapshot s) {
        return java.util.Arrays.stream(RiskDimension.values())
            .max(Comparator.comparingDouble(d -> d.value(s) * d.weight()))
            .orElseThrow().label();
    }

    public String recommendation(String level, String dimension) {
        if (!level.equals("HIGH")) return "Seguimiento programado y verificación en el siguiente corte";
        return switch (dimension) {
            case "Académica" -> "Entrevista de tutoría y plan de nivelación en cursos críticos";
            case "Desvinculación" -> "Contacto activo y reactivación de entregas pendientes";
            case "Económica" -> "Evaluación de beca y derivación a apoyo financiero";
            case "Institucional" -> "Regularización de matrícula con Secretaría académica";
            default -> "Revisión de carga académica y plan de avance curricular";
        };
    }
    public Duration deadline(String level, String dimension) {
        return Duration.ofHours(!level.equals("HIGH") ? 168 :
                Set.of("Académica", "Desvinculación").contains(dimension) ? 48 : 72);
    }
}
