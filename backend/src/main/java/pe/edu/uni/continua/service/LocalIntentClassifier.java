package pe.edu.uni.continua.service;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/** Small local language classifier; never predicts student outcomes. */
@Component
public class LocalIntentClassifier {
    public enum Intent { BRIEF, PLAN, CONTACT, QUALITY, CHANGES, GENERAL }
    private static final Set<String> STOP = Set.of("que", "como", "para", "del", "las", "los", "una", "uno",
        "con", "por", "este", "esta", "caso", "estudiante", "alumno", "puedes", "favor", "quiero", "necesito", "sobre", "sus");
    private static final Pattern WORD = Pattern.compile("[a-z]{3,}");
    private final Map<Intent, Map<String, Integer>> counts = new EnumMap<>(Intent.class);
    private final Map<Intent, Integer> totals = new EnumMap<>(Intent.class);
    private final Set<String> vocabulary = new HashSet<>();

    public LocalIntentClassifier() {
        train(Intent.BRIEF, "resume el expediente", "dame un resumen ejecutivo", "sintetiza las señales principales",
            "explicame la situacion", "panorama general", "cual es la puntuacion y el nivel");
        train(Intent.PLAN, "propone un plan de acompañamiento", "acciones para siete dias", "que pasos puedo seguir",
            "organiza la atencion de la semana", "recomienda actividades de tutoria", "como ayudar y dar seguimiento");
        train(Intent.CONTACT, "redacta un mensaje de contacto", "prepara un correo para conversar", "invitacion a una entrevista",
            "como le escribo", "borrador de comunicacion", "mensaje cercano y respetuoso para contactar");
        train(Intent.QUALITY, "que datos debo verificar", "revisa la calidad de las señales", "hay informacion pendiente de confirmar",
            "comprueba la evidencia", "revisa inconsistencias y cortes faltantes", "verificar fuentes y observaciones");
        train(Intent.CHANGES, "que cambio entre semanas", "compara los cortes anteriores", "como evoluciono la puntuacion",
            "explica las diferencias del historial", "aumento o disminuyo la señal", "tendencia en el tiempo");
    }

    private List<String> tokens(String text) {
        String normalized = Normalizer.normalize(text.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "");
        return WORD.matcher(normalized).results().map(m -> m.group()).filter(w -> !STOP.contains(w)).toList();
    }

    private void train(Intent intent, String... examples) {
        Map<String, Integer> words = new HashMap<>();
        for (String example : examples) for (String token : tokens(example)) {
            words.merge(token, 1, Integer::sum); vocabulary.add(token);
        }
        counts.put(intent, words);
        totals.put(intent, words.values().stream().mapToInt(Integer::intValue).sum());
    }

    public Intent classify(String question) {
        List<String> known = tokens(question == null ? "" : question).stream().filter(vocabulary::contains).toList();
        if (known.isEmpty()) return Intent.GENERAL;
        List<Map.Entry<Intent, Double>> scores = counts.entrySet().stream().map(entry -> {
            double score = known.stream().mapToDouble(word -> Math.log((entry.getValue().getOrDefault(word, 0) + 1.0)
                / (totals.get(entry.getKey()) + vocabulary.size()))).sum();
            return Map.entry(entry.getKey(), score);
        }).sorted(Map.Entry.<Intent, Double>comparingByValue().reversed()).toList();
        return scores.get(0).getValue() - scores.get(1).getValue() < .25 ? Intent.GENERAL : scores.get(0).getKey();
    }
}
