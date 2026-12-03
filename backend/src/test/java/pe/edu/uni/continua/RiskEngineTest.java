package pe.edu.uni.continua;

import org.junit.jupiter.api.Test;
import pe.edu.uni.continua.domain.Models.Snapshot;
import pe.edu.uni.continua.domain.RiskEngine;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;

class RiskEngineTest {
    private final RiskEngine risk=new RiskEngine();
    private Snapshot snapshot(int week,double p) { return new Snapshot(week,p,60,50,20,10,30); }
    @Test void requiresConsecutiveCutsAboveThreshold() {
        assertThat(risk.level(List.of(snapshot(4,.4)),"FIIS",false,false)).isEqualTo("PENDING");
        assertThat(risk.level(List.of(snapshot(4,.4),snapshot(6,.4)),"FIIS",false,false)).isEqualTo("PENDING");
        assertThat(risk.level(List.of(snapshot(5,.1),snapshot(6,.4)),"FIIS",false,false)).isEqualTo("PENDING");
        assertThat(risk.level(List.of(snapshot(5,.2),snapshot(6,.4)),"FIIS",false,false)).isEqualTo("HIGH");
    }
    @Test void downgradesWhenFacultyQualityIsInsufficient() {
        assertThat(risk.level(List.of(snapshot(5,.4),snapshot(6,.4)),"FIQT",false,false)).isEqualTo("MEDIUM");
        assertThat(risk.level(List.of(snapshot(5,.4),snapshot(6,.4)),"FAUA",false,false)).isEqualTo("MEDIUM");
    }
    @Test void respectsOptOutAndMaterializationAndThresholdEdges() {
        var history=List.of(snapshot(5,.3),snapshot(6,.3));
        assertThat(risk.level(history,"FIIS",true,false)).isEqualTo("MATERIALIZED");
        assertThat(risk.level(history,"FIIS",false,true)).isEqualTo("EXCLUDED");
        assertThat(risk.level(List.of(snapshot(5,.164),snapshot(6,.273)),"FIIS",false,false)).isEqualTo("HIGH");
        assertThat(risk.level(List.of(snapshot(5,.164),snapshot(6,.164)),"FIIS",false,false)).isEqualTo("MEDIUM");
        assertThat(risk.level(List.of(snapshot(6,.1639)),"FIIS",false,false)).isEqualTo("LOW");
    }
    @Test void derivesContactDeadlinesFromRiskAndDimension() {
        assertThat(risk.deadline("HIGH","Académica").toHours()).isEqualTo(48);
        assertThat(risk.deadline("HIGH","Económica").toHours()).isEqualTo(72);
        assertThat(risk.deadline("MEDIUM","Académica").toHours()).isEqualTo(168);
    }
}
