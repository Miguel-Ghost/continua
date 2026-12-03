package pe.edu.uni.continua.domain;

import java.util.Arrays;
import pe.edu.uni.continua.domain.Models.Snapshot;

/** The five administrative signals used by the illustrative formula. */
public enum RiskDimension {
    ACADEMIC("academic", "Académica", .506),
    DISENGAGEMENT("disengagement", "Desvinculación", .234),
    ECONOMIC("economic", "Económica", .035),
    INSTITUTIONAL("institutional", "Institucional", .166),
    TRAJECTORY("trajectory", "Trayectoria", .059);

    private final String key;
    private final String label;
    private final double weight;

    RiskDimension(String key, String label, double weight) {
        this.key = key;
        this.label = label;
        this.weight = weight;
    }

    public String key() { return key; }
    public String label() { return label; }
    public double weight() { return weight; }

    public int value(Snapshot snapshot) {
        return switch (this) {
            case ACADEMIC -> snapshot.academic();
            case DISENGAGEMENT -> snapshot.disengagement();
            case ECONOMIC -> snapshot.economic();
            case INSTITUTIONAL -> snapshot.institutional();
            case TRAJECTORY -> snapshot.trajectory();
        };
    }

    public static RiskDimension fromKey(String key) {
        return Arrays.stream(values()).filter(d -> d.key.equals(key)).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Dimensión desconocida"));
    }
}
