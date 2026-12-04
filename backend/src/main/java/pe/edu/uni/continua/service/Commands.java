package pe.edu.uni.continua.service;

import jakarta.validation.constraints.*;

/** Validated inputs shared by the HTTP adapter and application use cases. */
public final class Commands {
    private Commands() {}
    public record CreateStudent(@NotBlank @Pattern(regexp="[A-Za-z0-9-]{5,16}") String code,
        @NotBlank @Size(max=120) String name, @NotBlank @Email @Size(max=160) String email,
        @NotBlank String faculty, @NotBlank @Size(max=100) String program, @Min(1) @Max(20) int cycle) {}
    public record CreateSnapshot(@Min(4) @Max(6) int week, @Min(0) @Max(100) int academic,
        @Min(0) @Max(100) int disengagement, @Min(0) @Max(100) int economic,
        @Min(0) @Max(100) int institutional, @Min(0) @Max(100) int trajectory) {}
    public record AssignAlert(@NotNull @Positive Long tutorId, boolean reviewed,
        @NotBlank @Size(max=300) String action, @NotBlank @Size(max=2000) String note) {}
    public record UpdateIntervention(@NotBlank String status, @NotBlank @Size(max=2000) String note) {}
    public record AssistantRequest(@NotBlank @Pattern(regexp="brief|plan|contact|quality|changes|question") String task,
        @Size(max=500) String question) {}
    public record SimulateScenario(@NotNull @Min(0) @Max(100) Integer academic,
        @NotNull @Min(0) @Max(100) Integer disengagement, @NotNull @Min(0) @Max(100) Integer economic,
        @NotNull @Min(0) @Max(100) Integer institutional, @NotNull @Min(0) @Max(100) Integer trajectory) {}
    public record ReviewSignal(@Min(4) @Max(6) int week,
        @NotBlank @Pattern(regexp="academic|disengagement|economic|institutional|trajectory") String dimension,
        @NotBlank @Pattern(regexp="CONFIRMED|QUESTIONED") String status,
        @NotBlank @Size(min=5,max=1000) String note) {}
}
