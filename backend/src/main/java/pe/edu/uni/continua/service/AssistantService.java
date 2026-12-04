package pe.edu.uni.continua.service;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import pe.edu.uni.continua.domain.AssistantModels.*;
import pe.edu.uni.continua.domain.InsightModels.*;
import pe.edu.uni.continua.domain.Models.*;
import pe.edu.uni.continua.repository.WorkspaceRepository;
import pe.edu.uni.continua.service.Commands.AssistantRequest;
import pe.edu.uni.continua.service.LocalIntentClassifier.Intent;

@Service
public class AssistantService {
    private final WorkspaceRepository repository;
    private final StudentInsightsService insights;
    private final LocalIntentClassifier classifier;
    public AssistantService(WorkspaceRepository repository, StudentInsightsService insights, LocalIntentClassifier classifier) {
        this.repository = repository; this.insights = insights; this.classifier = classifier;
    }

    private String percentage(double value) { return String.format(Locale.forLanguageTag("es-PE"), "%.2f %%", value * 100); }
    private String level(String value) {
        return switch(value) { case "HIGH" -> "alto"; case "MEDIUM" -> "medio"; case "LOW" -> "bajo";
            case "PENDING" -> "en observación"; default -> "pendiente de revisión"; };
    }

    public AssistantResponse prepare(String username, long id, AssistantRequest request) {
        User user = repository.user(username);
        Student student = repository.students(user).stream().filter(s -> s.id() == id).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Estudiante no encontrado."));
        if (student.optedOut() || student.materialized() || student.history().isEmpty())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este expediente no admite un nuevo plan preventivo.");
        Explanation explanation = insights.explanation(username, id);
        if (!explanation.available())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Verifica la compatibilidad del último corte antes de preparar el análisis.");
        Intent intent;
        if (request.task().equals("question")) {
            if (request.question() == null || request.question().isBlank())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escribe una consulta sobre el caso.");
            intent = classifier.classify(request.question());
        } else intent = Intent.valueOf(request.task().toUpperCase(Locale.ROOT));
        Snapshot latest = student.history().getLast();
        Factor main = explanation.factors().stream().max(Comparator.comparingDouble(Factor::contribution)).orElseThrow();
        List<String> observations = new ArrayList<>();
        observations.add("El último corte corresponde a la semana " + latest.week() + ", con una puntuación de "
            + percentage(latest.probability()) + " y clasificación operativa de nivel " + level(student.level()) + ".");
        observations.add("La señal " + main.label().toLowerCase(Locale.ROOT) + " registra " + main.value()
            + "/100. Su aporte debe contrastarse con la evidencia del corte y el contexto del estudiante.");
        if (!student.qualityPassed()) observations.add("La puerta de calidad de la facultad exige revisión humana y limita la clasificación al nivel medio.");
        if (explanation.pendingReviews() > 0) observations.add("Hay " + explanation.pendingReviews() + " señales con solicitud de corrección en el último corte.");
        List<Snapshot> ordered = student.history().stream().sorted(Comparator.comparingInt(Snapshot::week)).toList();
        for (int i = 1; i < ordered.size(); i++) if (ordered.get(i).week() - ordered.get(i - 1).week() > 1)
            observations.add("Falta al menos un corte entre las semanas " + ordered.get(i - 1).week() + " y " + ordered.get(i).week() + ".");
        int free = repository.tutors(user).stream().filter(t -> t.faculty().equals(student.faculty()))
            .mapToInt(t -> Math.max(0, t.capacity() - t.activeCases())).sum();
        observations.add("El equipo de " + student.faculty() + " tiene " + free + " cupos disponibles en total. La asignación respeta los permisos del profesional.");
        Alert openAlert = repository.alerts(user).stream().filter(a -> a.studentId() == id && !a.status().equals("CLOSED")).findFirst().orElse(null);
        String contactDeadline = openAlert == null ? "Respetar el plazo acordado por el equipo responsable."
            : "El plazo registrado de contacto es " + openAlert.dueAt().atZoneSameInstant(java.time.ZoneId.of("America/Lima"))
                .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")) + " (Lima).";
        if (openAlert != null && openAlert.dueAt().isBefore(java.time.OffsetDateTime.now()))
            observations.add("El plazo de contacto de la alerta está vencido. Priorizar la revisión y dejar constancia de la atención.");
        CutChange lastChange = explanation.changes().isEmpty() ? null : explanation.changes().getLast();
        String change = lastChange == null ? "Aún no hay dos cortes comparables para describir una evolución."
            : !lastChange.comparable() ? "Los últimos cortes no son comparables; no se atribuyen diferencias a señales incompatibles."
            : "Entre las semanas " + lastChange.previousWeek() + " y " + lastChange.week() + ", la puntuación pasó de "
                + percentage(lastChange.previousProbability()) + " a " + percentage(lastChange.probability())
                + ". Esta variación describe la fórmula y no establece una causa.";
        String focus = switch(main.key()) {
            case "academic" -> "Contrastar las señales académicas y acordar una actividad concreta de apoyo al aprendizaje.";
            case "disengagement" -> "Preguntar por las barreras de participación y acordar una forma accesible de retomar el contacto académico.";
            case "economic" -> "Preguntar si requiere orientación y, con su acuerdo, facilitar el contacto con el área institucional de apoyo.";
            case "institutional" -> "Revisar con coordinación las dificultades de matrícula, procesos o acceso a servicios que el estudiante confirme.";
            default -> "Revisar el avance curricular y acordar un siguiente paso académico realista con el estudiante.";
        };
        List<PlanStep> plan = List.of(
            new PlanStep("Antes del contacto", "Verificar el contexto", "Contrastar el corte de semana " + latest.week()
                + " y las observaciones pendientes. No convertir la puntuación en un diagnóstico.", "Tutor o coordinación"),
            new PlanStep("Primer contacto", "Escuchar y acordar", "Invitar a una conversación voluntaria, confirmar la disponibilidad y registrar un acuerdo inicial. " + contactDeadline, "Tutor responsable"),
            new PlanStep("Días 2 a 3", "Definir una acción concreta", focus, "Tutor y estudiante"),
            new PlanStep("Hasta el día 7", "Revisar el acuerdo", "Comprobar si se realizó la acción, actualizar el seguimiento y acordar continuidad o cierre según la evidencia.", "Tutor responsable")
        );
        String contact = "Hola, soy del equipo de acompañamiento universitario. Me gustaría invitarte a una conversación para conocer cómo va tu ciclo y si hay algún apoyo que te resulte útil. ¿Qué horario y medio prefieres? Podemos acordar juntos un siguiente paso.";
        List<String> questions = List.of("¿Qué aspecto del ciclo te está resultando más difícil?", "¿Qué apoyo te sería útil en este momento?", "¿Qué paso pequeño y concreto podemos acordar para esta semana?");
        List<Evidence> evidence = new ArrayList<>();
        evidence.add(new Evidence("Corte registrado", "Semana " + latest.week() + " · IDRA " + percentage(latest.probability()), "Expediente autorizado"));
        explanation.factors().stream().limit(3).forEach(f -> evidence.add(new Evidence(f.label(), f.evidence(), "Señal normalizada del corte")));
        evidence.add(new Evidence("Protocolo de atención", explanation.protocolSummary(), "Reglas operativas del sistema"));
        String title = switch(intent) {
            case BRIEF -> "Resumen del caso"; case PLAN -> "Propuesta de acompañamiento en siete días";
            case CONTACT -> "Borrador de contacto para revisar"; case QUALITY -> "Verificación de las señales";
            case CHANGES -> "Cambios entre cortes"; default -> "Consultas que puedo ayudarte a preparar";
        };
        String summary = switch(intent) {
            case BRIEF -> observations.getFirst();
            case PLAN -> "Se propone una secuencia de verificación, contacto y seguimiento centrada en la señal " + main.label().toLowerCase(Locale.ROOT) + ". El profesional debe adaptar el plan al contexto confirmado.";
            case CONTACT -> "Este texto propone una invitación respetuosa y voluntaria. Revísalo y ajústalo antes de usarlo; el sistema no envía mensajes.";
            case QUALITY -> "Revisa la procedencia, la compatibilidad de los cortes y las solicitudes de corrección. Un valor normalizado no sustituye el registro original ni la conversación con el estudiante.";
            case CHANGES -> change;
            default -> "Puedo resumir el expediente, proponer un plan, preparar un contacto, revisar señales o comparar cortes. Selecciona una de estas opciones para precisar la consulta.";
        };
        if (intent == Intent.CHANGES) observations.add(change);
        repository.audit(username, "ASSISTANT_" + intent, "Análisis local del estudiante #" + id + ", semana " + latest.week());
        String note = "Propuesta preparada para revisión profesional. " + focus + " Verificar el contexto antes de asignar y acordar una revisión durante la semana.";
        return new AssistantResponse(intent.name(), title, summary, List.copyOf(observations), plan, contact,
            questions, List.copyOf(evidence), "Clasificador local Naive Bayes para consultas y respuestas basadas en el protocolo y el expediente autorizado.",
            "El asistente no es un modelo generativo ni predice resultados futuros. Las propuestas requieren revisión humana y no modifican el expediente ni envían comunicaciones.",
            "Entrevista inicial y acuerdo de acompañamiento académico", note);
    }
}
