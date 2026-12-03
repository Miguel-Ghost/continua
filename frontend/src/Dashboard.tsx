import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Users,
  BellRing,
  HeartHandshake,
  Clock3,
  SlidersHorizontal,
  ChevronRight,
  Download,
  CircleCheck,
  TrendingUp,
  ArrowUpRight,
  Layers3,
} from "lucide-react";
import type { Workspace, Student, Page, Alert } from "./types";
import { chartPalette } from "./theme";
import { Avatar, Badge, Score, percent, Empty, date } from "./components";

interface Props {
  data: Workspace;
  students: Student[];
  onStudent: (s: Student) => void;
  onPage: (p: Page) => void;
  onAssign: (a: Alert) => void;
  onExport: () => void;
}
export default function Dashboard({
  data,
  students,
  onStudent,
  onPage,
  onAssign,
  onExport,
}: Props) {
  const ids = new Set(students.map((s) => s.id));
  const alerts = data.alerts.filter((a) => ids.has(a.studentId));
  const interventions = data.interventions.filter((i) => ids.has(i.studentId));
  const open = alerts.filter((a) => a.status !== "CLOSED");
  const queued = alerts.filter((a) => a.status === "QUEUED");
  const high = students.filter((s) => s.level === "HIGH").length;
  const active = interventions.filter((i) => i.status !== "COMPLETED").length;
  const completed = interventions.filter(
    (i) => i.status === "COMPLETED",
  ).length;
  const distribution = [
    {
      name: "Bajo",
      value: students.filter((s) => s.level === "LOW").length,
      color: chartPalette.low,
    },
    {
      name: "Medio",
      value: students.filter((s) => s.level === "MEDIUM").length,
      color: chartPalette.medium,
    },
    { name: "Alto", value: high, color: chartPalette.high },
    {
      name: "Otros",
      value: students.filter((s) =>
        ["MATERIALIZED", "PENDING", "EXCLUDED"].includes(s.level),
      ).length,
      color: chartPalette.other,
    },
  ];
  const chart = [4, 5, 6].map((week) => {
    const snapshots = students.flatMap((s) =>
      s.history.filter((h) => h.week === week),
    );
    return {
      name: `Semana ${week}`,
      Alto: snapshots.filter((h) => h.probability >= 0.273).length,
      Medio: snapshots.filter(
        (h) => h.probability >= 0.164 && h.probability < 0.273,
      ).length,
    };
  });
  const priority = [...queued]
    .sort(
      (a, b) =>
        (a.level === "HIGH" ? 0 : 1) - (b.level === "HIGH" ? 0 : 1) ||
        (students.find((s) => s.id === b.studentId)?.history.at(-1)
          ?.probability || 0) -
          (students.find((s) => s.id === a.studentId)?.history.at(-1)
            ?.probability || 0),
    )
    .slice(0, 5);
  const faculties = new Set(students.map((s) => s.faculty));
  const tutors = data.tutors.filter((t) => faculties.has(t.faculty));
  const capacity = tutors.reduce((sum, t) => sum + t.capacity, 0);
  return (
    <>
      <div className="welcome">
        <div>
          <div className="eyebrow">ACOMPAÑAMIENTO QUE TRANSFORMA</div>
          <h1>
            Cada trayectoria importa<span>.</span>
          </h1>
          <p>Una mirada oportuna para acompañar a quienes más lo necesitan.</p>
        </div>
        <button className="button button-white" onClick={onExport}>
          <Download size={16} />
          Exportar reporte
        </button>
      </div>
      <div className="overview-label">
        <span>
          <span className="live-dot" />
          Panorama del ciclo <strong>2026-II</strong>
        </span>
        <span>Último corte · Semana 6</span>
      </div>
      <div className="stats-grid">
        <Metric
          label="Estudiantes en seguimiento"
          value={students.length}
          icon={<Users size={19} />}
          footer={
            <>
              <Layers3 size={13} />
              {faculties.size} facultades participantes
            </>
          }
        />
        <Metric
          label="Alertas por atender"
          value={open.length}
          icon={<BellRing size={19} />}
          tone="orange"
          footer={
            <>
              <span className="tiny-dot red" />
              {high} estudiantes con riesgo alto
            </>
          }
        />
        <Metric
          label="Casos en acompañamiento"
          value={active}
          icon={<HeartHandshake size={19} />}
          footer={
            <>
              <CircleCheck size={13} />
              {completed} intervenciones completadas
            </>
          }
        />
        <Metric
          label="En cola priorizada"
          value={queued.length}
          icon={<Clock3 size={19} />}
          footer={<>Revisión humana antes de intervenir</>}
        />
      </div>
      <div className="charts-grid">
        <section className="card evolution-card">
          <div className="card-heading">
            <div>
              <h2>Evolución de las señales de riesgo</h2>
              <p>Distribución de puntuaciones en la ventana temprana</p>
            </div>
            <span className="subtle-tag">Semanas 4–6</span>
          </div>
          <div className="chart-legend">
            <span>
              <i style={{ background: chartPalette.high }} />
              Puntuación alta
            </span>
            <span>
              <i style={{ background: chartPalette.medium }} />
              Puntuación media
            </span>
          </div>
          <div className="evolution-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chart}
                margin={{ top: 12, right: 16, bottom: 0, left: -26 }}
              >
                <defs>
                  <linearGradient id="highGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={chartPalette.high}
                      stopOpacity={0.2}
                    />
                    <stop
                      offset="100%"
                      stopColor={chartPalette.high}
                      stopOpacity={0}
                    />
                  </linearGradient>
                  <linearGradient
                    id="mediumGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={chartPalette.medium}
                      stopOpacity={0.13}
                    />
                    <stop
                      offset="100%"
                      stopColor={chartPalette.medium}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke={chartPalette.grid}
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartPalette.text, fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartPalette.text, fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: `1px solid ${chartPalette.border}`,
                    fontSize: 13,
                  }}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="Medio"
                  stroke={chartPalette.medium}
                  strokeWidth={2.5}
                  fill="url(#mediumGradient)"
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="Alto"
                  stroke={chartPalette.high}
                  strokeWidth={2.5}
                  fill="url(#highGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-note">
            <TrendingUp size={14} />
            Señales demostrativas antes de aplicar persistencia y revisión por
            facultad.
          </div>
        </section>
        <section className="card distribution-card">
          <div className="card-heading">
            <div>
              <h2>Una mirada al riesgo</h2>
              <p>Clasificación operativa · Semana 6</p>
            </div>
            <SlidersHorizontal size={17} className="muted" />
          </div>
          <div className="donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={distribution}
                  dataKey="value"
                  innerRadius={70}
                  outerRadius={90}
                  paddingAngle={3}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                >
                  {distribution.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{students.length}</strong>
              <span>estudiantes</span>
            </div>
          </div>
          <div className="distribution-legend">
            {distribution.map((d) => (
              <div key={d.name}>
                <span>
                  <i style={{ background: d.color }} />
                  {d.name}
                </span>
                <strong>
                  {d.value}
                  <small>
                    {students.length
                      ? percent(d.value / students.length)
                      : "0%"}
                  </small>
                </strong>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="bottom-grid">
        <section className="card priority-card">
          <div className="card-heading">
            <div>
              <div className="heading-with-count">
                <h2>Atención prioritaria</h2>
                <span className="count-pill">{queued.length}</span>
              </div>
              <p>Un primer contacto puede hacer la diferencia.</p>
            </div>
            <button className="text-button" onClick={() => onPage("alerts")}>
              Ver todas
              <ChevronRight size={15} />
            </button>
          </div>
          {priority.length === 0 ? (
            <Empty
              title="La cola está al día"
              text="No tienes alertas pendientes en esta selección."
            />
          ) : (
            <div className="table-scroll">
              <table className="student-table compact-table">
                <thead>
                  <tr>
                    <th>Estudiante</th>
                    <th>Nivel de riesgo</th>
                    <th>IDRA demo</th>
                    <th>Atención</th>
                  </tr>
                </thead>
                <tbody>
                  {priority.map((a) => {
                    const s = students.find((s) => s.id === a.studentId)!;
                    return (
                      <tr key={a.id}>
                        <td>
                          <button
                            className="student-link"
                            onClick={() => onStudent(s)}
                          >
                            <Avatar name={s.name} />
                            <span>
                              <strong>{s.name}</strong>
                              <small>
                                {s.code} · {s.faculty}
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>
                          <Badge level={a.level} />
                        </td>
                        <td>
                          <Score student={s} />
                        </td>
                        <td>
                          <button
                            className="row-action"
                            onClick={() => onAssign(a)}
                            aria-label={`Revisar caso de ${s.name}`}
                          >
                            Revisar
                            <ArrowUpRight size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="table-footer">
            <span>
              <span className="tiny-dot green" />
              Priorización por nivel y puntuación
            </span>
            <span>Máximo 15 casos por tutor</span>
          </div>
        </section>
        <section className="capacity-card">
          <div className="capacity-icon">
            <HeartHandshake size={23} />
          </div>
          <span className="eyebrow">EL LADO HUMANO DEL SISTEMA</span>
          <h2>
            Capacidad para
            <br />
            acompañar.
          </h2>
          <p>
            Hacemos visible la carga de atención para cuidar a estudiantes y
            tutores.
          </p>
          <div className="capacity-number">
            <strong>
              {active}
              <span> / {capacity}</span>
            </strong>
            <span>casos activos</span>
          </div>
          <div className="capacity-track">
            <span
              style={{ width: `${capacity ? (active / capacity) * 100 : 0}%` }}
            />
          </div>
          <div className="capacity-foot">
            <span>{tutors.length} tutores disponibles</span>
            <span>{capacity ? percent(active / capacity) : "0%"} ocupado</span>
          </div>
          <button onClick={() => onPage("tutors")}>
            Ver equipo de acompañamiento
            <ChevronRight size={16} />
          </button>
        </section>
      </div>
      <section className="activity-strip">
        <span className="activity-icon">
          <CircleCheck size={19} />
        </span>
        <div>
          <strong>El acompañamiento continúa</strong>
          <p>
            {interventions.length
              ? `Última actualización de un caso: ${date(interventions[0].updatedAt)}. Cada intervención queda registrada para dar continuidad.`
              : "Cada revisión e intervención quedará registrada para dar continuidad."}
          </p>
        </div>
        <button className="text-button" onClick={() => onPage("interventions")}>
          Ver intervenciones
          <ChevronRight size={15} />
        </button>
      </section>
    </>
  );
}
function Metric({
  label,
  value,
  icon,
  footer,
  tone = "",
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  footer: React.ReactNode;
  tone?: string;
}) {
  return (
    <section className={`metric card ${tone}`}>
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <strong className="metric-number">{value.toLocaleString("es-PE")}</strong>
      <div className="metric-footer">{footer}</div>
    </section>
  );
}
