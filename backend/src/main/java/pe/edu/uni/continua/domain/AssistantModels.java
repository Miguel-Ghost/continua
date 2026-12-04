package pe.edu.uni.continua.domain;

import java.util.List;

public final class AssistantModels {
    private AssistantModels() {}
    public record PlanStep(String when, String title, String detail, String owner) {}
    public record Evidence(String label, String detail, String source) {}
    public record AssistantResponse(String intent, String title, String summary, List<String> observations,
        List<PlanStep> plan, String contactDraft, List<String> questions, List<Evidence> evidence,
        String method, String scope, String suggestedAction, String suggestedNote) {}
}
