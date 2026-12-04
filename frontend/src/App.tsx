import { useEffect, useState, useCallback } from "react";
import type { FormEvent } from "react";
import {
  LayoutDashboard,
  Users,
  BellRing,
  HeartHandshake,
  ContactRound,
  ChartNoAxesCombined,
  ShieldCheck,
  Search,
  ChevronRight,
  ChevronDown,
  LogOut,
  CircleHelp,
  X,
  Menu,
  CalendarDays,
  RefreshCw,
  AlertCircle,
  LoaderCircle,
  Leaf,
  Check,
  Presentation,
  Sparkles,
} from "lucide-react";
import { api, ApiError, resetCsrf, serverAppUrl } from "./api";
import type {
  Workspace,
  Student,
  Alert,
  Intervention,
  Page,
  AssignmentDraft,
} from "./types";
import { Logo, Avatar, Select, Loading, Modal } from "./components";
import Dashboard from "./Dashboard";
import DemoStudio from "./DemoStudio";
import Copilot from "./Copilot";
import {
  StudentsView,
  AlertsView,
  InterventionsView,
  TutorsView,
  ModelView,
  GovernanceView,
} from "./Views";
import {
  StudentForm,
  StudentDetail,
  SnapshotForm,
  AssignForm,
  InterventionForm,
  OptOutForm,
} from "./Forms";
import type { Mutate } from "./Forms";

const navigation = [
  { id: "dashboard", name: "Vista general", icon: LayoutDashboard },
  { id: "demo", name: "Presentación del proyecto", icon: Presentation },
  { id: "assistant", name: "Copiloto", icon: Sparkles },
  { id: "students", name: "Estudiantes", icon: Users },
  { id: "alerts", name: "Centro de alertas", icon: BellRing },
  { id: "interventions", name: "Intervenciones", icon: HeartHandshake },
  { id: "tutors", name: "Equipo de tutores", icon: ContactRound },
  { id: "model", name: "Modelo y explicabilidad", icon: ChartNoAxesCombined },
  { id: "governance", name: "Gobernanza y auditoría", icon: ShieldCheck },
] as const;
type ModalState =
  | { type: "create" }
  | { type: "student" | "edit" | "snapshot" | "optout"; student: Student }
  | { type: "assign"; alert: Alert; draft?: AssignmentDraft }
  | { type: "intervention"; intervention: Intervention }
  | { type: "help" }
  | null;

export default function App() {
  const [data, setData] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>("dashboard");
  const [faculty, setFaculty] = useState("ALL");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState("");
  const [mobile, setMobile] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [assistantStudentId, setAssistantStudentId] = useState<number | null>(
    null,
  );
  const load = useCallback(async () => {
    try {
      const workspace = await api<Workspace>("/workspace");
      setData(workspace);
      setSignedOut(false);
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setSignedOut(true);
        setData(null);
      } else {
        setError(
          e instanceof Error
            ? e.message
            : "No se pudo conectar con el servidor.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (toast) {
      const id = window.setTimeout(() => setToast(""), 5000);
      return () => clearTimeout(id);
    }
  }, [toast]);
  useEffect(() => {
    document.title = `${navigation.find((n) => n.id === page)?.name || "Continúa"} · Continúa`;
  }, [page]);
  useEffect(() => {
    if (!mobile) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobile(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobile]);
  const navigate = (value: Page) => {
    setPage(value);
    setMobile(false);
    setSearch("");
    setPresenting(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openAssistant = (student: Student) => {
    setAssistantStudentId(student.id);
    setModal(null);
    navigate("assistant");
  };
  const mutate: Mutate = async (path, method, body, message) => {
    try {
      await api(path, { method, body: JSON.stringify(body) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setSignedOut(true);
        setData(null);
        setModal(null);
      }
      throw e;
    }
    setModal(null);
    await load();
    setToast(message);
  };
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
      resetCsrf();
      setData(null);
      setSignedOut(true);
      setModal(null);
      setFaculty("ALL");
      setSearch("");
      setPage("dashboard");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "No se pudo cerrar la sesión.");
    }
  }
  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }
  if (loading) return <Loading />;
  if (signedOut)
    return (
      <Login
        onLogin={async () => {
          setLoading(true);
          await load();
        }}
      />
    );
  if (!data)
    return (
      <div className="connection-error">
        <Logo />
        <AlertCircle size={32} />
        <h1>No pudimos conectar con la API</h1>
        <p>
          {error ||
            "Inicia el backend Java en el puerto 8080 y vuelve a intentarlo."}
        </p>
        <button
          className="button button-primary"
          onClick={() => {
            setLoading(true);
            void load();
          }}
        >
          Volver a intentar
        </button>
        {serverAppUrl && (
          <a className="button button-secondary" href={serverAppUrl}>
            Abrir versión completa
          </a>
        )}
      </div>
    );
  const students = data.students.filter(
    (s) =>
      (faculty === "ALL" || s.faculty === faculty) &&
      (!search ||
        `${s.name} ${s.code} ${s.faculty}`
          .toLocaleLowerCase("es")
          .includes(search.toLocaleLowerCase("es"))),
  );
  const canManage = data.user.role !== "TUTOR";
  const faculties = [...new Set(data.students.map((s) => s.faculty))].sort();
  const queued = data.alerts.filter((a) => a.status === "QUEUED").length;
  function exportReport() {
    // A pseudonymized operational report intentionally omits names, emails and case notes.
    const rows = [
      [
        "Codigo",
        "Facultad",
        "Ciclo",
        "Nivel",
        "IDRA_ponderado",
        "Semana",
        "Fuera_del_piloto",
      ],
      ...students.map((s) => [
        s.code,
        s.faculty,
        s.cycle,
        s.level,
        s.history.at(-1)?.probability ?? "",
        s.history.at(-1)?.week ?? "",
        s.optedOut ? "Si" : "No",
      ]),
    ];
    const escape = (v: unknown) => {
      let text = String(v);
      if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const blob = new Blob(
      ["\ufeff", rows.map((row) => row.map(escape).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "continua-reporte-2026-II.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    setToast(
      "Reporte seudonimizado descargado con las puntuaciones registradas.",
    );
  }
  return (
    <div
      className={`app-shell ${page === "demo" && presenting ? "is-presenting" : ""} ${page === "assistant" ? "assistant-shell" : ""}`}
    >
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      {mobile && (
        <button
          className="sidebar-backdrop"
          onClick={() => setMobile(false)}
          aria-label="Cerrar menú"
        />
      )}
      <aside className={`sidebar ${mobile ? "is-open" : ""}`}>
        <div className="sidebar-top">
          <Logo />
          <button
            className="mobile-close icon-button"
            aria-label="Cerrar menú"
            onClick={() => setMobile(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="brand-subtitle">ACOMPAÑAMIENTO UNIVERSITARIO</div>
        <div className="institution">
          <span className="institution-mark">UNI</span>
          <div>
            <strong>
              Universidad Nacional
              <br />
              de Ingeniería
            </strong>
            <small>Programa de permanencia</small>
          </div>
        </div>
        <div className="nav-label">ESPACIO DE TRABAJO</div>
        <nav aria-label="Navegación principal">
          {navigation.map((n, i) => (
            <div key={n.id}>
              {i === 7 && <div className="nav-divider" />}
              <button
                className={`nav-item ${page === n.id ? "active" : ""}`}
                onClick={() => navigate(n.id)}
                aria-current={page === n.id ? "page" : undefined}
              >
                <n.icon size={19} strokeWidth={1.6} />
                <span>{n.name}</span>
                {n.id === "alerts" && queued > 0 && (
                  <span className="nav-count">{queued}</span>
                )}
                {page === n.id && n.id !== "alerts" && (
                  <span className="nav-active-dot" />
                )}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-icon">
              <Leaf size={19} />
            </span>
            <strong>
              Detrás de cada dato,
              <br />
              hay una persona.
            </strong>
            <p>
              La tecnología orienta.
              <br />
              El acompañamiento transforma.
            </p>
            <button onClick={() => setModal({ type: "help" })}>
              Conoce el enfoque
              <ChevronRight size={14} />
            </button>
          </div>
          <button
            className="sidebar-help"
            onClick={() => setModal({ type: "help" })}
          >
            <CircleHelp size={17} />
            Guía de la plataforma
          </button>
          <div className="sidebar-user">
            <Avatar name={data.user.name} />
            <div>
              <strong>{data.user.name}</strong>
              <small>
                {
                  {
                    ADMIN: "Administración",
                    COORDINATOR: "Coordinación",
                    TUTOR: "Tutor/a académico/a",
                  }[data.user.role]
                }
              </small>
            </div>
            <button
              onClick={() => {
                void logout();
              }}
              aria-label="Cerrar sesión"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              aria-label="Abrir menú"
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>
            <span>Mi espacio</span>
            <ChevronRight size={13} />
            <strong>{navigation.find((n) => n.id === page)?.name}</strong>
          </div>
          <div className="topbar-tools">
            <label className="global-search">
              <Search size={16} />
              <input
                aria-label="Buscar estudiantes por nombre o código"
                placeholder="Buscar estudiante…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (page !== "students") setPage("students");
                }}
              />
              <kbd>/</kbd>
            </label>
            <button
              className="notification-button"
              aria-label={`${queued} alertas por revisar`}
              onClick={() => navigate("alerts")}
            >
              <BellRing size={20} />
              {queued > 0 && <span />}
            </button>
            <div className="topbar-divider" />
            <span className="topbar-avatar">
              <Avatar name={data.user.name} />
            </span>
          </div>
        </header>
        <div className="context-bar">
          <div className="context-title">
            <span className="leaf-small">
              <Leaf size={16} />
            </span>
            Bienvenido/a, {data.user.name.split(" ")[0]}
            <span className="greeting-dot">✦</span>
          </div>
          <div className="context-controls">
            <div className="period-label">
              <CalendarDays size={15} />
              <span>Ciclo 2026-II</span>
              <ChevronDown size={13} />
            </div>
            <Select
              label="Filtrar por facultad"
              value={faculty}
              onChange={setFaculty}
            >
              <option value="ALL">Todas las facultades</option>
              {faculties.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
            <button
              className="icon-button refresh-button"
              title="Actualizar datos"
              aria-label="Actualizar datos"
              onClick={() => {
                void refresh();
              }}
              disabled={refreshing}
            >
              <RefreshCw size={16} className={refreshing ? "spin" : ""} />
            </button>
          </div>
        </div>
        <main id="main">
          <div className="demo-label">
            <span>ENTORNO DE PRESENTACIÓN</span>Revisión humana · Trazabilidad
            del expediente
          </div>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          {page === "dashboard" && (
            <section className="jury-launch" aria-label="Presentar Continúa">
              <div>
                <span>
                  <Presentation size={25} />
                </span>
                <section>
                  <h2>De la señal a la acción, en cuatro minutos.</h2>
                  <p>
                    Un caso. Una explicación visible. Un escenario y una
                    decisión humana.
                  </p>
                </section>
              </div>
              <button className="button" onClick={() => navigate("demo")}>
                <Presentation size={17} />
                Iniciar recorrido para jurados
              </button>
            </section>
          )}
          {page === "demo" && (
            <DemoStudio
              data={data}
              presenting={presenting}
              onPresent={() => {
                setPresenting((value) => !value);
                window.scrollTo({ top: 0 });
              }}
              onStudent={(student) => setModal({ type: "student", student })}
              onAssign={(alert) => setModal({ type: "assign", alert })}
              onAssistant={openAssistant}
              onIntervention={(intervention) =>
                setModal({ type: "intervention", intervention })
              }
            />
          )}
          {page === "dashboard" && (
            <Dashboard
              data={data}
              students={students}
              onStudent={(student) => setModal({ type: "student", student })}
              onPage={navigate}
              onAssign={(alert) => setModal({ type: "assign", alert })}
              onExport={exportReport}
            />
          )}
          {page === "assistant" && (
            <Copilot
              data={data}
              initialStudentId={assistantStudentId}
              onStudent={(student) => setModal({ type: "student", student })}
              onUsePlan={(student, draft) => {
                const alert = data.alerts.find(
                  (a) => a.studentId === student.id && a.status === "QUEUED",
                );
                if (alert) setModal({ type: "assign", alert, draft });
              }}
            />
          )}
          {page === "students" && (
            <StudentsView
              students={students}
              canManage={canManage}
              onCreate={() => setModal({ type: "create" })}
              onStudent={(student) => setModal({ type: "student", student })}
            />
          )}
          {page === "alerts" && (
            <AlertsView
              data={data}
              students={students}
              onAssign={(alert) => setModal({ type: "assign", alert })}
              onStudent={(student) => setModal({ type: "student", student })}
            />
          )}
          {page === "interventions" && (
            <InterventionsView
              data={data}
              students={students}
              onEdit={(intervention) =>
                setModal({ type: "intervention", intervention })
              }
              onStudent={(student) => setModal({ type: "student", student })}
            />
          )}
          {page === "tutors" && <TutorsView data={data} students={students} />}
          {page === "model" && <ModelView />}
          {page === "governance" && (
            <GovernanceView data={data} onExport={exportReport} />
          )}
          <footer className="main-footer">
            <span>
              <Logo compact />
              Tecnología al servicio de la permanencia.
            </span>
            <span>Continúa · Proyecto académico UNI · 2026</span>
          </footer>
        </main>
      </div>
      {modal?.type === "create" && (
        <StudentForm mutate={mutate} onClose={() => setModal(null)} />
      )}
      {modal?.type === "edit" && (
        <StudentForm
          student={modal.student}
          mutate={mutate}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "snapshot" && (
        <SnapshotForm
          student={modal.student}
          mutate={mutate}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "optout" && (
        <OptOutForm
          student={modal.student}
          mutate={mutate}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "student" && (
        <StudentDetail
          onAssistant={() => openAssistant(modal.student)}
          onReviewSaved={load}
          student={modal.student}
          data={data}
          onClose={() => setModal(null)}
          onEdit={() => setModal({ type: "edit", student: modal.student })}
          onSnapshot={() =>
            setModal({ type: "snapshot", student: modal.student })
          }
          onOptOut={() => setModal({ type: "optout", student: modal.student })}
        />
      )}
      {modal?.type === "assign" && (
        <AssignForm
          draft={modal.draft}
          alert={modal.alert}
          data={data}
          mutate={mutate}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "intervention" && (
        <InterventionForm
          intervention={modal.intervention}
          data={data}
          mutate={mutate}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "help" && (
        <Modal
          title="Acompañar a tiempo"
          subtitle="Una guía breve de Continúa."
          onClose={() => setModal(null)}
        >
          <div className="help-content">
            <p>
              Continúa reúne señales tempranas para ayudar al equipo
              universitario a decidir a quién contactar y cómo dar seguimiento.
            </p>
            {[
              ["Observa", "Consulta la vista general y filtra por facultad."],
              [
                "Comprende",
                "Abre una ficha para ver las señales y la evolución del IDRA.",
              ],
              [
                "Verifica",
                "Revisa una alerta y confirma el contexto antes de asignarla.",
              ],
              [
                "Acompaña",
                "Registra acuerdos y actualiza la intervención hasta su cierre.",
              ],
            ].map(([title, text]) => (
              <div key={title}>
                <span>
                  <Check size={17} />
                </span>
                <section>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </section>
              </div>
            ))}
            <div className="info-banner amber">
              <AlertCircle size={20} />
              <span>
                Esta instancia usa registros sintéticos para la presentación del
                proyecto. El IDRA aplica una fórmula ponderada; requiere
                validación institucional antes de su uso operativo.
              </span>
            </div>
            <button
              className="button button-primary"
              onClick={() => {
                setModal(null);
                navigate("model");
              }}
            >
              Explorar el modelo
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          <span>{toast}</span>
          <button aria-label="Cerrar aviso" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function Login({ onLogin }: { onLogin: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function login(username: string, password: string) {
    setBusy(true);
    setError("");
    let authenticated = false;
    try {
      resetCsrf();
      await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      authenticated = true;
      await api("/auth/me");
      await onLogin();
    } catch (e) {
      setError(
        authenticated && e instanceof ApiError && e.status === 401
          ? "El navegador no pudo conservar la sesión. Usa «Abrir versión completa» para continuar."
          : e instanceof Error
            ? e.message
            : "No se pudo iniciar sesión.",
      );
    } finally {
      setBusy(false);
    }
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void login(String(form.get("username")), String(form.get("password")));
  };
  return (
    <div className="login-page">
      <section className="login-story">
        <Logo />
        <div className="login-visual">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <div className="visual-leaf">
            <Leaf size={85} strokeWidth={1.2} />
          </div>
          <div className="floating-card floating-top">
            <span className="floating-avatar">VQ</span>
            <div>
              <strong>Una señal a tiempo</strong>
              <small>Una oportunidad para continuar</small>
            </div>
            <HeartHandshake size={24} />
          </div>
          <div className="floating-card floating-bottom">
            <span className="small-check">
              <Check size={17} />
            </span>
            <span>Cada trayectoria cuenta.</span>
          </div>
        </div>
        <div className="login-story-text">
          <div className="eyebrow">TECNOLOGÍA CON PROPÓSITO HUMANO</div>
          <h1>
            El futuro se construye
            <br />
            acompañando<span>.</span>
          </h1>
          <p>
            Identifica señales tempranas. Comprende el contexto.
            <br />
            Acompaña a cada estudiante para que continúe.
          </p>
        </div>
        <div className="login-university">
          <span className="institution-mark">UNI</span>
          <span>
            Universidad Nacional de Ingeniería
            <br />
            <small>Proyecto de alerta temprana universitaria</small>
          </span>
        </div>
      </section>
      <section className="login-form-panel">
        <div className="login-form-wrapper">
          <div className="login-welcome">
            <span className="section-icon">
              <Leaf size={23} />
            </span>
            <h2>Qué bueno tenerte aquí.</h2>
            <p>Ingresa a tu espacio de acompañamiento.</p>
          </div>
          <form onSubmit={submit}>
            <label>
              Usuario
              <input
                name="username"
                required
                maxLength={80}
                autoComplete="username"
                placeholder="Tu usuario institucional"
              />
            </label>
            <label>
              Contraseña
              <input
                name="password"
                type="password"
                required
                maxLength={100}
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
              />
            </label>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button
              className="button button-primary login-submit"
              disabled={busy}
            >
              {busy ? (
                <LoaderCircle className="spin" size={18} />
              ) : (
                <ShieldCheck size={18} />
              )}
              {busy ? "Ingresando…" : "Ingresar a mi espacio"}
            </button>
          </form>
          <div className="login-separator">
            <span />
            PROYECTO ACADÉMICO
            <span />
          </div>
          <button
            className="button demo-button"
            disabled={busy}
            onClick={() => {
              void login("admin", "Continua2026!");
            }}
          >
            Explorar la plataforma
            <ChevronRight size={16} />
          </button>
          <p className="login-demo-note">
            168 expedientes · 7 facultades · 14 tutores
            <br />
            Entorno de presentación con registros sintéticos.
          </p>
          {serverAppUrl && (
            <p className="login-demo-note">
              Si no puedes iniciar sesión desde esta página,{" "}
              <a href={serverAppUrl}>abre la versión completa</a>.
            </p>
          )}
          <div className="login-safe">
            <LockIcon />
            Acceso protegido · Decisiones con supervisión humana
          </div>
        </div>
        <footer>Continúa © 2026 · Hecho para acompañar.</footer>
      </section>
    </div>
  );
}
function LockIcon() {
  return <ShieldCheck size={14} />;
}
