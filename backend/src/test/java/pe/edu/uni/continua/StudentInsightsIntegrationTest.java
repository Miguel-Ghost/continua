package pe.edu.uni.continua;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:continua-test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "spring.profiles.active=demo"})
@AutoConfigureMockMvc
@Transactional
class StudentInsightsIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;

    private static final String ZERO_SIGNALS = "{\"academic\":0,\"disengagement\":0,\"economic\":0,\"institutional\":0,\"trajectory\":0}";

    @Test @WithMockUser(username="admin",roles="ADMIN")
    void explanationsReconstructTheStoredScoreAndUseRecordedEvidence() throws Exception {
        var response = mvc.perform(get("/api/students/23/explanation")).andExpect(status().isOk())
            .andExpect(jsonPath("$.available").value(true))
            .andExpect(jsonPath("$.modelVersion").value("continua-demo-v1"))
            .andExpect(jsonPath("$.factors.length()").value(5))
            .andExpect(jsonPath("$.referenceValue").value(50))
            .andExpect(jsonPath("$.changes.length()").value(2)).andReturn();
        JsonNode explanation = json.readTree(response.getResponse().getContentAsString());
        double reconstructed = explanation.get("referenceProbability").asDouble();
        for (JsonNode factor : explanation.get("factors")) {
            reconstructed += factor.get("contribution").asDouble();
            assertThat(factor.get("evidence").asText()).contains(factor.get("value").asInt()+"/100", "semana 6");
            assertThat(factor.get("source").asText()).isEqualTo("Registro de demostración");
        }
        assertThat(Math.round(reconstructed * 10000) / 10000.0).isEqualTo(explanation.get("probability").asDouble());
        assertThat(explanation.get("method").asText()).contains("no es SHAP");
    }

    @Test @WithMockUser(username="admin",roles="ADMIN")
    void scenarioUsesSameFormulaAndNeverMutatesRecordedCutsOrAlertState() throws Exception {
        var cutsBefore = jdbc.queryForList("SELECT * FROM risk_snapshot WHERE student_id=23 ORDER BY week");
        var alertsBefore = jdbc.queryForList("SELECT * FROM alert WHERE student_id=23");
        mvc.perform(post("/api/students/23/scenarios").with(csrf()).contentType("application/json").content(ZERO_SIGNALS))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hypotheticalProbability").value(.035))
            .andExpect(jsonPath("$.hypotheticalLevel").value("LOW"));
        var cut = jdbc.queryForMap("SELECT * FROM risk_snapshot WHERE student_id=23 AND week=6");
        Map<String,Object> sameSignals = Map.of("academic",cut.get("academic"), "disengagement",cut.get("disengagement"),
            "economic",cut.get("economic"), "institutional",cut.get("institutional"), "trajectory",cut.get("trajectory"));
        mvc.perform(post("/api/students/23/scenarios").with(csrf()).contentType("application/json").content(json.writeValueAsString(sameSignals)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.difference").value(0));
        assertThat(jdbc.queryForList("SELECT * FROM risk_snapshot WHERE student_id=23 ORDER BY week")).isEqualTo(cutsBefore);
        assertThat(jdbc.queryForList("SELECT * FROM alert WHERE student_id=23")).isEqualTo(alertsBefore);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM audit_event WHERE action='SIMULATE_SCENARIO'",Integer.class)).isEqualTo(2);
    }

    @Test @WithMockUser(username="admin",roles="ADMIN")
    void incompatibleVersionsDoNotProduceExplanationsOrScenarios() throws Exception {
        jdbc.update("UPDATE risk_snapshot SET model_version='unknown-model' WHERE student_id=1 AND week=5");
        mvc.perform(get("/api/students/1/explanation")).andExpect(status().isOk())
            .andExpect(jsonPath("$.available").value(true))
            .andExpect(jsonPath("$.changes[0].comparable").value(false))
            .andExpect(jsonPath("$.changes[1].comparable").value(false))
            .andExpect(jsonPath("$.changes[1].factors.length()").value(0));
        jdbc.update("UPDATE risk_snapshot SET model_version='unknown-model' WHERE student_id=1 AND week=6");
        mvc.perform(get("/api/students/1/explanation")).andExpect(status().isOk())
            .andExpect(jsonPath("$.available").value(false)).andExpect(jsonPath("$.factors.length()").value(0));
        mvc.perform(post("/api/students/1/scenarios").with(csrf()).contentType("application/json").content(ZERO_SIGNALS))
            .andExpect(status().isConflict());
    }

    @Test @WithMockUser(username="tutor1",roles="TUTOR")
    void allInsightRoutesRespectTheTutorsFaculty() throws Exception {
        mvc.perform(get("/api/students/25/explanation")).andExpect(status().isNotFound());
        mvc.perform(post("/api/students/25/scenarios").with(csrf()).contentType("application/json").content(ZERO_SIGNALS))
            .andExpect(status().isNotFound());
        mvc.perform(post("/api/students/25/signal-reviews").with(csrf()).contentType("application/json")
            .content("{\"week\":6,\"dimension\":\"academic\",\"status\":\"CONFIRMED\",\"note\":\"Dato revisado\"}"))
            .andExpect(status().isNotFound());
        mvc.perform(get("/api/students/1/explanation")).andExpect(status().isOk());
    }

    @Test @WithMockUser(username="tutor1",roles="TUTOR")
    void tutorCanRecordContextWithTheirOwnIdentity() throws Exception {
        mvc.perform(post("/api/students/1/signal-reviews").with(csrf()).contentType("application/json")
            .content("{\"week\":6,\"dimension\":\"academic\",\"status\":\"CONFIRMED\",\"note\":\"Se verificó el registro del corte.\"}"))
            .andExpect(status().isCreated());
        mvc.perform(get("/api/students/1/explanation")).andExpect(status().isOk())
            .andExpect(jsonPath("$.reviews[0].actor").value("tutor1"))
            .andExpect(jsonPath("$.reviews[0].week").value(6));
    }

    @Test @WithMockUser(username="admin",roles="ADMIN")
    void reviewHistoryIsAppendOnlyAndPendingFlagsSurviveAssignment() throws Exception {
        Long student = jdbc.queryForObject("SELECT a.student_id FROM alert a JOIN student s ON s.id=a.student_id WHERE a.status='QUEUED' AND s.faculty='FIIS' ORDER BY a.id LIMIT 1",Long.class);
        var original = jdbc.queryForList("SELECT * FROM risk_snapshot WHERE student_id=? ORDER BY week",student);
        String question = "{\"week\":6,\"dimension\":\"academic\",\"status\":\"QUESTIONED\",\"note\":\"Solicito comprobar la señal con el origen.\"}";
        mvc.perform(post("/api/students/"+student+"/signal-reviews").with(csrf()).contentType("application/json").content(question))
            .andExpect(status().isCreated());
        mvc.perform(get("/api/students/"+student+"/explanation")).andExpect(status().isOk())
            .andExpect(jsonPath("$.pendingReviews").value(1));
        Long alert = jdbc.queryForObject("SELECT id FROM alert WHERE student_id=?",Long.class,student);
        mvc.perform(post("/api/alerts/"+alert+"/assign").with(csrf()).contentType("application/json")
            .content("{\"tutorId\":1,\"reviewed\":true,\"action\":\"Verificar con el estudiante\",\"note\":\"Se acompaña mientras se comprueba la señal.\"}"))
            .andExpect(status().isCreated());
        assertThat(jdbc.queryForObject("SELECT human_review FROM alert WHERE id=?",Boolean.class,alert)).isTrue();
        mvc.perform(post("/api/students/"+student+"/signal-reviews").with(csrf()).contentType("application/json")
            .content(question.replace("QUESTIONED","CONFIRMED"))).andExpect(status().isCreated());
        mvc.perform(get("/api/students/"+student+"/explanation")).andExpect(status().isOk())
            .andExpect(jsonPath("$.pendingReviews").value(0)).andExpect(jsonPath("$.reviews.length()").value(2));
        assertThat(jdbc.queryForObject("SELECT human_review FROM alert WHERE id=?",Boolean.class,alert)).isFalse();
        assertThat(jdbc.queryForList("SELECT * FROM risk_snapshot WHERE student_id=? ORDER BY week",student)).isEqualTo(original);
    }

    @Test @WithMockUser(username="admin",roles="ADMIN")
    void validatesSignalsAndProtectsScenarioPostsWithCsrf() throws Exception {
        mvc.perform(post("/api/students/1/scenarios").contentType("application/json").content(ZERO_SIGNALS))
            .andExpect(status().isForbidden());
        mvc.perform(post("/api/students/1/scenarios").with(csrf()).contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/students/1/scenarios").with(csrf()).contentType("application/json")
            .content(ZERO_SIGNALS.replace("\"academic\":0","\"academic\":101"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/students/1/signal-reviews").with(csrf()).contentType("application/json")
            .content("{\"week\":6,\"dimension\":\"health\",\"status\":\"CONFIRMED\",\"note\":\"Fuera del catálogo permitido\"}"))
            .andExpect(status().isBadRequest());
    }

    @Test @WithMockUser(username="admin",roles="ADMIN")
    void excludedAndMaterializedStudentsCannotReceiveNewScenariosOrReviews() throws Exception {
        jdbc.update("UPDATE student SET opted_out=TRUE WHERE id=1");
        for (long id : new long[]{1,24}) {
            mvc.perform(get("/api/students/"+id+"/explanation")).andExpect(status().isOk())
                .andExpect(jsonPath("$.canReview").value(false));
            mvc.perform(post("/api/students/"+id+"/scenarios").with(csrf()).contentType("application/json").content(ZERO_SIGNALS))
                .andExpect(status().isConflict());
            mvc.perform(post("/api/students/"+id+"/signal-reviews").with(csrf()).contentType("application/json")
                .content("{\"week\":6,\"dimension\":\"academic\",\"status\":\"CONFIRMED\",\"note\":\"Dato verificado\"}"))
                .andExpect(status().isConflict());
        }
    }
}
