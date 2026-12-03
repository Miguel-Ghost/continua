package pe.edu.uni.continua.web;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import pe.edu.uni.continua.domain.InsightModels.*;
import pe.edu.uni.continua.service.Commands.*;
import pe.edu.uni.continua.service.StudentInsightsService;

@RestController
@RequestMapping("/api/students/{id}")
public class StudentInsightsController {
    private final StudentInsightsService service;

    public StudentInsightsController(StudentInsightsService service) { this.service = service; }

    @GetMapping("/explanation")
    Explanation explanation(Authentication auth, @PathVariable long id) {
        return service.explanation(auth.getName(), id);
    }

    @PostMapping("/scenarios")
    Scenario scenario(Authentication auth, @PathVariable long id, @Valid @RequestBody SimulateScenario body) {
        return service.simulate(auth.getName(), id, body);
    }

    @PostMapping("/signal-reviews")
    @ResponseStatus(HttpStatus.CREATED)
    void review(Authentication auth, @PathVariable long id, @Valid @RequestBody ReviewSignal body) {
        service.review(auth.getName(), id, body);
    }
}
