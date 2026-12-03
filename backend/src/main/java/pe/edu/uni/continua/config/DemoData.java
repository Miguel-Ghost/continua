package pe.edu.uni.continua.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.uni.continua.domain.Models.Snapshot;
import pe.edu.uni.continua.domain.RiskEngine;
import java.time.OffsetDateTime;
import java.util.*;

@Component
@Profile("demo")
public class DemoData implements CommandLineRunner {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final RiskEngine risk;
    private final String password;
    public DemoData(JdbcTemplate jdbc, PasswordEncoder encoder, RiskEngine risk,
                    @Value("${continua.demo-password}") String password) {
        this.jdbc=jdbc; this.encoder=encoder; this.risk=risk; this.password=password;
    }
    @Override @Transactional
    public void run(String... args) {
        if (jdbc.queryForObject("SELECT COUNT(*) FROM user_account", Integer.class)>0) return;
        String hash=encoder.encode(password);
        jdbc.update("INSERT INTO user_account(username,display_name,password_hash,role) VALUES ('admin','Mariana Torres',?,'ADMIN')",hash);
        jdbc.update("INSERT INTO user_account(username,display_name,password_hash,role) VALUES ('coordinacion','Coordinación académica',?,'COORDINATOR')",hash);
        String[] faculties={"FIIS","FC","FIEE","FIM","FIC","FIQT","FAUA"};
        String[] programs={"Ingeniería de Sistemas","Ciencias","Ingeniería Electrónica","Ingeniería Mecánica","Ingeniería Civil","Ingeniería Química","Arquitectura"};
        String[] tutorNames={"Lucía Mendoza","Carlos Vega","Ana Salazar","Jorge Castillo","Valeria Núñez","Luis Paredes","Daniela Ríos","Pedro Silva","Camila Torres","Diego Ramos","Paola Flores","Andrés León","Sofía Castro","Gabriel Ruiz"};
        for (int i=0;i<14;i++) {
            jdbc.update("INSERT INTO tutor(id,name,faculty) VALUES (?,?,?)",i+1,tutorNames[i],faculties[i/2]);
            jdbc.update("INSERT INTO user_account(username,display_name,password_hash,role,tutor_id) VALUES (?,?,?,'TUTOR',?)","tutor"+(i+1),tutorNames[i],hash,i+1);
        }
        String[] first={"Valentina","Mateo","Camila","Sebastián","Luciana","Diego","Sofía","Nicolás","Mariana","Alejandro","Daniela","Gabriel","Adriana","Rodrigo","Isabella","Joaquín","Renata","Leonardo","Andrea","Santiago","Paula","Emiliano","Natalia","Alonso"};
        String[] last={"Quispe","Flores","García","Huamán","Rojas","Torres","Mendoza","Vargas","Castillo","Salazar","Paredes","Chávez","Ramírez","Sánchez","Vega","Gutiérrez","Medina","Cruz","Ramos","Díaz","Pérez","Reyes","Soto","Navarro"};
        Random random=new Random(2026);
        long alertId=0;
        for(int f=0;f<7;f++) for(int i=0;i<24;i++) {
            long id=f*24L+i+1;
            boolean materialized=i==23;
            String name=first[(i+f*3)%24]+" "+last[(i*5+f)%24]+" "+last[(i*7+f+3)%24];
            jdbc.update("INSERT INTO student(id,code,name,email,faculty,program,cycle,materialized) VALUES (?,?,?,?,?,?,?,?)",
                id,"2026"+String.format("%04d",id)+"A",name,"estudiante"+id+"@example.edu",faculties[f],programs[f],i%2+1,materialized);
            List<Snapshot> history=new ArrayList<>();
            for(int week=4;week<=6;week++) {
                int base=i<9?8+i:i<17?27+(i-9)*3:52+(i-17)*5;
                int academic=Math.clamp(base+random.nextInt(13)-6+(week-4)*2,0,100);
                int disengagement=Math.clamp(base+random.nextInt(31)-15,0,100);
                int economic=random.nextInt(75), institutional=random.nextInt(45), trajectory=random.nextInt(50);
                double probability=risk.demonstrate(academic,disengagement,economic,institutional,trajectory);
                var snapshot=new Snapshot(week,probability,academic,disengagement,economic,institutional,trajectory);
                history.add(snapshot);
                jdbc.update("INSERT INTO risk_snapshot(student_id,week,probability,academic,disengagement,economic,institutional,trajectory) VALUES (?,?,?,?,?,?,?,?)",
                    id,week,probability,academic,disengagement,economic,institutional,trajectory);
            }
            String level=risk.level(history,faculties[f],materialized,false);
            if(!Set.of("HIGH","MEDIUM").contains(level)) continue;
            alertId++;
            String dimension=risk.dominant(history.getLast());
            String action=risk.recommendation(level,dimension);
            OffsetDateTime created=OffsetDateTime.now().minusHours(12+(id%6)*14);
            boolean assigned=i>=17&&i<=20;
            boolean completed=i==20;
            jdbc.update("INSERT INTO alert(id,student_id,level,status,human_review,dimension,action,created_at,due_at) VALUES (?,?,?,?,?,?,?,?,?)",
                alertId,id,level,completed?"CLOSED":assigned?"ACTIVE":"QUEUED",!risk.qualityPassed(faculties[f])&&!assigned,dimension,action,created,created.plus(risk.deadline(level,dimension)));
            if(assigned) jdbc.update("INSERT INTO intervention(alert_id,tutor_id,action,status,note,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
                alertId,f*2+1+i%2,action,completed?"COMPLETED":i%2==0?"IN_PROGRESS":"PLANNED",
                completed?"Se completó el acompañamiento acordado. Registro ficticio de demostración.":"Caso verificado por el tutor. Primera entrevista de acompañamiento programada. Datos ficticios.",
                created.plusHours(2),created.plusHours(4));
        }
        // Explicit fixture IDs must not overlap subsequent generated identities.
        jdbc.execute("ALTER TABLE student ALTER COLUMN id RESTART WITH 169");
        jdbc.execute("ALTER TABLE tutor ALTER COLUMN id RESTART WITH 15");
        jdbc.execute("ALTER TABLE alert ALTER COLUMN id RESTART WITH " + (alertId + 1));
        jdbc.update("INSERT INTO audit_event(actor,action,detail) VALUES ('sistema','DEMO_INITIALIZED','Escenario ficticio creado: 168 estudiantes, 7 facultades y 14 tutores. No contiene registros reales.')");
    }
}
