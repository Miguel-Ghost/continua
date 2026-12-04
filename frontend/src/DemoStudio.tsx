import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Eye,
  FlaskConical,
  Focus,
  HeartHandshake,
  Info,
  LoaderCircle,
  Play,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { api } from "./api";
import {
  Avatar,
  Badge,
  Empty,
  dimensionLabels,
  facultyNames,
  levelNames,
  percent,
  statusNames,
} from "./components";
import { points } from "./StudentInsights";
import { demoCandidates, recordedSignals, scenarioPreset } from "./demoJourney";
import type { DemoPreset, Signals } from "./demoJourney";
import type {
  Alert,
  DimensionKey,
  Explanation,
  Intervention,
  Scenario,
  Student,
  Workspace,
} from "./types";
import "./demo.css";

const stages = [
  {
    title: "Detectar",
    question: "¿A quién acompañamos primero?",
    duration: "45 s",
    icon: Activity,
    cue: "Parte del panorama registrado. Selecciona un caso y muestra sus cortes: una puntuación orienta la revisión; no determina el destino de una persona.",
  },
  {
    title: "Comprender",
    question: "Una alerta que podemos explicar.",
    duration: "60 s",
    icon: Sparkles,
    cue: "Explica la referencia y los aportes positivos y negativos. Abre una señal para mostrar su evidencia. La descomposición corresponde a una fórmula ponderada; no es SHAP ni un modelo predictivo entrenado.",
  },
  {
    title: "Explorar",
    question: "¿Qué cambiaría en este escenario?",
    duration: "90 s",
    icon: FlaskConical,
    cue: "Selecciona el escenario combinado y pide a Java que lo evalúe. Compara el registro y el escenario, cambia un deslizador y vuelve a calcular. Son señales hipotéticas sujetas a validación.",
  },
  {
    title: "Acompañar",
    question: "La tecnología orienta. Tú decides.",
    duration: "45 s",
    icon: HeartHandshake,
    cue: "Muestra los tutores y su capacidad real. Abre la revisión y asignación, confirma el contexto y registra un acuerdo. La intervención permanece en el sistema; simular no cambia el expediente.",
  },
] as const;
const presets: { id: DemoPreset; title: string; detail: string }[] = [
  { id: "academic", title: "Señal académica", detail: "Académica −25 puntos" },
  {
    id: "engagement",
    title: "Desvinculación",
    detail: "Desvinculación −30 puntos",
  },
  {
    id: "combined",
    title: "Escenario combinado",
    detail: "Académica −45 · desvinculación −40 · institucional −15",
  },
];

interface Props {
  data: Workspace;
  presenting: boolean;
  onPresent: () => void;
  onStudent: (student: Student) => void;
  onAssign: (alert: Alert) => void;
  onIntervention: (intervention: Intervention) => void;
  onAssistant: (student: Student) => void;
}

export default function DemoStudio(props: Props) {
  const candidates = useMemo(() => demoCandidates(props.data), [props.data]);
  const [selectedId, setSelectedId] = useState<number | null>(
    () => candidates[0]?.id ?? null,
  );
  const student = candidates.find((s) => s.id === selectedId) ?? candidates[0];
  if (!student)
    return (
      <Empty
        title="Sin casos disponibles para el recorrido"
        text="Se necesitan estudiantes participantes con al menos dos cortes registrados."
      />
    );
  return (
    <CaseJourney
      key={`${student.id}-${student.history.at(-1)?.week}`}
      {...props}
      student={student}
      candidates={candidates}
      onSelect={setSelectedId}
    />
  );
}

function CaseJourney({
  data,
  student,
  candidates,
  onSelect,
  presenting,
  onPresent,
  onStudent,
  onAssign,
  onIntervention,
  onAssistant,
}: Props & {
  student: Student;
  candidates: Student[];
  onSelect: (id: number) => void;
}) {
  const [stage, setStage] = useState(0);
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [explanationError, setExplanationError] = useState("");
  const [factorKey, setFactorKey] = useState<DimensionKey | null>(null);
  const recorded = recordedSignals(student);
  const [signals, setSignals] = useState<Signals>(recorded);
  const [result, setResult] = useState<Scenario | null>(null);
  const [comparisons, setComparisons] = useState<
    { name: string; result: Scenario }[]
  >([]);
  const [scenarioName, setScenarioName] = useState("Escenario personalizado");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const revision = useRef(0);
  const alive = useRef(true);
  const sceneHeading = useRef<HTMLDivElement>(null);
  const previousStage = useRef(stage);
  const latest = student.history.at(-1)!;
  const id = useId();
  useEffect(() => {
    if (previousStage.current !== stage) {
      sceneHeading.current?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      previousStage.current = stage;
    }
  }, [stage]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    let current = true;
    setExplanation(null);
    setExplanationError("");
    void api<Explanation>(`/students/${student.id}/explanation`)
      .then((value) => {
        if (current) setExplanation(value);
      })
      .catch((e) => {
        if (current)
          setExplanationError(
            e instanceof Error
              ? e.message
              : "No se pudo cargar la explicación.",
          );
      });
    return () => {
      current = false;
    };
  }, [student.id, reloadKey]);
  useEffect(() => {
    const changeStage = (event: KeyboardEvent) => {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        (event.target as HTMLElement).closest(
          "input, select, textarea, button, a, [contenteditable]",
        )
      )
        return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setStage((s) => Math.min(3, s + 1));
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setStage((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener("keydown", changeStage);
    return () => window.removeEventListener("keydown", changeStage);
  }, []);
  const alert = data.alerts.find(
    (a) => a.studentId === student.id && a.status !== "CLOSED",
  );
  const intervention = data.interventions.find(
    (i) => i.studentId === student.id && i.status !== "COMPLETED",
  );
  const tutors = data.tutors.filter((t) => t.faculty === student.faculty);
  const availableTutors = tutors.filter(
    (t) =>
      t.activeCases < t.capacity &&
      (data.user.role !== "TUTOR" || t.id === data.user.tutorId),
  );
  const activeInterventions = data.interventions.filter(
    (i) => i.status !== "COMPLETED",
  );
  const facultyRows = [...new Set(data.students.map((s) => s.faculty))].map(
    (faculty) => {
      const group = data.students.filter((s) => s.faculty === faculty);
      return {
        faculty,
        total: group.length,
        high: group.filter((s) => s.level === "HIGH").length,
        medium: group.filter((s) => s.level === "MEDIUM").length,
        low: group.filter((s) => s.level === "LOW").length,
      };
    },
  );
  const factor =
    explanation?.factors.find((f) => f.key === factorKey) ??
    explanation?.factors[0];
  const maxContribution = Math.max(
    ...(explanation?.factors.map((f) => Math.abs(f.contribution)) ?? []),
    0.01,
  );
  function update(key: DimensionKey, value: number) {
    revision.current++;
    setSignals((s) => ({ ...s, [key]: value }));
    setResult(null);
    setError("");
    setScenarioName("Escenario personalizado");
  }
  function choosePreset(preset: (typeof presets)[number]) {
    revision.current++;
    setSignals(scenarioPreset(recorded, preset.id));
    setScenarioName(preset.title);
    setResult(null);
    setError("");
  }
  async function simulate() {
    const current = revision.current;
    setBusy(true);
    setError("");
    try {
      const outcome = await api<Scenario>(`/students/${student.id}/scenarios`, {
        method: "POST",
        body: JSON.stringify(signals),
      });
      if (alive.current && current === revision.current) {
        setResult(outcome);
        setComparisons((previous) =>
          [{ name: scenarioName, result: outcome }, ...previous].slice(0, 3),
        );
      }
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error ? e.message : "No se pudo calcular el escenario.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  const scenarioAvailable =
    !!explanation?.available && explanation.week === latest.week;
  return (
    <section
      className="jury-demo"
      aria-label="Presentación guiada del proyecto"
    >
      <div className="jury-toolbar">
        <span className="jury-kicker">
          <Play size={15} /> PRESENTACIÓN DEL PROYECTO <span>4 minutos</span>
        </span>
        <button className="button button-white" onClick={onPresent}>
          {presenting ? <X size={16} /> : <Focus size={16} />}
          {presenting ? "Volver al espacio de trabajo" : "Vista para proyectar"}
        </button>
      </div>
      <header className="jury-hero">
        <div>
          <span className="jury-eyebrow">DE LA SEÑAL AL ACOMPAÑAMIENTO</span>
          <h1>
            Ver a tiempo.
            <br />
            <em>Actuar con contexto.</em>
          </h1>
          <p>
            Una alerta cobra sentido cuando podemos comprenderla y convertirla
            en atención humana.
          </p>
          <div className="jury-hero-tags">
            <span>
              <ShieldCheck size={14} /> Decisión humana
            </span>
            <span>
              <FlaskConical size={14} /> Escenarios calculados por Java
            </span>
          </div>
        </div>
        <div className="jury-orbit" aria-hidden="true">
          <div className="jury-orbit-ring" />
          <div className="jury-orbit-ring inner" />
          <div className="jury-orbit-center">
            <HeartHandshake size={48} />
            <span>
              Cada trayectoria
              <br />
              cuenta.
            </span>
          </div>
          <span className="jury-orbit-label a">Datos</span>
          <span className="jury-orbit-label b">Contexto</span>
          <span className="jury-orbit-label c">Personas</span>
        </div>
      </header>
      <div className="jury-metrics">
        <div>
          <Users size={19} />
          <strong>{data.students.length}</strong>
          <span>expedientes en seguimiento</span>
        </div>
        <div>
          <Activity size={19} />
          <strong>
            {data.alerts.filter((a) => a.status === "QUEUED").length}
          </strong>
          <span>alertas por revisar</span>
        </div>
        <div>
          <HeartHandshake size={19} />
          <strong>{activeInterventions.length}</strong>
          <span>casos en acompañamiento</span>
        </div>
        <div>
          <ShieldCheck size={19} />
          <strong>{data.tutors.length}</strong>
          <span>tutores registrados</span>
        </div>
      </div>
      <nav className="jury-stages" aria-label="Momentos de la presentación">
        {stages.map((item, index) => (
          <button
            key={item.title}
            className={
              stage === index ? "current" : stage > index ? "visited" : ""
            }
            onClick={() => setStage(index)}
            aria-current={stage === index ? "step" : undefined}
          >
            <span className="jury-stage-icon">
              {stage > index ? <Check size={19} /> : <item.icon size={19} />}
            </span>
            <span>
              <strong>{item.title}</strong>
              <small>{item.duration}</small>
            </span>
          </button>
        ))}
      </nav>
      <div className="jury-scene-heading" ref={sceneHeading}>
        <div>
          <span className="jury-eyebrow">
            {stages[stage].title.toLocaleUpperCase("es")}
          </span>
          <h2>{stages[stage].question}</h2>
        </div>
        <label className="jury-case-picker">
          Expediente seleccionado
          <select
            aria-label="Seleccionar expediente del recorrido"
            value={student.id}
            onChange={(event) => onSelect(Number(event.target.value))}
          >
            {candidates.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name} · {s.faculty}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="jury-case-strip">
        <Avatar name={student.name} />
        <div>
          <strong>{student.name}</strong>
          <span>
            {student.code} · {student.faculty} · Ciclo {student.cycle} · Caso de
            presentación
          </span>
        </div>
        <Badge level={student.level} />
        <button
          className="button button-white"
          onClick={() => onStudent(student)}
        >
          <Eye size={16} />
          Ver expediente
        </button>
      </div>

      {stage === 0 && (
        <div className="jury-scene jury-detect" key="detect">
          <article className="jury-panel jury-history">
            <div className="jury-panel-heading">
              <div>
                <h3>La historia detrás del corte</h3>
                <p>Puntuación registrada en cada semana</p>
              </div>
              <span className="jury-tag">Ventana temprana</span>
            </div>
            <Trajectory student={student} />
            <div className="jury-history-summary">
              <span>Último corte · semana {latest.week}</span>
              <strong>{percent(latest.probability, 2)}</strong>
              <p>
                La clasificación considera persistencia y la puerta de calidad
                de la facultad.
              </p>
            </div>
          </article>
          <article className="jury-panel">
            <div className="jury-panel-heading">
              <div>
                <h3>Una mirada al campus</h3>
                <p>Clasificación operativa por facultad</p>
              </div>
            </div>
            <div className="jury-campus-legend">
              <span>
                <i className="high" />
                Alto
              </span>
              <span>
                <i className="medium" />
                Medio
              </span>
              <span>
                <i className="low" />
                Bajo
              </span>
              <span>
                <i className="other" />
                Otros
              </span>
            </div>
            <div className="jury-faculties">
              {facultyRows.map((row) => (
                <button
                  key={row.faculty}
                  className={student.faculty === row.faculty ? "selected" : ""}
                  onClick={() => {
                    const next = candidates.find(
                      (s) => s.faculty === row.faculty,
                    );
                    if (next) onSelect(next.id);
                  }}
                  disabled={!candidates.some((s) => s.faculty === row.faculty)}
                  aria-label={`Ver caso de ${row.faculty}: ${row.high} altos, ${row.medium} medios, ${row.low} bajos y ${row.total - row.high - row.medium - row.low} en otros estados`}
                >
                  <strong>{row.faculty}</strong>
                  <span className="jury-faculty-track">
                    <i
                      className="high"
                      style={{ width: `${(row.high / row.total) * 100}%` }}
                    />
                    <i
                      className="medium"
                      style={{ width: `${(row.medium / row.total) * 100}%` }}
                    />
                    <i
                      className="low"
                      style={{ width: `${(row.low / row.total) * 100}%` }}
                    />
                  </span>
                  <span>{row.total}</span>
                </button>
              ))}
            </div>
            <p className="jury-caption">
              Selecciona una facultad para recorrer otro caso. Los conteos se
              calculan desde los registros disponibles para tu rol.
            </p>
          </article>
        </div>
      )}

      {stage === 1 && (
        <div className="jury-scene" key="explain">
          {explanationError ? (
            <div className="jury-panel jury-error" role="alert">
              <Info />
              <p>{explanationError}</p>
              <button
                className="button button-white"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                Volver a intentar
              </button>
            </div>
          ) : !explanation ? (
            <div className="jury-panel jury-pending" role="status">
              <LoaderCircle className="spin" />
              Consultando la explicación del caso…
            </div>
          ) : !explanation.available ? (
            <Empty
              title="Este corte requiere revisión"
              text={explanation.summary}
            />
          ) : (
            <div className="jury-explain-grid">
              <article className="jury-panel">
                <div className="jury-panel-heading">
                  <div>
                    <h3>Cinco señales. Una explicación visible.</h3>
                    <p>
                      Aportes frente a la referencia de comparación de 50/100
                    </p>
                  </div>
                </div>
                <div className="jury-contributions">
                  {explanation.factors.map((f) => {
                    const width =
                      (Math.abs(f.contribution) / maxContribution) * 46;
                    return (
                      <button
                        key={f.key}
                        className={factor?.key === f.key ? "selected" : ""}
                        onClick={() => setFactorKey(f.key)}
                        aria-pressed={factor?.key === f.key}
                      >
                        <span>
                          <strong>{f.label}</strong>
                          <small>Señal {f.value}/100</small>
                        </span>
                        <span className="jury-contribution-track">
                          <i
                            className={
                              f.contribution >= 0 ? "positive" : "negative"
                            }
                            style={{
                              left: `${f.contribution >= 0 ? 50 : 50 - width}%`,
                              width: `${width}%`,
                            }}
                          />
                        </span>
                        <b
                          className={
                            f.contribution >= 0
                              ? "jury-positive"
                              : "jury-negative"
                          }
                        >
                          {points(f.contribution)}
                        </b>
                      </button>
                    );
                  })}
                </div>
                <p className="jury-caption">
                  Cada aporte suma o resta puntos porcentuales. Selecciona una
                  señal para ver su evidencia.
                </p>
              </article>
              <aside className="jury-evidence">
                <span className="jury-eyebrow">EVIDENCIA DEL CORTE</span>
                <h3>{factor?.label}</h3>
                <strong>
                  {factor?.value}
                  <small>/100</small>
                </strong>
                <p>{factor?.evidence}</p>
                <div className="jury-equation">
                  <span>
                    Referencia{" "}
                    <b>{percent(explanation.referenceProbability, 2)}</b>
                  </span>
                  <span>Aportes de las señales</span>
                  <span>
                    Puntuación <b>{percent(explanation.probability ?? 0, 2)}</b>
                  </span>
                </div>
                <p className="jury-caption">
                  Descomposición exacta de una fórmula ponderada. No corresponde
                  a SHAP ni a un modelo entrenado.
                </p>
              </aside>
            </div>
          )}
        </div>
      )}

      {stage === 2 && (
        <div className="jury-scene" key="simulate">
          <div className="jury-simulation-grid">
            <article className="jury-panel">
              <div className="jury-panel-heading">
                <div>
                  <h3>Diseña una hipótesis</h3>
                  <p>Selecciona un punto de partida o ajusta las señales</p>
                </div>
                <FlaskConical size={23} />
              </div>
              <div className="jury-presets">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => choosePreset(p)}
                    disabled={busy || !scenarioAvailable}
                    aria-pressed={scenarioName === p.title}
                  >
                    <strong>{p.title}</strong>
                    <small>{p.detail}</small>
                  </button>
                ))}
              </div>
              <fieldset
                disabled={busy || !scenarioAvailable}
                className="jury-sliders"
              >
                <legend>Señales hipotéticas · escala 0 a 100</legend>
                {(Object.keys(dimensionLabels) as DimensionKey[]).map((key) => (
                  <label key={key} htmlFor={`${id}-${key}`}>
                    <span>
                      {dimensionLabels[key]}
                      <output htmlFor={`${id}-${key}`}>
                        {signals[key]}
                        <small>/100</small>
                      </output>
                    </span>
                    <input
                      id={`${id}-${key}`}
                      type="range"
                      min={0}
                      max={100}
                      value={signals[key]}
                      onChange={(e) => update(key, Number(e.target.value))}
                    />
                    <small>Registro original: {recorded[key]}/100</small>
                  </label>
                ))}
              </fieldset>
              <div className="jury-sim-actions">
                <button
                  className="button button-white"
                  disabled={busy}
                  onClick={() => {
                    revision.current++;
                    setSignals(recorded);
                    setResult(null);
                    setError("");
                    setScenarioName("Escenario personalizado");
                  }}
                >
                  <RotateCcw size={16} />
                  Restablecer
                </button>
                <button
                  className="button button-primary"
                  disabled={busy || !scenarioAvailable}
                  onClick={() => void simulate()}
                >
                  {busy ? (
                    <LoaderCircle size={17} className="spin" />
                  ) : (
                    <FlaskConical size={17} />
                  )}
                  {busy ? "Calculando en Java…" : "Calcular escenario"}
                </button>
              </div>
              {!scenarioAvailable && (
                <p className="jury-caption">
                  {explanationError ||
                    explanation?.summary ||
                    "Preparando el corte compatible con el motor…"}
                </p>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
            </article>
            <div className="jury-result-column">
              <article
                className={`jury-result ${result ? "has-result" : ""}`}
                aria-live="polite"
              >
                <span className="jury-eyebrow">
                  COMPARACIÓN DEL MISMO CORTE
                </span>
                <div className="jury-score-compare">
                  <div>
                    <span>Registro original</span>
                    <strong>{percent(latest.probability, 2)}</strong>
                    <Badge level={student.level} />
                  </div>
                  <span className="jury-compare-divider" />
                  <div>
                    <span>Escenario hipotético</span>
                    <strong>
                      {result
                        ? percent(result.hypotheticalProbability, 2)
                        : "—"}
                    </strong>
                    {result ? (
                      <Badge level={result.hypotheticalLevel} />
                    ) : (
                      <span className="jury-await">Espera el cálculo</span>
                    )}
                  </div>
                </div>
                {result ? (
                  <>
                    <div
                      className={`jury-difference ${result.difference > 0 ? "increase" : ""}`}
                    >
                      <Activity size={20} />
                      <strong>{points(result.difference)}</strong>
                      <span>variación en la fórmula</span>
                    </div>
                    <div className="jury-preserved">
                      <ShieldCheck size={19} />
                      <span>
                        El expediente y las alertas se conservan.
                        <br />
                        <strong>Este resultado es una hipótesis.</strong>
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="jury-result-empty">
                    <FlaskConical size={37} />
                    <h3>Haz visible una posibilidad.</h3>
                    <p>
                      El backend calculará el resultado cuando pulses «Calcular
                      escenario».
                    </p>
                  </div>
                )}
              </article>
              {comparisons.length > 0 && (
                <article className="jury-panel jury-comparisons">
                  <h3>Comparaciones de esta sesión</h3>
                  {comparisons.map((c, i) => (
                    <div key={i}>
                      <span>{c.name}</span>
                      <strong>
                        {percent(c.result.hypotheticalProbability, 2)}
                      </strong>
                      <small>{points(c.result.difference)}</small>
                    </div>
                  ))}
                  <p className="jury-caption">
                    Últimos tres cálculos de este caso. No se guardan como
                    cortes.
                  </p>
                </article>
              )}
              <p className="jury-caption jury-scope">
                Los ajustes representan señales hipotéticas. No demuestran el
                efecto de una beca, tutoría u otra intervención sobre el
                abandono.
              </p>
            </div>
          </div>
        </div>
      )}

      {stage === 3 && (
        <div className="jury-scene" key="act">
          <div className="jury-action-grid">
            <article className="jury-panel">
              <div className="jury-panel-heading">
                <div>
                  <h3>Del análisis a un responsable</h3>
                  <p>{facultyNames[student.faculty] ?? student.faculty}</p>
                </div>
                <HeartHandshake size={24} />
              </div>
              <div className="jury-care-flow">
                <div>
                  <span>
                    <Check size={16} />
                  </span>
                  <section>
                    <strong>Señales disponibles</strong>
                    <p>
                      {student.history.length} cortes registrados · último en
                      semana {latest.week}
                    </p>
                  </section>
                </div>
                <div>
                  <span>
                    <Eye size={16} />
                  </span>
                  <section>
                    <strong>Revisión profesional</strong>
                    <p>
                      {explanation?.protocolSummary ??
                        "Consulta el expediente y verifica el contexto antes de intervenir."}
                    </p>
                  </section>
                </div>
                <div>
                  <span>
                    <HeartHandshake size={16} />
                  </span>
                  <section>
                    <strong>
                      {intervention
                        ? "Acompañamiento registrado"
                        : "Asignación con capacidad disponible"}
                    </strong>
                    <p>
                      {intervention
                        ? `${data.tutors.find((t) => t.id === intervention.tutorId)?.name ?? "Tutor asignado"} · ${statusNames[intervention.status]}`
                        : `${availableTutors.length} tutores disponibles para tu rol en esta facultad.`}
                    </p>
                  </section>
                </div>
              </div>
              <div className="jury-action-buttons">
                <button
                  className="button button-white"
                  onClick={() => onAssistant(student)}
                >
                  <Sparkles size={17} />
                  Preparar plan con el copiloto
                </button>
                {intervention ? (
                  <button
                    className="button button-primary"
                    onClick={() => onIntervention(intervention)}
                  >
                    <ClipboardCheck size={17} />
                    Ver seguimiento del caso
                  </button>
                ) : alert?.status === "QUEUED" ? (
                  <button
                    className="button button-primary"
                    disabled={!availableTutors.length}
                    onClick={() => onAssign(alert)}
                  >
                    <ClipboardCheck size={17} />
                    Revisar y asignar este caso
                  </button>
                ) : (
                  <p className="jury-caption">
                    Este caso no tiene una alerta pendiente de asignación.
                    Puedes consultar su expediente.
                  </p>
                )}
                <button
                  className="button button-white"
                  onClick={() => onStudent(student)}
                >
                  Abrir expediente
                </button>
              </div>
            </article>
            <article className="jury-panel">
              <div className="jury-panel-heading">
                <div>
                  <h3>La capacidad también importa</h3>
                  <p>Carga actual del equipo de {student.faculty}</p>
                </div>
              </div>
              <div className="jury-tutors">
                {tutors.map((t) => (
                  <div key={t.id}>
                    <Avatar name={t.name} />
                    <section>
                      <strong>{t.name}</strong>
                      <span>
                        {t.activeCases} de {t.capacity} casos activos
                      </span>
                      <div className="jury-load-track">
                        <i
                          style={{
                            width: `${Math.min(100, (t.activeCases / t.capacity) * 100)}%`,
                          }}
                        />
                      </div>
                    </section>
                    <span
                      className={
                        t.activeCases < t.capacity
                          ? "jury-capacity-free"
                          : "jury-capacity-full"
                      }
                    >
                      {Math.max(0, t.capacity - t.activeCases)} libres
                    </span>
                  </div>
                ))}
              </div>
              <div className="jury-care-note">
                <ShieldCheck size={21} />
                <p>
                  El servidor comprueba la facultad, la capacidad del tutor y la
                  revisión humana antes de asignar un caso.
                </p>
              </div>
              <button
                className="button button-white jury-print-button"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                Imprimir resumen del caso
              </button>
            </article>
          </div>
          <div className="jury-closing">
            <CheckCircle2 size={27} />
            <div>
              <h3>
                Una decisión comprensible. Un seguimiento con responsable.
              </h3>
              <p>
                El recorrido conecta detección, explicación, escenarios y
                atención, con el expediente original como referencia.
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="jury-navigation">
        <button
          className="button button-white"
          disabled={stage === 0}
          onClick={() => setStage((s) => s - 1)}
        >
          Momento anterior
        </button>
        <span>
          {stage + 1} de {stages.length} · recorrido de 4 minutos
        </span>
        <button
          className="button button-primary"
          onClick={() => setStage((s) => (s + 1) % 4)}
        >
          {stage === 3 ? "Volver al inicio" : "Continuar recorrido"}
        </button>
      </div>
      <details className="jury-presenter">
        <summary>
          <Clock3 size={16} />
          Guion del expositor · {stages[stage].duration}
        </summary>
        <p>{stages[stage].cue}</p>
        <span>
          Recorrido recomendado: 45 s + 60 s + 90 s + 45 s. Puedes avanzar con
          los controles del recorrido.
        </span>
      </details>
      <p className="jury-disclosure">
        <Info size={15} />
        Entorno de presentación · Fórmula ponderada · Escenarios hipotéticos
        sujetos a revisión humana
      </p>
      <section className="jury-print-summary">
        <h1>Continúa · Resumen del caso</h1>
        <p>
          {student.name} · {student.code} · {student.faculty}
        </p>
        <p>
          Clasificación actual: {levelNames[student.level]}. Puntuación
          registrada: {percent(latest.probability, 2)}. Semana {latest.week}.
        </p>
        {comparisons.map((c, i) => (
          <p key={i}>
            {c.name}: {percent(c.result.hypotheticalProbability, 2)} (
            {points(c.result.difference)}).
          </p>
        ))}
        <p>
          Registros sintéticos del entorno de presentación. Los escenarios no
          modifican el expediente ni demuestran el efecto de una intervención.
          Requiere revisión humana.
        </p>
      </section>
    </section>
  );
}

function Trajectory({ student }: { student: Student }) {
  const id = useId();
  const history = [...student.history].sort((a, b) => a.week - b.week);
  const maximum = Math.max(0.4, ...history.map((c) => c.probability * 1.2));
  const coordinates = history.map((cut, index) => ({
    x: 55 + index * (450 / Math.max(1, history.length - 1)),
    y: 185 - (cut.probability / maximum) * 145,
    cut,
  }));
  const line = coordinates
    .map((c, i) => `${i ? "L" : "M"}${c.x},${c.y}`)
    .join(" ");
  return (
    <svg
      className="jury-trajectory"
      viewBox="0 0 560 235"
      role="img"
      aria-label={`Evolución registrada de ${student.name}: ${history.map((c) => `semana ${c.week}, ${percent(c.probability, 2)}`).join("; ")}`}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef6a24" stopOpacity=".25" />
          <stop offset="100%" stopColor="#ef6a24" stopOpacity=".01" />
        </linearGradient>
      </defs>
      {[
        { v: 0.164, label: "Umbral medio" },
        { v: 0.273, label: "Umbral alto" },
      ].map((t) => (
        <g key={t.v}>
          <line
            x1="30"
            x2="530"
            y1={185 - (t.v / maximum) * 145}
            y2={185 - (t.v / maximum) * 145}
            stroke="#d4c9c1"
            strokeDasharray="5 5"
          />
          <text x="32" y={178 - (t.v / maximum) * 145}>
            {t.label}
          </text>
        </g>
      ))}
      <path
        d={`${line} L${coordinates.at(-1)!.x},190 L${coordinates[0].x},190 Z`}
        fill={`url(#${id})`}
      />
      <path
        className="jury-trend-line"
        d={line}
        stroke="#c2410c"
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coordinates.map((c) => (
        <g key={c.cut.week}>
          <circle
            cx={c.x}
            cy={c.y}
            r="7"
            fill="#c2410c"
            stroke="white"
            strokeWidth="3"
          />
          <text
            className="jury-point-label"
            x={c.x}
            y={c.y - 18}
            textAnchor="middle"
          >
            {percent(c.cut.probability, 1)}
          </text>
          <text className="jury-week-label" x={c.x} y="220" textAnchor="middle">
            Semana {c.cut.week}
          </text>
        </g>
      ))}
    </svg>
  );
}
