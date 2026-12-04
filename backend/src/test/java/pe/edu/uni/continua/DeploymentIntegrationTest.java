package pe.edu.uni.continua;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import com.fasterxml.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:continua-deployment;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.profiles.active=demo",
    "continua.allowed-origins=https://miguel-ghost.github.io",
    "server.servlet.session.cookie.secure=true",
    "server.servlet.session.cookie.same-site=None"
})
@AutoConfigureMockMvc
class DeploymentIntegrationTest {
    private static final String ORIGIN = "https://miguel-ghost.github.io";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test void permitsPreflightOnlyForConfiguredPagesOrigin() throws Exception {
        mvc.perform(options("/api/auth/login").header("Origin", ORIGIN)
            .header("Access-Control-Request-Method", "POST")
            .header("Access-Control-Request-Headers", "content-type,x-xsrf-token"))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN))
            .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
        mvc.perform(options("/api/auth/login").header("Origin", "https://unknown.example")
            .header("Access-Control-Request-Method", "POST"))
            .andExpect(status().isForbidden())
            .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test void crossOriginLoginKeepsCsrfAndAuthenticatedSession() throws Exception {
        var csrf = mvc.perform(get("/api/auth/csrf").secure(true).header("Origin", ORIGIN))
            .andExpect(status().isOk()).andReturn();
        String token = json.readTree(csrf.getResponse().getContentAsString()).get("token").asText();
        String cookie = csrf.getResponse().getHeader("Set-Cookie");
        assertThat(cookie).contains("Secure", "HttpOnly");
        // MockHttpServletResponse omits generic Servlet 6 cookie attributes in its header.
        assertThat(csrf.getResponse().getCookie("XSRF-TOKEN").getAttribute("SameSite")).isEqualTo("None");
        var login = mvc.perform(post("/api/auth/login").secure(true).header("Origin", ORIGIN)
            .cookie(new Cookie("XSRF-TOKEN", token)).header("X-XSRF-TOKEN", token)
            .contentType("application/json")
            .content("{\"username\":\"admin\",\"password\":\"Continua2026!\"}"))
            .andExpect(status().isOk()).andReturn();
        var session = (MockHttpSession) login.getRequest().getSession(false);
        assertThat(session).isNotNull();
        mvc.perform(get("/api/workspace").secure(true).session(session).header("Origin", ORIGIN))
            .andExpect(status().isOk())
            .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN))
            .andExpect(jsonPath("$.students.length()").value(168));
        mvc.perform(post("/api/students").secure(true).session(session).header("Origin", ORIGIN)
            .contentType("application/json").content("{}"))
            .andExpect(status().isForbidden());
    }

    @Test void corsDoesNotMakePrivateDataPublic() throws Exception {
        mvc.perform(get("/api/workspace").header("Origin", ORIGIN))
            .andExpect(status().isUnauthorized());
    }
}
