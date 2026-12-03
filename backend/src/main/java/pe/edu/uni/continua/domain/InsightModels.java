package pe.edu.uni.continua.domain;

import java.time.OffsetDateTime;
import java.util.List;

public final class InsightModels {
    private InsightModels() {}

    public record SignalReview(long id, int week, String dimension, String status,
                               String note, String actor, OffsetDateTime createdAt) {}
    public record Factor(String key, String label, int value, int referenceValue,
                         double contribution, String source, String evidence,
                         SignalReview review) {}
    public record FactorChange(String key, String label, int previousValue, int currentValue,
                               double contributionChange) {}
    public record CutChange(int previousWeek, int week, boolean comparable,
                            double previousProbability, double probability, Double difference,
                            String summary, List<FactorChange> factors) {}
    public record Explanation(boolean available, String modelVersion, String method,
                              Integer week, Double probability, double referenceProbability,
                              int referenceValue, String summary, String protocolSummary,
                              int pendingReviews, boolean canReview, List<Factor> factors,
                              List<CutChange> changes, List<SignalReview> reviews) {}
    public record Scenario(int week, String modelVersion, double recordedProbability,
                           double hypotheticalProbability, double difference, String recordedLevel,
                           String hypotheticalLevel, List<FactorChange> factors, String scope) {}
    public record CutMetadata(int week, String modelVersion, String source) {}
}
