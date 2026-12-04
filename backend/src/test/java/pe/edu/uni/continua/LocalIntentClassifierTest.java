package pe.edu.uni.continua;

import org.junit.jupiter.api.Test;
import pe.edu.uni.continua.service.LocalIntentClassifier;
import static org.assertj.core.api.Assertions.assertThat;
import static pe.edu.uni.continua.service.LocalIntentClassifier.Intent.*;

class LocalIntentClassifierTest {
    private final LocalIntentClassifier classifier = new LocalIntentClassifier();
    @Test void routesDistinctSpanishRequestsWithAccents() {
        assertThat(classifier.classify("Resume este expediente")).isEqualTo(BRIEF);
        assertThat(classifier.classify("Propón un plan de siete días")).isEqualTo(PLAN);
        assertThat(classifier.classify("Prepara un mensaje de contacto")).isEqualTo(CONTACT);
        assertThat(classifier.classify("¿Qué datos debo verificar?")).isEqualTo(QUALITY);
        assertThat(classifier.classify("¿Qué cambió entre semanas?")).isEqualTo(CHANGES);
    }
    @Test void abstainsWhenNoKnownVocabularyIsPresent() {
        assertThat(classifier.classify("pizza astronomía volcán")).isEqualTo(GENERAL);
        assertThat(classifier.classify("")).isEqualTo(GENERAL);
    }
}
