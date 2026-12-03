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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:continua-test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "spring.profiles.active=demo"})
@AutoConfigureMockMvc
@Transactional
class WorkspaceIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Test void requiresAuthentication() throws Exception {
        mvc.perform(get("/api/workspace")).andExpect(status().isUnauthorized());
    }
    @Test void authenticatesWithCsrfAndStoresSession() throws Exception {
        var result=mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content("{\"username\":\"admin\",\"password\":\"Continua2026!\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN")).andReturn();
        assertThat(result.getRequest().getSession(false)).isNotNull();
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void csrfIsRequiredForMutations() throws Exception {
        mvc.perform(post("/api/students").contentType("application/json").content("{}"))
            .andExpect(status().isForbidden());
    }
    @Test @WithMockUser(username="tutor1",roles="TUTOR")
    void tutorSeesOnlyTheirFacultyAndCannotCreateStudents() throws Exception {
        mvc.perform(get("/api/workspace")).andExpect(status().isOk())
            .andExpect(jsonPath("$.students.length()").value(24))
            .andExpect(jsonPath("$.students[0].faculty").value("FIIS"))
            .andExpect(jsonPath("$.audit.length()").value(0));
        mvc.perform(post("/api/students").with(csrf()).contentType("application/json")
            .content("{\"code\":\"TEST2026\",\"name\":\"Prueba\",\"email\":\"test@example.edu\",\"faculty\":\"FIIS\",\"program\":\"Sistemas\",\"cycle\":1}"))
            .andExpect(status().isForbidden());
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void createsStudentAndNewAlertsWithoutFixtureIdentityCollisions() throws Exception {
        mvc.perform(post("/api/students").with(csrf()).contentType("application/json")
            .content("{\"code\":\"NEW2026\",\"name\":\"Estudiante de prueba\",\"email\":\"test@example.edu\",\"faculty\":\"FIIS\",\"program\":\"Sistemas\",\"cycle\":1}"))
            .andExpect(status().isCreated());
        Long student=jdbc.queryForObject("SELECT id FROM student WHERE code='NEW2026'",Long.class);
        for (int week=4;week<=5;week++) {
            mvc.perform(post("/api/students/"+student+"/snapshots").with(csrf()).contentType("application/json")
                .content("{\"week\":"+week+",\"academic\":90,\"disengagement\":80,\"economic\":30,\"institutional\":30,\"trajectory\":30}"))
                .andExpect(status().isCreated());
        }
        assertThat(jdbc.queryForObject("SELECT level FROM alert WHERE student_id=?",String.class,student)).isEqualTo("HIGH");
        mvc.perform(post("/api/students/"+student+"/snapshots").with(csrf()).contentType("application/json")
            .content("{\"week\":5,\"academic\":90,\"disengagement\":80,\"economic\":30,\"institutional\":30,\"trajectory\":30}"))
            .andExpect(status().isConflict());
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void preventsCapacityOverflowAndRequiresHumanReview() throws Exception {
        Long alert=jdbc.queryForObject("SELECT a.id FROM alert a JOIN student s ON s.id=a.student_id WHERE a.status='QUEUED' AND s.faculty='FIIS' ORDER BY a.id LIMIT 1",Long.class);
        String body="{\"tutorId\":1,\"reviewed\":true,\"action\":\"Entrevista inicial\",\"note\":\"Caso revisado\"}";
        mvc.perform(post("/api/alerts/"+alert+"/assign").with(csrf()).contentType("application/json")
            .content(body.replace("true","false"))).andExpect(status().isBadRequest());
        jdbc.update("UPDATE tutor SET capacity=1 WHERE id=1");
        mvc.perform(post("/api/alerts/"+alert+"/assign").with(csrf()).contentType("application/json").content(body))
            .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT status FROM alert WHERE id=?",String.class,alert)).isEqualTo("QUEUED");
    }
    @Test @WithMockUser(username="admin",roles="ADMIN")
    void assignsOnceAndClosesCaseAndOptOutExcludesEvaluation() throws Exception {
        Long alert=jdbc.queryForObject("SELECT a.id FROM alert a JOIN student s ON s.id=a.student_id WHERE a.status='QUEUED' AND s.faculty='FIIS' ORDER BY a.id LIMIT 1",Long.class);
        String body="{\"tutorId\":1,\"reviewed\":true,\"action\":\"Plan de acompañamiento\",\"note\":\"Verificación realizada\"}";
        mvc.perform(post("/api/alerts/"+alert+"/assign").with(csrf()).contentType("application/json").content(body)).andExpect(status().isCreated());
        mvc.perform(post("/api/alerts/"+alert+"/assign").with(csrf()).contentType("application/json").content(body)).andExpect(status().isConflict());
        Long intervention=jdbc.queryForObject("SELECT id FROM intervention WHERE alert_id=?",Long.class,alert);
        mvc.perform(patch("/api/interventions/"+intervention).with(csrf()).contentType("application/json")
            .content("{\"status\":\"COMPLETED\",\"note\":\"Plan concluido\"}")).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT status FROM alert WHERE id=?",String.class,alert)).isEqualTo("CLOSED");
        Long student=jdbc.queryForObject("SELECT student_id FROM alert WHERE id=?",Long.class,alert);
        mvc.perform(post("/api/students/"+student+"/opt-out").with(csrf())).andExpect(status().isOk());
        mvc.perform(post("/api/students/"+student+"/snapshots").with(csrf()).contentType("application/json")
            .content("{\"week\":6,\"academic\":80,\"disengagement\":70,\"economic\":50,\"institutional\":40,\"trajectory\":50}"))
            .andExpect(status().isConflict());
    }
}
