import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Info,
  ShieldCheck,
  Plus,
  Pencil,
  LockKeyhole,
  Mail,
  GraduationCap,
  Clock3,
  LoaderCircle,
} from "lucide-react";
import type { Student, Alert, Intervention, Workspace } from "./types";
import StudentInsights from "./StudentInsights";
import type { AssignmentDraft } from "./types";
import { chartPalette } from "./theme";
import {
  Modal,
  Avatar,
  Badge,
  Status,
  percent,
  date,
  dimensionLabels,
  weights,
  facultyNames,
} from "./components";

export type Mutate = (
  path: string,
  method: string,
  body: unknown,
  message: string,
) => Promise<void>;
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
function FormFooter({
  busy,
  error,
  onClose,
  label = "Guardar cambios",
  children,
}: {
  busy: boolean;
  error: string;
  onClose: () => void;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="form-footer">
        {children}
        <button
          type="button"
          className="button button-white"
          onClick={onClose}
          disabled={busy}
        >
          Cancelar
        </button>
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy && <LoaderCircle size={16} className="spin" />}
          {busy ? "Guardando…" : label}
        </button>
      </div>
    </>
  );
}
export function StudentForm({
  student,
  mutate,
  onClose,
}: {
  student?: Student;
  mutate: Mutate;
  onClose: () => void;
}) {
  const { busy, error, run } = useSubmit();
  const [faculty, setFaculty] = useState(student?.faculty || "FIIS");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(() =>
      mutate(
        student ? `/students/${student.id}` : "/students",
        student ? "PATCH" : "POST",
        {
          code: form.get("code"),
          name: form.get("name"),
          email: form.get("email"),
          faculty,
          program: form.get("program"),
          cycle: Number(form.get("cycle")),
        },
        student
          ? "Datos rectificados correctamente."
          : "Estudiante registrado. Ya puedes agregar sus cortes.",
      ),
    );
  };
  return (
    <Modal
      title={student ? "Rectificar datos" : "Registrar estudiante"}
      subtitle="Información mínima para el acompañamiento universitario."
      onClose={onClose}
    >
      <form onSubmit={submit} className="form-body">
        <label>
          Nombre completo
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={student?.name}
            placeholder="Nombres y apellidos"
          />
        </label>
        <div className="form-grid">
          <label>
            Código universitario
            <input
              name="code"
              required
              pattern="[A-Za-z0-9-]{5,16}"
              minLength={5}
              maxLength={16}
              defaultValue={student?.code}
              placeholder="20260001A"
            />
          </label>
          <label>
            Ciclo
            <input
              type="number"
              name="cycle"
              required
              min={1}
              max={20}
              defaultValue={student?.cycle || 1}
            />
          </label>
        </div>
        <label>
          Correo institucional
          <input
            name="email"
            type="email"
            required
            maxLength={160}
            defaultValue={student?.email}
            placeholder="estudiante@universidad.edu.pe"
          />
        </label>
        <label>
          Facultad
          <select
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
            disabled={!!student}
          >
            {Object.entries(facultyNames).map(([code, name]) => (
              <option key={code} value={code}>
                {code} · {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Programa académico
          <input
            name="program"
            required
            maxLength={100}
            defaultValue={student?.program}
            placeholder="Ingeniería de Sistemas"
          />
        </label>
        <div className="form-hint">
          <ShieldCheck size={16} />
          No se solicitan datos de salud ni información psicológica.
        </div>
        <FormFooter
          busy={busy}
          error={error}
          onClose={onClose}
          label={student ? "Guardar rectificación" : "Registrar estudiante"}
        />
      </form>
    </Modal>
  );
}
export function SnapshotForm({
  student,
  mutate,
  onClose,
}: {
  student: Student;
  mutate: Mutate;
  onClose: () => void;
}) {
  const { busy, error, run } = useSubmit();
  const last = student.history.at(-1);
  const week = last ? last.week + 1 : 4;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {
      week,
      ...Object.fromEntries(
        Object.keys(dimensionLabels).map((k) => [k, Number(form.get(k))]),
      ),
    };
    void run(() =>
      mutate(
        `/students/${student.id}/snapshots`,
        "POST",
        body,
        `Corte de semana ${week} registrado.`,
      ),
    );
  };
  return (
    <Modal
      title={`Nuevo corte · Semana ${week}`}
      subtitle={student.name}
      onClose={onClose}
    >
      <form onSubmit={submit} className="form-body">
        <div className="info-banner amber">
          <Info size={19} />
          <span>
            Señales normalizadas de 0 a 100. Un valor mayor indica una señal de
            riesgo mayor dentro de la fórmula ponderada.
          </span>
        </div>
        {Object.entries(dimensionLabels).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              name={key}
              min={0}
              max={100}
              required
              defaultValue={last?.[key as keyof typeof weights] ?? 30}
            />
          </label>
        ))}
        <p className="fine-print">
          Solo se admiten cortes entre las semanas 4 y 6. No se sobrescribe el
          historial. La alerta requiere persistencia de dos cortes consecutivos.
        </p>
        <FormFooter
          busy={busy}
          error={error}
          onClose={onClose}
          label="Registrar y evaluar corte"
        />
      </form>
    </Modal>
  );
}
export function AssignForm({
  alert,
  draft,
  data,
  mutate,
  onClose,
}: {
  alert: Alert;
  draft?: AssignmentDraft;
  data: Workspace;
  mutate: Mutate;
  onClose: () => void;
}) {
  const { busy, error, run } = useSubmit();
  const student = data.students.find((s) => s.id === alert.studentId)!;
  const tutors = data.tutors.filter(
    (t) =>
      t.faculty === student.faculty &&
      (data.user.role !== "TUTOR" || t.id === data.user.tutorId),
  );
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(() =>
      mutate(
        `/alerts/${alert.id}/assign`,
        "POST",
        {
          tutorId: Number(form.get("tutor")),
          action: form.get("action"),
          note: form.get("note"),
          reviewed: form.get("reviewed") === "on",
        },
        "Caso asignado. El acompañamiento ya tiene un responsable.",
      ),
    );
  };
  return (
    <Modal
      title="Revisar y asignar caso"
      subtitle="La decisión de intervenir corresponde al profesional responsable."
      onClose={onClose}
    >
      <form onSubmit={submit} className="form-body">
        <div className="case-summary">
          <Avatar name={student.name} />
          <div>
            <strong>{student.name}</strong>
            <small>
              {student.code} · {student.faculty}
            </small>
          </div>
          <Badge level={alert.level} />
        </div>
        {alert.humanReview && (
          <div className="info-banner amber">
            <ShieldCheck size={20} />
            <span>
              {student.qualityPassed
                ? "Hay señales que requieren verificación. Consulta la ficha y registra el contexto antes de continuar."
                : "La facultad requiere revisión humana por su puerta de calidad. Verifica las señales antes de continuar."}
            </span>
          </div>
        )}
        <div className="deadline-line">
          <Clock3 size={16} />
          Plazo de contacto:{" "}
          {new Date(alert.dueAt).toLocaleString("es-PE", {
            timeZone: "America/Lima",
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </div>
        <label>
          Tutor responsable
          <select name="tutor" required defaultValue="">
            <option value="" disabled>
              Selecciona un tutor de {student.faculty}
            </option>
            {tutors.map((t) => (
              <option
                value={t.id}
                key={t.id}
                disabled={t.activeCases >= t.capacity}
              >
                {t.name} · {t.activeCases}/{t.capacity} casos
              </option>
            ))}
          </select>
        </label>
        <label>
          Acción acordada
          <textarea
            name="action"
            required
            maxLength={300}
            rows={3}
            defaultValue={draft?.action ?? alert.action}
          />
        </label>
        <label>
          Registro de verificación
          <textarea
            name="note"
            required
            maxLength={2000}
            rows={3}
            placeholder="Describe la verificación y el acuerdo inicial. Evita datos clínicos o sensibles."
            defaultValue={draft?.note ?? ""}
          />
        </label>
        <label className="checkbox-label">
          <input type="checkbox" name="reviewed" required />
          <span>
            Verifiqué el contexto del caso y confirmo la pertinencia del
            acompañamiento.
          </span>
        </label>
        <FormFooter
          busy={busy}
          error={error}
          onClose={onClose}
          label="Asignar acompañamiento"
        />
      </form>
    </Modal>
  );
}
export function InterventionForm({
  intervention,
  data,
  mutate,
  onClose,
}: {
  intervention: Intervention;
  data: Workspace;
  mutate: Mutate;
  onClose: () => void;
}) {
  const { busy, error, run } = useSubmit();
  const student = data.students.find((s) => s.id === intervention.studentId)!;
  const readOnly =
    intervention.status === "COMPLETED" ||
    (data.user.role === "TUTOR" && data.user.tutorId !== intervention.tutorId);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(() =>
      mutate(
        `/interventions/${intervention.id}`,
        "PATCH",
        { status: form.get("status"), note: form.get("note") },
        "Seguimiento actualizado correctamente.",
      ),
    );
  };
  return (
    <Modal
      title={readOnly ? "Registro de intervención" : "Actualizar seguimiento"}
      subtitle={student.name}
      onClose={onClose}
    >
      <form onSubmit={submit} className="form-body">
        <div className="case-summary">
          <div>
            <strong>{intervention.action}</strong>
            <small>
              Responsable:{" "}
              {data.tutors.find((t) => t.id === intervention.tutorId)?.name}
            </small>
          </div>
        </div>
        <label>
          Estado
          <select
            name="status"
            defaultValue={intervention.status}
            disabled={readOnly}
          >
            <option value="PLANNED">Programada</option>
            <option value="IN_PROGRESS">En curso</option>
            <option value="REFERRED">Derivada con seguimiento</option>
            <option value="COMPLETED">Completada · cerrar caso</option>
          </select>
        </label>
        <label>
          Acuerdos y seguimiento
          <textarea
            name="note"
            required
            rows={6}
            maxLength={2000}
            defaultValue={intervention.note}
            readOnly={readOnly}
          />
        </label>
        <p className="fine-print">
          Al completar la intervención, se cierra la alerta y se libera la
          capacidad del tutor. Una derivación mantiene al responsable del
          seguimiento.
        </p>
        {readOnly ? (
          <div className="form-footer">
            <button
              type="button"
              className="button button-primary"
              onClick={onClose}
            >
              Cerrar registro
            </button>
          </div>
        ) : (
          <FormFooter
            busy={busy}
            error={error}
            onClose={onClose}
            label="Actualizar seguimiento"
          />
        )}
      </form>
    </Modal>
  );
}
export function OptOutForm({
  student,
  mutate,
  onClose,
}: {
  student: Student;
  mutate: Mutate;
  onClose: () => void;
}) {
  const { busy, error, run } = useSubmit();
  return (
    <Modal
      title="Registrar retiro del piloto"
      subtitle={student.name}
      onClose={onClose}
    >
      <form
        className="form-body"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() =>
            mutate(
              `/students/${student.id}/opt-out`,
              "POST",
              {},
              "Retiro registrado. Las alertas preventivas se han cerrado.",
            ),
          );
        }}
      >
        <p>
          El estudiante dejará de recibir evaluaciones preventivas. Se cerrarán
          sus casos activos y se conservará el registro de lo realizado para
          trazabilidad.
        </p>
        <label className="checkbox-label">
          <input type="checkbox" required />
          <span>
            Confirmo que el retiro fue solicitado por el estudiante y no implica
            penalización académica.
          </span>
        </label>
        <FormFooter
          busy={busy}
          error={error}
          onClose={onClose}
          label="Registrar retiro"
        />
      </form>
    </Modal>
  );
}
export function StudentDetail({
  student,
  data,
  onClose,
  onEdit,
  onSnapshot,
  onOptOut,
  onReviewSaved,
  onAssistant,
}: {
  student: Student;
  data: Workspace;
  onClose: () => void;
  onEdit: () => void;
  onSnapshot: () => void;
  onOptOut: () => void;
  onReviewSaved: () => Promise<void>;
  onAssistant: () => void;
}) {
  const latest = student.history.at(-1);
  const canManage = data.user.role !== "TUTOR";
  const interventions = data.interventions.filter(
    (i) => i.studentId === student.id,
  );
  return (
    <Modal
      title="Ficha de acompañamiento"
      subtitle="Contexto, señales y continuidad de atención."
      onClose={onClose}
      wide
    >
      <div className="detail-body">
        <div className="profile-head">
          <Avatar name={student.name} size="avatar-xl" />
          <div>
            <h2>{student.name}</h2>
            <p>
              {student.code} · {student.faculty} · Ciclo {student.cycle}
            </p>
          </div>
          <Badge level={student.level} />
        </div>
        <div className="profile-meta">
          <span>
            <GraduationCap size={16} />
            {student.program}
          </span>
          <span>
            <Mail size={16} />
            {student.email}
          </span>
        </div>
        {!student.optedOut && !student.materialized && latest && (
          <button className="button button-primary" onClick={onAssistant}>
            Consultar al copiloto
          </button>
        )}
        <div className="detail-grid profile-overview">
          <section className="detail-panel">
            <h3>Trayectoria del IDRA</h3>
            <div className="profile-score">
              <strong>{latest ? percent(latest.probability, 1) : "—"}</strong>
              <span>
                {latest
                  ? `Semana ${latest.week} · última evaluación`
                  : "Aún no hay cortes registrados"}
              </span>
            </div>
            <div className="profile-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={student.history.map((s) => ({
                    week: `S${s.week}`,
                    IDRA: Math.round(s.probability * 1000) / 10,
                  }))}
                  margin={{ left: -22, right: 10, top: 10 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={chartPalette.grid}
                  />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} />
                  <YAxis
                    unit="%"
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 60]}
                  />
                  <Tooltip />
                  <Area
                    isAnimationActive={false}
                    type="monotone"
                    dataKey="IDRA"
                    stroke={chartPalette.brand}
                    fill={chartPalette.brandFill}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
        <StudentInsights
          key={student.id}
          student={student}
          onReviewSaved={onReviewSaved}
        />
        <div className="info-banner">
          <Info size={20} />
          <span>
            Las señales son asociacionales. Esta ilustración no es SHAP ni
            establece causas de abandono. Salud y bienestar psicológico{" "}
            <LockKeyhole size={13} /> permanecen excluidos.
          </span>
        </div>
        <section className="detail-panel">
          <h3>Historial de acompañamiento</h3>
          {interventions.length ? (
            interventions.map((i) => (
              <div className="history-entry" key={i.id}>
                <div>
                  <strong>{i.action}</strong>
                  <small>
                    {data.tutors.find((t) => t.id === i.tutorId)?.name} ·{" "}
                    {date(i.updatedAt)}
                  </small>
                  <p>{i.note}</p>
                </div>
                <Status value={i.status} />
              </div>
            ))
          ) : (
            <p className="muted">
              Todavía no hay intervenciones registradas para este estudiante.
            </p>
          )}
        </section>
        {canManage && (
          <div className="profile-actions">
            <button className="button button-white" onClick={onEdit}>
              <Pencil size={15} />
              Rectificar datos
            </button>
            {!student.optedOut &&
              !student.materialized &&
              (!latest || latest.week < 6) && (
                <button className="button button-primary" onClick={onSnapshot}>
                  <Plus size={15} />
                  Registrar corte
                </button>
              )}
            {!student.optedOut && (
              <button className="text-button danger-link" onClick={onOptOut}>
                Retirar del piloto
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
