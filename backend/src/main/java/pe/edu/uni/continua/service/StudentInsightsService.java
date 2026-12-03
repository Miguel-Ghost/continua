package pe.edu.uni.continua.service;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pe.edu.uni.continua.domain.InsightModels.*;
import pe.edu.uni.continua.domain.Models.*;
import pe.edu.uni.continua.domain.RiskDimension;
import pe.edu.uni.continua.domain.RiskEngine;
import pe.edu.uni.continua.repository.InsightRepository;
import pe.edu.uni.continua.repository.WorkspaceRepository;
import pe.edu.uni.continua.service.Commands.*;

@Service
public class StudentInsightsService {
    private static final int REFERENCE_VALUE = 50;
    private static final double REFERENCE_PROBABILITY = RiskEngine.BASE + RiskEngine.SCALE * .5;
    private static final String METHOD = "Descomposición exacta de la fórmula demostrativa; no es SHAP";
    private final WorkspaceRepository workspace;
    private final InsightRepository insights;
    private final RiskEngine risk;

    public StudentInsightsService(WorkspaceRepository workspace, InsightRepository insights, RiskEngine risk) {
        this.workspace = workspace;
        this.insights = insights;
        this.risk = risk;
    }

    private Student authorizedStudent(String username, long id) {
        User user = workspace.user(username);
        return workspace.students(user).stream().filter(s -> s.id() == id).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Estudiante no encontrado."));
    }

    private boolean supported(Snapshot cut, CutMetadata metadata) {
        if (metadata == null || !RiskEngine.MODEL_VERSION.equals(metadata.modelVersion())
                || !RiskEngine.SOURCE.equals(metadata.source())) return false;
        double expected = risk.demonstrate(cut.academic(), cut.disengagement(), cut.economic(),
            cut.institutional(), cut.trajectory());
        return Math.abs(expected - cut.probability()) < .000051;
    }

    private Map<Integer, CutMetadata> metadata(long studentId) {
        Map<Integer, CutMetadata> result = new HashMap<>();
        insights.metadata(studentId).forEach(m -> result.put(m.week(), m));
        return result;
    }

    private double contribution(RiskDimension dimension, int difference) {
        return RiskEngine.SCALE * dimension.weight() * difference / 100.0;
    }

    private List<FactorChange> differences(Snapshot before, Snapshot after) {
        return Arrays.stream(RiskDimension.values()).map(d -> new FactorChange(d.key(), d.label(),
                d.value(before), d.value(after), contribution(d, d.value(after) - d.value(before))))
            .sorted(Comparator.comparingDouble((FactorChange f) -> Math.abs(f.contributionChange())).reversed())
            .toList();
    }

    private SignalReview latestReview(List<SignalReview> reviews, int week, String dimension) {
        return reviews.stream().filter(r -> r.week() == week && r.dimension().equals(dimension))
            .max(Comparator.comparingLong(SignalReview::id)).orElse(null);
    }

    private int pendingReviews(List<SignalReview> reviews, int week) {
        return (int) Arrays.stream(RiskDimension.values()).map(d -> latestReview(reviews, week, d.key()))
            .filter(Objects::nonNull).filter(r -> r.status().equals("QUESTIONED")).count();
    }

    public Explanation explanation(String username, long id) {
        Student student = authorizedStudent(username, id);
        List<SignalReview> reviews = insights.reviews(id);
        Map<Integer, CutMetadata> metadata = metadata(id);
        List<Snapshot> history = student.history().stream().sorted(Comparator.comparingInt(Snapshot::week)).toList();
        workspace.audit(username, "READ_EXPLANATION", "Consulta de explicación del estudiante #" + id);
        if (history.isEmpty()) return new Explanation(false, RiskEngine.MODEL_VERSION, METHOD, null, null,
            REFERENCE_PROBABILITY, REFERENCE_VALUE, "Registra un corte para explicar sus señales.",
            "Sin cortes disponibles.", 0, false, List.of(), List.of(), reviews);

        Snapshot latest = history.getLast();
        CutMetadata currentMetadata = metadata.get(latest.week());
        boolean available = supported(latest, currentMetadata);
        List<Factor> factors = available ? Arrays.stream(RiskDimension.values()).map(d -> new Factor(
                d.key(), d.label(), d.value(latest), REFERENCE_VALUE,
                contribution(d, d.value(latest) - REFERENCE_VALUE), "Registro de demostración",
                "Señal normalizada " + d.value(latest) + "/100 en la semana " + latest.week()
                    + ". No incluye entregas, notas ni accesos originales del LMS.",
                latestReview(reviews, latest.week(), d.key())))
            .sorted(Comparator.comparingDouble((Factor f) -> Math.abs(f.contribution())).reversed()).toList() : List.of();

        List<CutChange> changes = new ArrayList<>();
        for (int i = 1; i < history.size(); i++) {
            Snapshot before = history.get(i - 1), after = history.get(i);
            boolean comparable = supported(before, metadata.get(before.week()))
                && supported(after, metadata.get(after.week()));
            List<FactorChange> deltaFactors = comparable ? differences(before, after) : List.of();
            double delta = after.probability() - before.probability();
            String summary = !comparable ? "No se comparan contribuciones de versiones o registros incompatibles."
                : Math.abs(delta) < .00005 ? "La estimación se mantiene estable entre estos cortes."
                : "La estimación " + (delta > 0 ? "aumentó" : "disminuyó") + ". El mayor cambio de la fórmula corresponde a "
                    + deltaFactors.getFirst().label().toLowerCase(Locale.ROOT) + ".";
            changes.add(new CutChange(before.week(), after.week(), comparable, before.probability(),
                after.probability(), comparable ? delta : null, summary, deltaFactors));
        }
        String protocol = switch (student.level()) {
            case "HIGH" -> "Dos cortes consecutivos superan el umbral medio; el último alcanza el alto y la facultad supera la puerta de calidad demostrativa.";
            case "MEDIUM" -> student.qualityPassed()
                ? "Hay persistencia de señales sobre el umbral medio. Corresponde revisión y seguimiento programado."
                : "La puerta de calidad de esta facultad exige revisión humana y limita la clasificación al nivel medio.";
            case "PENDING" -> "Aún no hay dos cortes consecutivos sobre el umbral medio; el caso permanece en observación.";
            case "LOW" -> "El último corte está por debajo del umbral medio. Se mantiene el monitoreo ordinario.";
            case "EXCLUDED" -> "El estudiante se retiró del piloto. No se habilitan nuevas simulaciones ni verificaciones.";
            default -> "El caso está materializado; no corresponde evaluación preventiva.";
        };
        String summary = available
            ? "La puntuación se explica con cinco señales administrativas. Los aportes se comparan con una referencia ilustrativa de 50/100 por dimensión."
            : "La versión o puntuación guardada no coincide con el motor disponible. No se generan explicaciones ni escenarios para este corte.";
        return new Explanation(available, currentMetadata == null ? "Desconocida" : currentMetadata.modelVersion(),
            METHOD, latest.week(), latest.probability(), REFERENCE_PROBABILITY, REFERENCE_VALUE, summary,
            protocol, pendingReviews(reviews, latest.week()), available && !student.optedOut() && !student.materialized(),
            factors, changes, reviews);
    }

    @Transactional
    public Scenario simulate(String username, long id, SimulateScenario body) {
        Student student = authorizedStudent(username, id);
        if (student.history().isEmpty() || student.optedOut() || student.materialized())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este estudiante no tiene un corte preventivo disponible para simular.");
        Snapshot recorded = student.history().getLast();
        if (!supported(recorded, metadata(id).get(recorded.week())))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El corte no es compatible con el motor demostrativo actual.");
        double probability = risk.demonstrate(body.academic(), body.disengagement(), body.economic(), body.institutional(), body.trajectory());
        Snapshot hypothetical = new Snapshot(recorded.week(), probability, body.academic(), body.disengagement(),
            body.economic(), body.institutional(), body.trajectory());
        List<Snapshot> hypotheticalHistory = new ArrayList<>(student.history());
        hypotheticalHistory.set(hypotheticalHistory.size() - 1, hypothetical);
        workspace.audit(username, "SIMULATE_SCENARIO", "Escenario hipotético del estudiante #" + id + ", semana " + recorded.week());
        return new Scenario(recorded.week(), RiskEngine.MODEL_VERSION, recorded.probability(), probability,
            probability - recorded.probability(), student.level(),
            risk.level(hypotheticalHistory, student.faculty(), false, false), differences(recorded, hypothetical),
            "Escenario hipotético del mismo corte: no modifica el expediente, las alertas ni las intervenciones. Un cambio en la fórmula no demuestra el efecto de una intervención ni evita el abandono.");
    }

    @Transactional
    public void review(String username, long id, ReviewSignal body) {
        Student student = authorizedStudent(username, id);
        insights.lockStudent(id);
        student = authorizedStudent(username, id);
        if (student.optedOut() || student.materialized())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El estudiante no participa en evaluación preventiva.");
        if (student.history().stream().noneMatch(s -> s.week() == body.week()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La semana seleccionada no tiene un corte registrado.");
        if (body.note().trim().length() < 5)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Describe la verificación con al menos cinco caracteres.");
        insights.addReview(id, username, body);
        int latestWeek = student.history().getLast().week();
        boolean pending = pendingReviews(insights.reviews(id), latestWeek) > 0;
        insights.updateReviewFlag(id, pending, student.qualityPassed());
        workspace.audit(username, body.status().equals("QUESTIONED") ? "QUESTION_SIGNAL" : "VERIFY_SIGNAL",
            "Estudiante #" + id + ", semana " + body.week() + ", dimensión " + body.dimension());
    }
}
