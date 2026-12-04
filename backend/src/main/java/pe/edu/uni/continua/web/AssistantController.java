package pe.edu.uni.continua.web;

import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import pe.edu.uni.continua.domain.AssistantModels.AssistantResponse;
import pe.edu.uni.continua.service.AssistantService;
import pe.edu.uni.continua.service.Commands.AssistantRequest;

@RestController
@RequestMapping("/api/students/{id}/assistant")
public class AssistantController {
    private final AssistantService service;
    public AssistantController(AssistantService service) { this.service = service; }
    @PostMapping
    AssistantResponse prepare(Authentication auth, @PathVariable long id, @Valid @RequestBody AssistantRequest request) {
        return service.prepare(auth.getName(), id, request);
    }
}
