import { useState } from "react";
import {
  Users,
  Search,
  Plus,
  ChevronRight,
  Clock3,
  ShieldCheck,
  LockKeyhole,
  Database,
  PlugZap,
  FileCheck2,
  Activity,
  BookOpen,
  Download,
  Check,
  Info,
  UserRoundCheck,
} from "lucide-react";
import type { Workspace, Student, Alert, Intervention } from "./types";
import {
  Avatar,
  Badge,
  Score,
  Status,
  Select,
  Empty,
  date,
  percent,
  facultyNames,
  dimensionLabels,
} from "./components";

export function StudentsView({
  students,
  onStudent,
  onCreate,
  canManage,
}: {
  students: Student[];
  onStudent: (s: Student) => void;
  onCreate: () => void;
  canManage: boolean;
}) {
  const [level, setLevel] = useState("ALL");
  const [page, setPage] = useState(1);
  const filtered = students.filter((s) => level === "ALL" || s.level === level);
  const pages = Math.ceil(filtered.length / 10);
  const currentPage = Math.min(page, pages || 1);
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">TRAYECTORIAS QUE ACOMPAÑAMOS</div>
        <div className="title-row">
          <div>
            <h1>Estudiantes</h1>
            <p>Conoce las señales y el contexto de cada trayectoria.</p>
          </div>
          {canManage && (
            <button className="button button-primary" onClick={onCreate}>
              <Plus size={17} />
              Registrar estudiante
            </button>
          )}
        </div>
      </div>
      <section className="card">
        <div className="list-toolbar">
          <div className="heading-with-count">
            <h2>Directorio de estudiantes</h2>
            <span className="count-pill">{filtered.length}</span>
          </div>
          <Select
            label="Filtrar estudiantes por nivel"
            value={level}
            onChange={(v) => {
              setLevel(v);
              setPage(1);
            }}
          >
            <option value="ALL">Todos los niveles</option>
            {[
              "HIGH",
              "MEDIUM",
              "LOW",
              "PENDING",
              "MATERIALIZED",
              "EXCLUDED",
            ].map((v) => (
              <option key={v} value={v}>
                {
                  {
                    HIGH: "Riesgo alto",
                    MEDIUM: "Riesgo medio",
                    LOW: "Riesgo bajo",
                    PENDING: "En observación",
                    MATERIALIZED: "Materializado",
                    EXCLUDED: "Fuera del piloto",
                  }[v]
                }
              </option>
            ))}
          </Select>
        </div>
        {!filtered.length ? (
          <Empty />
        ) : (
          <div className="table-scroll">
            <table className="student-table">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Facultad / ciclo</th>
                  <th>Nivel de riesgo</th>
                  <th>IDRA</th>
                  <th>Último corte</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered
                  .slice((currentPage - 1) * 10, currentPage * 10)
                  .map((s) => (
                    <tr key={s.id}>
                      <td>
                        <button
                          className="student-link"
                          onClick={() => onStudent(s)}
                        >
                          <Avatar name={s.name} />
                          <span>
                            <strong>{s.name}</strong>
                            <small>{s.code}</small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <strong className="cell-label">{s.faculty}</strong>
                        <small className="cell-sub">Ciclo {s.cycle}</small>
                      </td>
                      <td>
                        <Badge level={s.level} />
                      </td>
                      <td>
                        <Score student={s} />
                      </td>
                      <td>
                        {s.history.length
                          ? `Semana ${s.history.at(-1)!.week}`
                          : "Sin registros"}
                      </td>
                      <td>
                        <button
                          className="icon-button"
                          onClick={() => onStudent(s)}
                          aria-label={`Ver ficha de ${s.name}`}
                        >
                          <ChevronRight size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>
            {filtered.length
              ? `${(currentPage - 1) * 10 + 1}–${Math.min(currentPage * 10, filtered.length)} de ${filtered.length} estudiantes`
              : "0 estudiantes"}
          </span>
          <div>
            <button
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Anterior
            </button>
            <span>
              {currentPage} / {pages || 1}
            </span>
            <button
              disabled={currentPage >= pages}
              onClick={() => setPage(currentPage + 1)}
            >
              Siguiente
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

export function AlertsView({
  data,
  students,
  onAssign,
  onStudent,
}: {
  data: Workspace;
  students: Student[];
  onAssign: (a: Alert) => void;
  onStudent: (s: Student) => void;
}) {
  const [tab, setTab] = useState("QUEUED");
  const ids = new Set(students.map((s) => s.id));
  const alerts = data.alerts.filter((a) => ids.has(a.studentId));
  const selected = alerts
    .filter((a) => a.status === tab)
    .sort(
      (a, b) =>
        (a.level === "HIGH" ? 0 : 1) - (b.level === "HIGH" ? 0 : 1) ||
        (students.find((s) => s.id === b.studentId)?.history.at(-1)
          ?.probability || 0) -
          (students.find((s) => s.id === a.studentId)?.history.at(-1)
            ?.probability || 0),
    );
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">DE LA SEÑAL A LA ACCIÓN</div>
        <h1>Centro de alertas</h1>
        <p>Prioriza, revisa el contexto y acuerda el siguiente paso.</p>
      </div>
      <div className="info-banner">
        <UserRoundCheck size={20} />
        <span>
          <strong>La decisión siempre es humana.</strong> Las alertas orientan
          la revisión del tutor. Una puntuación no es un diagnóstico.
        </span>
      </div>
      <section className="card">
        <div className="tabs">
          {(["QUEUED", "ACTIVE", "CLOSED"] as const).map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {
                {
                  QUEUED: "Por revisar",
                  ACTIVE: "En acompañamiento",
                  CLOSED: "Cerradas",
                }[t]
              }
              <span>{alerts.filter((a) => a.status === t).length}</span>
            </button>
          ))}
        </div>
        {!selected.length ? (
          <Empty
            title="Sin alertas en esta vista"
            text="Los casos aparecerán después de superar dos cortes consecutivos en riesgo."
          />
        ) : (
          <div className="alert-list">
            {selected.map((a) => {
              const s = students.find((s) => s.id === a.studentId)!;
              const overdue =
                new Date(a.dueAt) < new Date() && a.status !== "CLOSED";
              return (
                <article key={a.id} className="alert-item">
                  <div className={`alert-rail ${a.level.toLowerCase()}`} />
                  <div className="alert-main">
                    <div className="alert-top">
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
                      <Badge level={a.level} />
                    </div>
                    <h3>{a.action}</h3>
                    <div className="alert-meta">
                      <span>
                        <Activity size={14} />
                        {a.dimension}
                      </span>
                      <span>
                        <Clock3 size={14} />
                        Contacto: {date(a.dueAt)}
                      </span>
                      {overdue && (
                        <span className="text-red">Plazo vencido</span>
                      )}
                      {a.humanReview && (
                        <span className="text-amber">
                          <ShieldCheck size={14} />
                          Revisión pendiente
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="alert-side">
                    <strong>
                      {percent(s.history.at(-1)?.probability || 0, 1)}
                      <small>IDRA</small>
                    </strong>
                    {a.status === "QUEUED" ? (
                      <button
                        className="button button-primary"
                        onClick={() => onAssign(a)}
                      >
                        Revisar caso
                      </button>
                    ) : (
                      <Status value={a.status} />
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

export function InterventionsView({
  data,
  students,
  onEdit,
  onStudent,
}: {
  data: Workspace;
  students: Student[];
  onEdit: (i: Intervention) => void;
  onStudent: (s: Student) => void;
}) {
  const [status, setStatus] = useState("ALL");
  const ids = new Set(students.map((s) => s.id));
  const filtered = data.interventions.filter(
    (i) => ids.has(i.studentId) && (status === "ALL" || i.status === status),
  );
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">ACOMPAÑAR ES DAR CONTINUIDAD</div>
        <h1>Intervenciones</h1>
        <p>Planes, responsables y acuerdos para cerrar el ciclo de atención.</p>
      </div>
      <section className="card">
        <div className="list-toolbar">
          <div className="heading-with-count">
            <h2>Seguimiento de casos</h2>
            <span className="count-pill">{filtered.length}</span>
          </div>
          <Select
            label="Estado de intervención"
            value={status}
            onChange={setStatus}
          >
            <option value="ALL">Todos los estados</option>
            <option value="PLANNED">Programadas</option>
            <option value="IN_PROGRESS">En curso</option>
            <option value="REFERRED">Derivadas</option>
            <option value="COMPLETED">Completadas</option>
          </Select>
        </div>
        {!filtered.length ? (
          <Empty
            title="Sin intervenciones"
            text="Revisa una alerta y asigna un tutor para iniciar el acompañamiento."
          />
        ) : (
          <div className="table-scroll">
            <table className="student-table">
              <thead>
                <tr>
                  <th>Estudiante / plan de acción</th>
                  <th>Responsable</th>
                  <th>Estado</th>
                  <th>Actualizado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((i) => {
                  const s = students.find((s) => s.id === i.studentId)!;
                  const canEdit =
                    data.user.role !== "TUTOR" ||
                    data.user.tutorId === i.tutorId;
                  return (
                    <tr key={i.id}>
                      <td>
                        <button
                          className="student-link"
                          onClick={() => onStudent(s)}
                        >
                          <Avatar name={s.name} />
                          <span>
                            <strong>{s.name}</strong>
                            <small className="action-truncate">
                              {i.action}
                            </small>
                          </span>
                        </button>
                      </td>
                      <td>
                        {data.tutors.find((t) => t.id === i.tutorId)?.name}
                      </td>
                      <td>
                        <Status value={i.status} />
                      </td>
                      <td>{date(i.updatedAt)}</td>
                      <td>
                        <button
                          className="row-action"
                          onClick={() => onEdit(i)}
                        >
                          {canEdit && i.status !== "COMPLETED"
                            ? "Actualizar"
                            : "Ver registro"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export function TutorsView({
  data,
  students,
}: {
  data: Workspace;
  students: Student[];
}) {
  const faculties = new Set(students.map((s) => s.faculty));
  const tutors = data.tutors.filter((t) => faculties.has(t.faculty));
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">PERSONAS QUE SOSTIENEN TRAYECTORIAS</div>
        <h1>Equipo de acompañamiento</h1>
        <p>Distribución transparente de la capacidad de atención.</p>
      </div>
      <div className="info-banner">
        <Users size={20} />
        <span>
          El sistema admite hasta <strong>15 casos activos por tutor</strong>.
          Los casos derivados conservan su lugar hasta completar el seguimiento.
        </span>
      </div>
      <div className="tutor-grid">
        {tutors.map((t) => (
          <article key={t.id} className="card tutor-card">
            <div className="tutor-top">
              <Avatar name={t.name} size="avatar-large" />
              <span className="faculty-pill">{t.faculty}</span>
            </div>
            <h2>{t.name}</h2>
            <p>Psicólogo/a tutor/a · {facultyNames[t.faculty]}</p>
            <div className="tutor-load">
              <strong>
                {t.activeCases}
                <span> / {t.capacity} casos activos</span>
              </strong>
              <span>{t.capacity - t.activeCases} disponibles</span>
            </div>
            <div className="load-track">
              <span
                style={{ width: `${(t.activeCases / t.capacity) * 100}%` }}
              />
            </div>
            <div className="tutor-bottom">
              <span className="tiny-dot green" />
              {t.activeCases < t.capacity
                ? "Capacidad disponible"
                : "Capacidad completa"}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export function ModelView() {
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">TRANSPARENCIA PARA DECIDIR MEJOR</div>
        <h1>Modelo y explicabilidad</h1>
        <p>Qué observa el sistema, cómo prioriza y cuáles son sus límites.</p>
      </div>
      <div className="info-banner amber">
        <Info size={21} />
        <span>
          <strong>IDRA con fórmula ponderada.</strong> Los resultados de esta
          aplicación no son predicciones validadas ni valores SHAP. El artículo
          no adjunta el modelo entrenado.
        </span>
      </div>
      <div className="two-columns">
        <section className="card content-card">
          <div className="section-icon">
            <Activity size={22} />
          </div>
          <h2>Del dato al acompañamiento</h2>
          <p>
            La implementación traduce el protocolo operativo del artículo en
            reglas verificables.
          </p>
          <div className="workflow">
            {[
              [
                "Corte temporal",
                "Solo semanas 4, 5 y 6. Los registros se conservan sin sobrescribir cortes anteriores.",
              ],
              [
                "Persistencia",
                "Se requieren al menos dos cortes consecutivos sobre el umbral medio.",
              ],
              [
                "Puerta de calidad",
                "FIIS, FC, FIEE y FIC superan el mínimo retrospectivo. En otras facultades, el nivel alto se reduce a medio y exige revisión.",
              ],
              [
                "Revisión y atención",
                "Un profesional verifica el caso, asigna un responsable y registra el plan.",
              ],
            ].map(([title, description]) => (
              <div key={title}>
                <span>
                  <Check size={14} />
                </span>
                <section>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </section>
              </div>
            ))}
          </div>
        </section>
        <section className="card content-card">
          <div className="section-icon">
            <BookOpen size={22} />
          </div>
          <h2>Las siete dimensiones</h2>
          <p>
            Se utilizan cinco dimensiones administrativas. Los valores de
            entrada van de 0 a 100 y representan señales normalizadas del corte.
          </p>
          <div className="dimensions-list">
            {Object.values(dimensionLabels).map((d) => (
              <div key={d}>
                <span>{d}</span>
                <span className="dimension-state">
                  <Check size={14} />
                  Disponible
                </span>
              </div>
            ))}
            {["Salud física", "Bienestar psicológico"].map((d) => (
              <div key={d}>
                <span>{d}</span>
                <span className="muted">
                  <LockKeyhole size={13} />
                  Excluida
                </span>
              </div>
            ))}
          </div>
          <p className="fine-print">
            La asistencia también se excluye. El artículo exige registros
            verificables y condiciones específicas antes de incorporar
            información sensible.
          </p>
        </section>
      </div>
      <section className="card content-card">
        <h2>Procesamiento de lenguaje local</h2>
        <p>
          El copiloto utiliza un clasificador Naive Bayes con ejemplos de
          consultas en español para distinguir resúmenes, planes, contacto,
          verificación y cambios entre cortes. Las respuestas se construyen con
          el protocolo y el expediente autorizado, mostrando sus fuentes.
        </p>
        <p className="fine-print">
          Esta clasificación de consultas es independiente del IDRA. No usa un
          modelo generativo externo ni convierte el puntaje del expediente en
          una predicción validada.
        </p>
      </section>
      <section className="card content-card model-formula">
        <h2>Cálculo del IDRA</h2>
        <p>
          El motor usa una suma ponderada determinista, con pesos inspirados en
          la distribución de importancia del artículo. Esta fórmula fue creada
          para explorar el protocolo y no reproduce la regresión logística de la
          investigación.
        </p>
        <code>
          p = 0.035 + 0.50 × (0.506 A + 0.234 D + 0.035 E + 0.166 I + 0.059 T) /
          100
        </code>
        <div className="model-thresholds">
          <div>
            <strong>&lt; 16.4%</strong>
            <span>Riesgo bajo</span>
          </div>
          <div>
            <strong>≥ 16.4%</strong>
            <span>Riesgo medio</span>
          </div>
          <div>
            <strong>≥ 27.3%</strong>
            <span>Riesgo alto con puerta de calidad</span>
          </div>
        </div>
        <p className="fine-print">
          Los umbrales provienen del artículo; requieren recalibración antes de
          usarse con otro conjunto de datos. Las contribuciones son asociaciones
          ilustrativas y no establecen causas ni diagnósticos.
        </p>
      </section>
      <section className="card content-card">
        <h2>Conexión con los sistemas institucionales</h2>
        <div className="integration-grid">
          {[
            [
              "API REST",
              "Disponible",
              "Operaciones de estudiantes, cortes y seguimiento con sesión y protección CSRF.",
              Database,
            ],
            [
              "LTI 1.3 / Moodle",
              "Pendiente",
              "Requiere registro institucional, claves públicas, validación de lanzamiento y autorización.",
              PlugZap,
            ],
            [
              "Modelo entrenado / SHAP",
              "Pendiente",
              "Requiere artefacto versionado, preprocesamiento y una cohorte de referencia.",
              FileCheck2,
            ],
          ].map(([title, state, description, Icon]) => {
            const I = Icon as typeof Database;
            return (
              <div key={String(title)}>
                <I size={22} />
                <h3>{String(title)}</h3>
                <span
                  className={`subtle-tag ${state === "Disponible" ? "green-tag" : ""}`}
                >
                  {String(state)}
                </span>
                <p>{String(description)}</p>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

export function GovernanceView({
  data,
  onExport,
}: {
  data: Workspace;
  onExport: () => void;
}) {
  const [search, setSearch] = useState("");
  const events = data.audit.filter((a) =>
    `${a.actor} ${a.action} ${a.detail}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">CONFIANZA EN CADA PASO</div>
        <div className="title-row">
          <div>
            <h1>Gobernanza y trazabilidad</h1>
            <p>Accesos definidos, datos mínimos y decisiones con registro.</p>
          </div>
          <button className="button button-white" onClick={onExport}>
            <Download size={16} />
            Reporte seudonimizado
          </button>
        </div>
      </div>
      <div className="governance-grid">
        {[
          [
            ShieldCheck,
            "Acceso por roles",
            "Administración y coordinación gestionan el piloto. Cada tutor consulta su facultad y actualiza sus propios casos.",
          ],
          [
            LockKeyhole,
            "Datos sensibles excluidos",
            "Salud física, bienestar psicológico y asistencia no se capturan ni se utilizan en el motor.",
          ],
          [
            FileCheck2,
            "Retiro y rectificación",
            "Coordinación puede corregir los datos de la ficha y registrar el retiro del piloto sin penalización.",
          ],
        ].map(([Icon, title, description]) => {
          const I = Icon as typeof ShieldCheck;
          return (
            <section className="card content-card" key={String(title)}>
              <div className="section-icon">
                <I size={22} />
              </div>
              <h2>{String(title)}</h2>
              <p>{String(description)}</p>
            </section>
          );
        })}
      </div>
      <div className="info-banner">
        <Info size={20} />
        <span>
          <strong>Entorno de presentación.</strong> Esta instancia utiliza
          registros sintéticos. Un despliegue institucional requiere configurar
          TLS, cifrado de almacenamiento, doble factor, respaldos y las
          autorizaciones correspondientes.
        </span>
      </div>
      <section className="card">
        <div className="list-toolbar">
          <div>
            <h2>Bitácora de actividad</h2>
            <p className="muted">
              Últimos 60 eventos · visible para administración
            </p>
          </div>
          {data.user.role === "ADMIN" && (
            <label className="inline-search">
              <Search size={16} />
              <input
                placeholder="Buscar en la bitácora"
                aria-label="Buscar en la bitácora"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
        </div>
        {data.user.role !== "ADMIN" ? (
          <Empty
            title="Registro de acceso restringido"
            text="La bitácora completa está disponible para el rol de administración."
          />
        ) : (
          <div className="audit-list">
            {events.map((a) => (
              <div key={a.id}>
                <span className="audit-icon">
                  <ShieldCheck size={16} />
                </span>
                <section>
                  <strong>{a.detail}</strong>
                  <small>
                    {a.actor} · {a.action}
                  </small>
                </section>
                <time>
                  {date(a.createdAt)} ·{" "}
                  {new Date(a.createdAt).toLocaleTimeString("es-PE", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "America/Lima",
                  })}
                </time>
              </div>
            ))}
            {!events.length && <Empty />}
          </div>
        )}
      </section>
    </>
  );
}
