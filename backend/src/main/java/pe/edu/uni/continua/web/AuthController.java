package pe.edu.uni.continua.web;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import pe.edu.uni.continua.domain.Models.User;
import pe.edu.uni.continua.repository.WorkspaceRepository;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {
    private final AuthenticationManager manager;
    private final HttpSessionSecurityContextRepository contexts;
    private final WorkspaceRepository repository;
    public AuthController(AuthenticationManager manager, HttpSessionSecurityContextRepository contexts, WorkspaceRepository repository) {
        this.manager = manager; this.contexts = contexts; this.repository = repository;
    }
    public record Login(@NotBlank @Size(max=80) String username, @NotBlank @Size(max=100) String password) {}
    @GetMapping("/health") Map<String,String> health() { return Map.of("status", "UP", "service", "continua-api"); }
    @GetMapping("/auth/csrf") Map<String,String> csrf(CsrfToken token) { return Map.of("token", token.getToken()); }
    @GetMapping("/auth/me") User me(Authentication auth) { return repository.user(auth.getName()); }
    @PostMapping("/auth/login") User login(@Valid @RequestBody Login body, HttpServletRequest request, HttpServletResponse response) {
        Authentication auth = manager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(body.username(), body.password()));
        if (request.getSession(false) != null) request.changeSessionId();
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        repository.audit(auth.getName(), "LOGIN", "Inicio de sesión");
        return repository.user(auth.getName());
    }
}
