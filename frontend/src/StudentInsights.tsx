import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  FlaskConical,
  GitCompareArrows,
  History,
  Info,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "./api";
import {
  Badge,
  Empty,
  dimensionLabels,
  percent,
  date,
  engineVersion,
} from "./components";
import type {
  DimensionKey,
  Explanation,
  ExplanationFactor,
  FactorChange,
  Scenario,
  Student,
} from "./types";

type Tab = "explain" | "scenario" | "changes" | "review";
type Signals = Record<DimensionKey, number>;
const tabs = [
  { id: "explain", name: "Entender la señal", icon: Sparkles },
  { id: "scenario", name: "Explorar escenarios", icon: FlaskConical },
  { id: "changes", name: "Qué cambió", icon: GitCompareArrows },
  { id: "review", name: "Verificación humana", icon: ClipboardCheck },
] as const;

export function points(value: number, digits = 2) {
  const number = Math.abs(value * 100) < 0.00001 ? 0 : value * 100;
  return `${number > 0 ? "+" : ""}${number.toLocaleString("es-PE", { maximumFractionDigits: digits })} p.p.`;
}

export default function StudentInsights({
  student,
  onReviewSaved,
}: {
  student: Student;
  onReviewSaved: () => Promise<void>;
}) {
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [tab, setTab] = useState<Tab>("explain");
  const [error, setError] = useState("");
  const [selectedDimension, setSelectedDimension] =
    useState<DimensionKey>("academic");
  const id = useId();
  const request = useRef(0);
  const reload = useCallback(async () => {
    const current = ++request.current;
    try {
      const result = await api<Explanation>(
        `/students/${student.id}/explanation`,
      );
      if (request.current === current) {
        setExplanation(result);
        setError("");
      }
    } catch (e) {
      if (request.current === current)
        setError(
          e instanceof Error ? e.message : "No se pudo obtener la explicación.",
        );
    }
  }, [student.id]);
  useEffect(() => {
    void reload();
    return () => {
      request.current++;
    };
  }, [reload]);

  const selectTab = (value: Tab) => setTab(value);
  const reviewFactor = (factor: ExplanationFactor) => {
    setSelectedDimension(factor.key);
    setTab("review");
  };
  return (
    <section
      className="insights"
      aria-label="Explicabilidad y escenarios del estudiante"
    >
      <header className="insights-heading">
        <div>
          <span className="insights-kicker">
            <Sparkles size={14} />
            XAI · COMPRENDER PARA ACOMPAÑAR
          </span>
          <h3>Detrás de la alerta, hay un contexto.</h3>
          <p>Explora los datos, prueba una hipótesis y deja tu verificación.</p>
        </div>
        <span className="insights-demo">Explicación del IDRA</span>
      </header>
      <div
        className="insight-tabs"
        role="tablist"
        aria-label="Herramientas de explicabilidad"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`${id}-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`${id}-panel`}
            tabIndex={tab === t.id ? 0 : -1}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              const index = tabs.findIndex((item) => item.id === tab);
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? tabs.length - 1
                    : (index +
                        (e.key === "ArrowRight" ? 1 : -1) +
                        tabs.length) %
                      tabs.length;
              selectTab(tabs[next].id);
              document.getElementById(`${id}-${tabs[next].id}`)?.focus();
            }}
            onClick={() => selectTab(t.id)}
          >
            <t.icon size={16} />
            <span>{t.name}</span>
            {t.id === "review" && !!explanation?.pendingReviews && (
              <small>{explanation.pendingReviews}</small>
            )}
          </button>
        ))}
      </div>
      <div
        className="insight-panel"
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${tab}`}
      >
        {error ? (
          <div className="insight-error" role="alert">
            <Info size={20} />
            <p>{error}</p>
            <button
              className="button button-white"
              onClick={() => void reload()}
            >
              Volver a intentar
            </button>
          </div>
        ) : !explanation ? (
          <div className="insight-loading" role="status">
            <LoaderCircle className="spin" size={20} />
            Consultando las señales registradas…
          </div>
        ) : (
          <>
            {tab === "explain" && (
              <ExplanationPanel
                explanation={explanation}
                onReview={reviewFactor}
              />
            )}
            {tab === "scenario" &&
              (explanation.available &&
              !student.optedOut &&
              !student.materialized ? (
                <ScenarioPanel
                  key={`${student.id}-${explanation.week}`}
                  student={student}
                  explanation={explanation}
                />
              ) : (
                <Empty
                  title="Sin escenario disponible"
                  text={explanation.summary}
                />
              ))}
            {tab === "changes" && <ChangesPanel explanation={explanation} />}
            {tab === "review" && (
              <ReviewPanel
                student={student}
                explanation={explanation}
                selectedDimension={selectedDimension}
                onDimension={setSelectedDimension}
                onSaved={async () => {
                  await reload();
                  await onReviewSaved();
                }}
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}

function ExplanationPanel({
  explanation,
  onReview,
}: {
  explanation: Explanation;
  onReview: (factor: ExplanationFactor) => void;
}) {
  const [sourceKey, setSourceKey] = useState<string | null>(null);
  if (!explanation.available)
    return (
      <Empty
        title="Todavía no podemos explicar este corte"
        text={explanation.summary}
      />
    );
  const strongest = explanation.factors.find((f) => f.contribution > 0);
  const favorable = [...explanation.factors]
    .filter((f) => f.contribution < 0)
    .sort((a, b) => a.contribution - b.contribution)[0];
  return (
    <>
      <div className="reading-card">
        <span className="reading-icon">
          <CircleHelp size={23} />
        </span>
        <div>
          <h4>Lo que observa el motor en la semana {explanation.week}</h4>
          <p>
            {strongest ? (
              <>
                La dimensión <strong>{strongest.label.toLowerCase()}</strong>{" "}
                aporta el mayor incremento frente a la referencia de
                comparación.
              </>
            ) : (
              "Ninguna dimensión incrementa la puntuación frente a la referencia de comparación."
            )}
            {favorable && (
              <>
                {" "}
                La señal de <strong>
                  {favorable.label.toLowerCase()}
                </strong>{" "}
                aporta la mayor reducción frente a esa referencia.
              </>
            )}
          </p>
          <p className="protocol-summary">
            <ShieldCheck size={15} />
            {explanation.protocolSummary}
          </p>
        </div>
      </div>
      <div className="explanation-math">
        <div>
          <span>Referencia de comparación</span>
          <strong>{percent(explanation.referenceProbability, 1)}</strong>
          <small>{explanation.referenceValue}/100 en cada dimensión</small>
        </div>
        <span className="math-sign">+</span>
        <div>
          <span>Aportes de las señales</span>
          <strong>
            {points(
              explanation.factors.reduce((sum, f) => sum + f.contribution, 0),
            )}
          </strong>
          <small>Respecto a la referencia</small>
        </div>
        <span className="math-sign">=</span>
        <div className="math-result">
          <span>IDRA registrado</span>
          <strong>{percent(explanation.probability || 0, 2)}</strong>
          <small>Valores redondeados para lectura</small>
        </div>
      </div>
      <div className="reference-note">
        <Info size={15} />
        <span>
          Esta referencia es un punto fijo para explicar la fórmula; no es el
          promedio de la universidad. Los aportes no son SHAP ni efectos
          causales.
        </span>
      </div>
      <div className="evidence-list">
        {explanation.factors.map((f) => {
          const direction =
            f.contribution > 0
              ? "increase"
              : f.contribution < 0
                ? "decrease"
                : "neutral";
          return (
            <article className="evidence-factor" key={f.key}>
              <div className="evidence-top">
                <div>
                  <span className={`contribution-symbol ${direction}`}>
                    {f.contribution > 0 ? "+" : f.contribution < 0 ? "−" : "="}
                  </span>
                  <h4>{f.label}</h4>
                  <span className="signal-number">{f.value}/100</span>
                </div>
                <strong className={`contribution-value ${direction}`}>
                  {points(f.contribution)}
                </strong>
              </div>
              <div className="contribution-bar" aria-hidden="true">
                <span
                  style={{
                    width: `${Math.min(100, (Math.abs(f.contribution) / 0.1265) * 100)}%`,
                  }}
                  className={direction}
                />
              </div>
              <div className="evidence-actions">
                <span
                  className={`review-label ${f.review?.status.toLowerCase() || "unreviewed"}`}
                >
                  {f.review?.status === "CONFIRMED" ? (
                    <>
                      <Check size={13} />
                      Verificada por {f.review.actor}
                    </>
                  ) : f.review?.status === "QUESTIONED" ? (
                    <>
                      <Info size={13} />
                      Corrección solicitada
                    </>
                  ) : (
                    "Pendiente de verificación"
                  )}
                </span>
                <div>
                  <button
                    type="button"
                    className="text-button"
                    aria-expanded={sourceKey === f.key}
                    onClick={() =>
                      setSourceKey(sourceKey === f.key ? null : f.key)
                    }
                  >
                    Ver evidencia
                    <ChevronDown size={14} />
                  </button>
                  {explanation.canReview && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => onReview(f)}
                    >
                      Verificar señal
                    </button>
                  )}
                </div>
              </div>
              {sourceKey === f.key && (
                <div className="source-detail">
                  <span>
                    Fuente: {f.source} · Semana {explanation.week}
                  </span>
                  <p>{f.evidence}</p>
                  {f.review && (
                    <p>
                      <strong>Contexto registrado:</strong> {f.review.note}
                    </p>
                  )}
                  <small>
                    Versión: {engineVersion(explanation.modelVersion)}. Un valor
                    mayor representa una señal normalizada mayor, no un conteo
                    de eventos.
                  </small>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

function ScenarioPanel({
  student,
  explanation,
}: {
  student: Student;
  explanation: Explanation;
}) {
  const latest = student.history.at(-1)!;
  const recorded: Signals = {
    academic: latest.academic,
    disengagement: latest.disengagement,
    economic: latest.economic,
    institutional: latest.institutional,
    trajectory: latest.trajectory,
  };
  const [values, setValues] = useState<Signals>(recorded);
  const [result, setResult] = useState<Scenario | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const revision = useRef(0);
  const modified = (Object.keys(recorded) as DimensionKey[]).filter(
    (k) => values[k] !== recorded[k],
  ).length;
  const update = (key: DimensionKey, value: number) => {
    revision.current++;
    setValues((v) => ({ ...v, [key]: value }));
    setDirty(true);
    setError("");
  };
  async function simulate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const current = revision.current;
    try {
      const outcome = await api<Scenario>(`/students/${student.id}/scenarios`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      if (revision.current === current) {
        setResult(outcome);
        setDirty(false);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo evaluar el escenario.",
      );
    } finally {
      setBusy(false);
    }
  }
  const reset = () => {
    revision.current++;
    setValues(recorded);
    setResult(null);
    setDirty(false);
    setError("");
  };
  return (
    <>
      <div className="scenario-intro">
        <div className="scenario-icon">
          <FlaskConical size={23} />
        </div>
        <div>
          <h4>Un espacio para explorar, sin cambiar el expediente.</h4>
          <p>
            Modifica las señales del mismo corte y compara cómo responde la
            fórmula. Una señal hipotética no representa una intervención
            comprobada.
          </p>
        </div>
      </div>
      <form onSubmit={simulate} className="scenario-form">
        <fieldset disabled={busy}>
          <legend>Señales hipotéticas · Semana {explanation.week}</legend>
          {(Object.entries(dimensionLabels) as [DimensionKey, string][]).map(
            ([key, label]) => (
              <label key={key} className="scenario-slider">
                <div>
                  <span>{label}</span>
                  <output htmlFor={`scenario-${student.id}-${key}`}>
                    <strong>{values[key]}</strong>
                    <span>/100</span>
                  </output>
                </div>
                <input
                  id={`scenario-${student.id}-${key}`}
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={values[key]}
                  onChange={(e) => update(key, Number(e.target.value))}
                  aria-label={`Señal hipotética: ${label}`}
                />
                <small>
                  Registrado: {recorded[key]}/100{" "}
                  <span>
                    {values[key] !== recorded[key]
                      ? `Cambio: ${values[key] - recorded[key] > 0 ? "+" : ""}${values[key] - recorded[key]}`
                      : "Sin cambios"}
                  </span>
                </small>
              </label>
            ),
          )}
        </fieldset>
        <div className="scenario-form-actions">
          <button
            type="button"
            className="button button-white"
            onClick={reset}
            disabled={busy}
          >
            <RotateCcw size={15} />
            Restablecer
          </button>
          <span>
            {modified}{" "}
            {modified === 1 ? "señal modificada" : "señales modificadas"}
          </span>
          <button
            className="button button-primary"
            disabled={busy}
            type="submit"
          >
            {busy ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <FlaskConical size={16} />
            )}
            {busy ? "Evaluando…" : "Comparar escenario"}
          </button>
        </div>
      </form>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="scenario-result" aria-live="polite">
        {dirty && (
          <p className="scenario-dirty">
            Hay cambios sin evaluar. Compara el escenario para actualizar el
            resultado.
          </p>
        )}
        {result && !dirty ? (
          <>
            <div className="scenario-result-heading">
              <span>
                <Check size={15} />
                Escenario evaluado por el backend Java
              </span>
              <small>{engineVersion(result.modelVersion)}</small>
            </div>
            <div className="scenario-metrics">
              <div>
                <span>Corte registrado</span>
                <strong>{percent(result.recordedProbability, 2)}</strong>
                <Badge level={result.recordedLevel} />
              </div>
              <div>
                <span>Escenario hipotético</span>
                <strong>{percent(result.hypotheticalProbability, 2)}</strong>
                <Badge level={result.hypotheticalLevel} />
              </div>
              <div>
                <span>Diferencia en la fórmula</span>
                <strong
                  className={result.difference <= 0 ? "decrease" : "increase"}
                >
                  {points(result.difference)}
                </strong>
                <small>Puntos porcentuales</small>
              </div>
            </div>
            <ChangeBars
              factors={result.factors.filter(
                (f) => f.previousValue !== f.currentValue,
              )}
            />
            <div className="scope-note">
              <Info size={16} />
              <p>{result.scope}</p>
            </div>
          </>
        ) : (
          !dirty && (
            <div className="scenario-placeholder">
              <FlaskConical size={24} />
              <p>Elige una hipótesis y pulsa «Comparar escenario».</p>
              <span>
                La evaluación no guarda un nuevo corte ni activa o cierra
                alertas.
              </span>
            </div>
          )
        )}
      </div>
    </>
  );
}

function ChangeBars({ factors }: { factors: FactorChange[] }) {
  if (!factors.length)
    return (
      <p className="no-factor-changes">
        Las señales son idénticas al corte registrado.
      </p>
    );
  return (
    <div className="change-factors">
      {factors.map((f) => (
        <div key={f.key}>
          <span>
            {f.label}
            <small>
              {f.previousValue} → {f.currentValue} /100
            </small>
          </span>
          <strong
            className={f.contributionChange > 0 ? "increase" : "decrease"}
          >
            {points(f.contributionChange)}
          </strong>
        </div>
      ))}
    </div>
  );
}

function ChangesPanel({ explanation }: { explanation: Explanation }) {
  if (!explanation.changes.length)
    return (
      <Empty
        title="La historia necesita un segundo corte"
        text="Al registrar otra semana, aquí verás qué señales explican el cambio entre cortes."
      />
    );
  return (
    <>
      <div className="change-intro">
        <History size={21} />
        <p>
          Comparamos las señales con la misma fórmula y referencia. Las
          diferencias describen la estimación, no el efecto causal del
          acompañamiento.
        </p>
      </div>
      <div className="cut-timeline">
        {[...explanation.changes].reverse().map((c) => (
          <article key={`${c.previousWeek}-${c.week}`} className="cut-change">
            <header>
              <span>
                Semana {c.previousWeek} <span className="muted">a</span> Semana{" "}
                {c.week}
              </span>
              <strong
                className={
                  c.difference !== null && c.difference > 0
                    ? "increase"
                    : "decrease"
                }
              >
                {c.difference === null ? "No comparable" : points(c.difference)}
              </strong>
            </header>
            <div className="cut-probabilities">
              <span>{percent(c.previousProbability, 2)}</span>
              <span className="comparison-line" />
              <strong>{percent(c.probability, 2)}</strong>
            </div>
            <p>{c.summary}</p>
            {c.comparable && (
              <ChangeBars
                factors={c.factors.filter(
                  (f) => f.currentValue !== f.previousValue,
                )}
              />
            )}
          </article>
        ))}
      </div>
      <p className="insight-footnote">
        Versión actual: {engineVersion(explanation.modelVersion)}. Los cortes
        incompatibles se identifican sin inventar una explicación.
      </p>
    </>
  );
}

function ReviewPanel({
  student,
  explanation,
  selectedDimension,
  onDimension,
  onSaved,
}: {
  student: Student;
  explanation: Explanation;
  selectedDimension: DimensionKey;
  onDimension: (key: DimensionKey) => void;
  onSaved: () => Promise<void>;
}) {
  const [status, setStatus] = useState("CONFIRMED");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [week, setWeek] = useState(
    explanation.week || student.history.at(-1)?.week || 4,
  );
  const reviews = explanation.reviews.filter((r) => r.week === week);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api(`/students/${student.id}/signal-reviews`, {
        method: "POST",
        body: JSON.stringify({
          week,
          dimension: selectedDimension,
          status,
          note: note.trim(),
        }),
      });
      setNote("");
      await onSaved();
      setSuccess(
        status === "QUESTIONED"
          ? "Solicitud registrada. Se requiere verificar el dato de origen; el valor del corte permanece intacto."
          : "Verificación guardada en el historial del estudiante.",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo guardar la verificación.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="review-intro">
        <ShieldCheck size={22} />
        <div>
          <h4>Tu revisión completa el contexto.</h4>
          <p>
            Confirma una señal o solicita corregirla. Las observaciones se
            conservan con autor, semana y fecha; no cambian silenciosamente los
            datos ni recalculan el riesgo.
          </p>
        </div>
      </div>
      {explanation.canReview && (
        <form className="review-form" onSubmit={save}>
          <fieldset disabled={busy}>
            <legend>Registro de verificación</legend>
            <div className="review-form-grid">
              <label>
                Semana del corte
                <select
                  aria-label="Semana de verificación"
                  value={week}
                  onChange={(e) => {
                    setWeek(Number(e.target.value));
                    setSuccess("");
                  }}
                >
                  {student.history.map((h) => (
                    <option key={h.week} value={h.week}>
                      Semana {h.week}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Señal revisada
                <select
                  aria-label="Señal revisada"
                  value={selectedDimension}
                  onChange={(e) => {
                    onDimension(e.target.value as DimensionKey);
                    setSuccess("");
                  }}
                >
                  {Object.entries(dimensionLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Resultado de la revisión
              <select
                aria-label="Resultado de la revisión"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setSuccess("");
                }}
              >
                <option value="CONFIRMED">Señal verificada</option>
                <option value="QUESTIONED">
                  Solicitar corrección del dato
                </option>
              </select>
            </label>
            <label>
              Contexto y evidencia de la revisión
              <textarea
                required
                minLength={5}
                maxLength={1000}
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe qué verificaste o qué debe revisar coordinación. Evita datos clínicos o sensibles."
              />
            </label>
            <p className="insight-footnote">
              Una solicitud pendiente sobre el último corte marca la alerta para
              revisión humana. Coordinación debe verificar el origen y registrar
              los datos corregidos mediante un nuevo corte.
            </p>
            <div className="review-submit">
              <button
                type="submit"
                className="button button-primary"
                disabled={busy || note.trim().length < 5}
              >
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <ClipboardCheck size={16} />
                )}
                {busy ? "Guardando…" : "Guardar verificación"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="review-success" role="status">
          <Check size={17} />
          {success}
        </div>
      )}
      <div className="review-history">
        <h4>
          <Activity size={16} />
          Historial de verificación · Semana {week}
        </h4>
        {reviews.length ? (
          reviews.map((r) => (
            <article key={r.id}>
              <div>
                <span className={`review-event-icon ${r.status.toLowerCase()}`}>
                  {r.status === "CONFIRMED" ? (
                    <Check size={16} />
                  ) : (
                    <Info size={16} />
                  )}
                </span>
                <section>
                  <strong>
                    {dimensionLabels[r.dimension]} ·{" "}
                    {r.status === "CONFIRMED"
                      ? "Verificada"
                      : "Corrección solicitada"}
                  </strong>
                  <p>{r.note}</p>
                  <small>
                    {r.actor} · {date(r.createdAt)} ·{" "}
                    {new Date(r.createdAt).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "America/Lima",
                    })}
                  </small>
                </section>
              </div>
            </article>
          ))
        ) : (
          <p className="muted">
            Todavía no hay verificaciones para este corte.
          </p>
        )}
      </div>
    </>
  );
}
