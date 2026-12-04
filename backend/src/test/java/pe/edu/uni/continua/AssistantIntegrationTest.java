package pe.edu.uni.continua;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:continua-test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "spring.profiles.active=demo"})
@AutoConfigureMockMvc
@Transactional
class AssistantIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    private static final String PLAN="{\"task\":\"plan\"}";

    @Test void assistantRequiresAuthentication() throws Exception {
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json").content(PLAN))
            .andExpect(status().isUnauthorized());
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void assistantRequiresCsrf() throws Exception {
        mvc.perform(post("/api/students/23/assistant").contentType("application/json").content(PLAN))
            .andExpect(status().isForbidden());
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void proposesGroundedPlanWithoutChangingStudentRecords() throws Exception {
        var cuts=jdbc.queryForList("SELECT * FROM risk_snapshot WHERE student_id=23 ORDER BY week");
        var alerts=jdbc.queryForList("SELECT * FROM alert WHERE student_id=23");
        var interventions=jdbc.queryForList("SELECT * FROM intervention ORDER BY id");
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json").content(PLAN))
            .andExpect(status().isOk()).andExpect(jsonPath("$.intent").value("PLAN"))
            .andExpect(jsonPath("$.plan.length()").value(4))
            .andExpect(jsonPath("$.evidence[0].detail").value(org.hamcrest.Matchers.containsString("Semana 6")))
            .andExpect(jsonPath("$.scope").value(org.hamcrest.Matchers.containsString("no es un modelo generativo")))
            .andExpect(jsonPath("$.suggestedNote").value(org.hamcrest.Matchers.containsString("revisión profesional")));
        assertThat(jdbc.queryForList("SELECT * FROM risk_snapshot WHERE student_id=23 ORDER BY week")).isEqualTo(cuts);
        assertThat(jdbc.queryForList("SELECT * FROM alert WHERE student_id=23")).isEqualTo(alerts);
        assertThat(jdbc.queryForList("SELECT * FROM intervention ORDER BY id")).isEqualTo(interventions);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM audit_event WHERE action='ASSISTANT_PLAN'",Integer.class)).isEqualTo(1);
    }
    @Test @WithMockUser(username="tutor1",roles="TUTOR")
    void tutorCannotAnalyzeAnotherFaculty() throws Exception {
        mvc.perform(post("/api/students/25/assistant").with(csrf()).contentType("application/json").content(PLAN))
            .andExpect(status().isNotFound());
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json").content(PLAN))
            .andExpect(status().isOk());
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void classifiesSpanishConsultationAndHandlesUnknownScope() throws Exception {
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json")
            .content("{\"task\":\"question\",\"question\":\"Propón un plan de siete días\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.intent").value("PLAN"));
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json")
            .content("{\"task\":\"question\",\"question\":\"pizza astronomia volcan\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.intent").value("GENERAL"));
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void rejectsEmptyQuestionsAndUnsupportedTasksAndIneligibleCases() throws Exception {
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json")
            .content("{\"task\":\"question\",\"question\":\" \"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/students/23/assistant").with(csrf()).contentType("application/json")
            .content("{\"task\":\"execute\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/students/24/assistant").with(csrf()).contentType("application/json").content(PLAN))
            .andExpect(status().isConflict());
    }
}
