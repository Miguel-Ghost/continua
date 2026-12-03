package pe.edu.uni.continua.web;

import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import pe.edu.uni.continua.domain.Models.Workspace;
import pe.edu.uni.continua.service.WorkspaceService;
import pe.edu.uni.continua.service.Commands.*;

@RestController
@RequestMapping("/api")
public class WorkspaceController {
    private final WorkspaceService service;
    public WorkspaceController(WorkspaceService service) { this.service=service; }
    @GetMapping("/workspace") Workspace workspace(Authentication auth) { return service.workspace(auth.getName()); }
    @PostMapping("/students") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    void createStudent(Authentication auth,@Valid @RequestBody CreateStudent body) { service.createStudent(auth.getName(),body); }
    @PatchMapping("/students/{id}")
    void updateStudent(Authentication auth,@PathVariable long id,@Valid @RequestBody CreateStudent body) { service.updateStudent(auth.getName(),id,body); }
    @PostMapping("/students/{id}/snapshots") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    void snapshot(Authentication auth,@PathVariable long id,@Valid @RequestBody CreateSnapshot body) { service.snapshot(auth.getName(),id,body); }
    @PostMapping("/alerts/{id}/assign") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    void assign(Authentication auth,@PathVariable long id,@Valid @RequestBody AssignAlert body) { service.assign(auth.getName(),id,body); }
    @PatchMapping("/interventions/{id}") void update(Authentication auth,@PathVariable long id,@Valid @RequestBody UpdateIntervention body) { service.updateIntervention(auth.getName(),id,body); }
    @PostMapping("/students/{id}/opt-out") void optOut(Authentication auth,@PathVariable long id) { service.optOut(auth.getName(),id); }
}
