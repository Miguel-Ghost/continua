import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  FileText,
  HeartHandshake,
  Info,
  ListChecks,
  LoaderCircle,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "./api";
import { Avatar, Badge, Empty, percent } from "./components";
import { demoCandidates } from "./demoJourney";
import type {
  AssistantResponse,
  AssistantTask,
  AssignmentDraft,
  Student,
  Workspace,
} from "./types";
import "./copilot.css";

const actions: {
  id: AssistantTask;
  title: string;
  text: string;
  icon: typeof FileText;
}[] = [
  {
    id: "brief",
    title: "Resumir el caso",
    text: "Lo esencial del último corte",
    icon: FileText,
  },
  {
    id: "plan",
    title: "Plan de siete días",
    text: "Una propuesta para revisar",
    icon: HeartHandshake,
  },
  {
    id: "contact",
    title: "Preparar contacto",
    text: "Un borrador respetuoso",
    icon: MessageSquareText,
  },
  {
    id: "quality",
    title: "Revisar las señales",
    text: "Qué conviene verificar",
    icon: ShieldCheck,
  },
  {
    id: "changes",
    title: "Comparar cortes",
    text: "Qué cambió en el historial",
    icon: ListChecks,
  },
];
const intentNames: Record<string, string> = {
  BRIEF: "Resumen",
  PLAN: "Plan de acompañamiento",
  CONTACT: "Contacto",
  QUALITY: "Verificación",
  CHANGES: "Evolución",
  GENERAL: "Orientación de la consulta",
};

export default function Copilot({
  data,
  initialStudentId,
  onStudent,
  onUsePlan,
}: {
  data: Workspace;
  initialStudentId: number | null;
  onStudent: (student: Student) => void;
  onUsePlan: (student: Student, draft: AssignmentDraft) => void;
}) {
  const candidates = demoCandidates(data);
  const [selectedId, setSelectedId] = useState(
    () => initialStudentId ?? candidates[0]?.id ?? null,
  );
  const student = candidates.find((s) => s.id === selectedId) ?? candidates[0];
  if (!student)
    return (
      <Empty
        title="Selecciona un expediente con cortes registrados"
        text="El copiloto necesita un expediente participante para fundamentar sus respuestas."
      />
    );
  return (
    <CaseCopilot
      key={`${student.id}-${student.history.at(-1)?.week}`}
      data={data}
      student={student}
      candidates={candidates}
      onSelect={setSelectedId}
      onStudent={onStudent}
      onUsePlan={onUsePlan}
    />
  );
}

function CaseCopilot({
  data,
  student,
  candidates,
  onSelect,
  onStudent,
  onUsePlan,
}: {
  data: Workspace;
  student: Student;
  candidates: Student[];
  onSelect: (id: number) => void;
  onStudent: (student: Student) => void;
  onUsePlan: (student: Student, draft: AssignmentDraft) => void;
}) {
  const [response, setResponse] = useState<AssistantResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState<AssistantTask | "question">("brief");
  const [question, setQuestion] = useState("");
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const alive = useRef(true);
  const responseRef = useRef<HTMLElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);
  const latest = student.history.at(-1)!;
  const alert = data.alerts.find(
    (a) => a.studentId === student.id && a.status === "QUEUED",
  );
  const canAssign =
    !!alert &&
    data.tutors.some(
      (t) =>
        t.faculty === student.faculty &&
        t.activeCases < t.capacity &&
        (data.user.role !== "TUTOR" || t.id === data.user.tutorId),
    );
  async function prepare(nextTask: AssistantTask | "question", text = "") {
    if (busy) return;
    setBusy(true);
    setResponse(null);
    setDraft("");
    setError("");
    setTask(nextTask);
    setCopied(false);
    setSubmittedQuestion(text);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    try {
      const value = await api<AssistantResponse>(
        `/students/${student.id}/assistant`,
        {
          method: "POST",
          body: JSON.stringify({ task: nextTask, question: text }),
        },
      );
      if (alive.current) {
        setResponse(value);
        setDraft(value.contactDraft);
        const matchedTask = actions.find(
          (action) => action.id === value.intent.toLowerCase(),
        );
        if (nextTask === "question" && matchedTask) setTask(matchedTask.id);
        requestAnimationFrame(() =>
          responseRef.current?.scrollIntoView({
            block: "start",
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "instant"
              : "smooth",
          }),
        );
      }
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error ? e.message : "No se pudo preparar la respuesta.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setError(
        "Selecciona el borrador y cópialo manualmente. El navegador no permitió usar el portapapeles.",
      );
    }
  }
  function speak() {
    if (!response || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(
      `${response.title}. ${response.summary}`,
    );
    const localVoice = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.localService && voice.lang.startsWith("es"));
    if (!localVoice) {
      setError(
        "Este navegador no dispone de una voz local en español. Puedes leer el resumen en pantalla.",
      );
      return;
    }
    utterance.voice = localVoice;
    utterance.lang = "es-PE";
    utterance.rate = 0.96;
    utterance.onend = () => {
      if (alive.current) setSpeaking(false);
    };
    utterance.onerror = () => {
      if (alive.current) setSpeaking(false);
    };
    window.speechSynthesis.cancel();
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }
  return (
    <section className="copilot-page" aria-label="Copiloto de acompañamiento">
      <header className="copilot-header">
        <div>
          <span className="copilot-kicker">
            <Sparkles size={16} />
            COPILOTO DE ACOMPAÑAMIENTO
          </span>
          <h1>
            El contexto, convertido
            <br />
            en un siguiente paso.
          </h1>
          <p>
            Consulta el expediente, prepara una propuesta y conserva la decisión
            profesional.
          </p>
        </div>
        <span className="copilot-mode">
          <ShieldCheck size={16} />
          Procesamiento local<span>Sin API externa</span>
        </span>
      </header>
      <div className="copilot-case">
        <Avatar name={student.name} />
        <div>
          <strong>{student.name}</strong>
          <span>
            {student.code} · {student.faculty} · Semana {latest.week}
          </span>
        </div>
        <Badge level={student.level} />
        <label>
          Expediente
          <select
            aria-label="Seleccionar expediente del copiloto"
            value={student.id}
            onChange={(e) => onSelect(Number(e.target.value))}
            disabled={busy}
          >
            {candidates.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.faculty}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="copilot-grid">
        <aside className="copilot-tools">
          <section className="copilot-panel">
            <h2>¿Qué quieres preparar?</h2>
            <p>Respuestas vinculadas al corte seleccionado.</p>
            <div className="copilot-actions">
              {actions.map((action) => (
                <button
                  key={action.id}
                  disabled={busy}
                  className={task === action.id && response ? "selected" : ""}
                  aria-pressed={task === action.id && !!response}
                  onClick={() => void prepare(action.id)}
                >
                  <action.icon size={20} />
                  <span>
                    <strong>{action.title}</strong>
                    <small>{action.text}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section className="copilot-panel copilot-case-facts">
            <span>REGISTRO DE REFERENCIA</span>
            <strong>{percent(latest.probability, 2)}</strong>
            <p>IDRA del corte · semana {latest.week}</p>
            <div>
              <span>{student.history.length} cortes registrados</span>
              <span>
                {student.qualityPassed
                  ? "Revisión del protocolo disponible"
                  : "Puerta de calidad: revisar"}
              </span>
            </div>
            <button
              className="button button-white"
              onClick={() => onStudent(student)}
            >
              <BookOpen size={16} />
              Abrir expediente
            </button>
          </section>
        </aside>
        <div className="copilot-main">
          <form
            className="copilot-query"
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) void prepare("question", question.trim());
            }}
          >
            <label htmlFor="copilot-question">
              O pregúntalo con tus palabras
            </label>
            <div>
              <textarea
                id="copilot-question"
                maxLength={500}
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="¿Qué debo verificar antes de contactar a este estudiante?"
                disabled={busy}
              />
              <button
                className="button button-primary"
                disabled={busy || !question.trim()}
                type="submit"
                aria-label="Consultar al copiloto"
              >
                {busy ? (
                  <LoaderCircle className="spin" size={19} />
                ) : (
                  <Send size={19} />
                )}
              </button>
            </div>
            <div className="copilot-query-hints">
              {[
                "Resume este expediente",
                "Propón un plan de siete días",
                "¿Qué cambió entre semanas?",
              ].map((text) => (
                <button
                  type="button"
                  key={text}
                  disabled={busy}
                  onClick={() => {
                    setQuestion(text);
                    void prepare("question", text);
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
          </form>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <section
            ref={responseRef}
            className="copilot-response"
            aria-live="polite"
            aria-busy={busy}
          >
            {busy ? (
              <div className="copilot-empty" role="status">
                <LoaderCircle size={32} className="spin" />
                <h2>Revisando el expediente autorizado…</h2>
                <p>
                  Se consultan los cortes, las señales y el protocolo de
                  atención.
                </p>
              </div>
            ) : !response ? (
              <div className="copilot-empty">
                <span>
                  <Sparkles size={32} />
                </span>
                <h2>Una propuesta con contexto.</h2>
                <p>
                  Selecciona una tarea o escribe una consulta. El copiloto
                  organizará la información del caso y mostrará las fuentes
                  utilizadas.
                </p>
                <div>
                  <span>
                    <ShieldCheck size={15} />
                    El expediente se conserva
                  </span>
                  <span>
                    <ClipboardCheck size={15} />
                    Tú revisas la propuesta
                  </span>
                </div>
              </div>
            ) : (
              <>
                {submittedQuestion && (
                  <div className="copilot-submitted">
                    <MessageSquareText size={17} />
                    <span>{submittedQuestion}</span>
                  </div>
                )}
                <header className="copilot-response-header">
                  <div>
                    <span className="copilot-intent">
                      {intentNames[response.intent]}
                    </span>
                    <h2>{response.title}</h2>
                  </div>
                  {"speechSynthesis" in window && (
                    <button className="button button-white" onClick={speak}>
                      {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
                      {speaking ? "Detener lectura" : "Escuchar resumen"}
                    </button>
                  )}
                </header>
                <p className="copilot-summary">{response.summary}</p>
                {(response.intent === "BRIEF" ||
                  response.intent === "QUALITY" ||
                  response.intent === "CHANGES" ||
                  response.intent === "GENERAL") && (
                  <div className="copilot-observations">
                    {response.observations.map((observation, i) => (
                      <p key={i}>
                        <Check size={17} />
                        <span>{observation}</span>
                      </p>
                    ))}
                  </div>
                )}
                {(response.intent === "PLAN" ||
                  response.intent === "BRIEF") && (
                  <section className="copilot-plan">
                    <h3>Propuesta para revisar</h3>
                    {response.plan.map((step, i) => (
                      <article key={step.when}>
                        <span className="copilot-plan-node">{i + 1}</span>
                        <div>
                          <small>{step.when}</small>
                          <h4>{step.title}</h4>
                          <p>{step.detail}</p>
                          <span>{step.owner}</span>
                        </div>
                      </article>
                    ))}
                    <button
                      className="button button-primary"
                      disabled={!canAssign}
                      onClick={() =>
                        onUsePlan(student, {
                          action: response.suggestedAction,
                          note: response.suggestedNote,
                        })
                      }
                    >
                      <ClipboardCheck size={17} />
                      Revisar propuesta y asignar
                    </button>
                    {!canAssign && (
                      <p className="copilot-hint">
                        Para asignar se necesita una alerta pendiente y
                        capacidad disponible para tu rol. Puedes revisar el
                        seguimiento desde el expediente.
                      </p>
                    )}
                  </section>
                )}
                {response.intent === "CONTACT" && (
                  <section className="copilot-contact">
                    <label htmlFor="copilot-contact-draft">
                      Borrador editable
                    </label>
                    <textarea
                      id="copilot-contact-draft"
                      rows={6}
                      maxLength={1500}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setCopied(false);
                      }}
                    />
                    <div>
                      <span>
                        Se prepara para copiar; no se envía desde el sistema.
                      </span>
                      <button
                        className="button button-white"
                        onClick={() => void copy()}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        {copied ? "Borrador copiado" : "Copiar borrador"}
                      </button>
                    </div>
                  </section>
                )}
                {(response.intent === "PLAN" ||
                  response.intent === "CONTACT") && (
                  <section className="copilot-questions">
                    <h3>Preguntas para la conversación</h3>
                    {response.questions.map((q) => (
                      <p key={q}>
                        <MessageSquareText size={16} />
                        {q}
                      </p>
                    ))}
                  </section>
                )}
                <details className="copilot-sources">
                  <summary>
                    <BookOpen size={16} />
                    Fuentes del análisis · {response.evidence.length}{" "}
                    referencias
                  </summary>
                  {response.evidence.map((e, i) => (
                    <article key={i}>
                      <strong>{e.label}</strong>
                      <p>{e.detail}</p>
                      <small>{e.source}</small>
                    </article>
                  ))}
                  <p>{response.method}</p>
                </details>
                <p className="copilot-scope">
                  <Info size={16} />
                  {response.scope}
                </p>
              </>
            )}
          </section>
          <div className="copilot-footnote">
            <ShieldCheck size={17} />
            <p>
              El procesamiento se ejecuta en Java. El clasificador orienta la
              consulta; las respuestas se construyen con protocolos y datos del
              expediente, sin un modelo generativo externo.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
