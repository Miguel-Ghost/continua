import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X, Inbox, LoaderCircle, ChevronDown, Leaf } from "lucide-react";
import type { Level, Student } from "./types";

export const levelNames: Record<Level, string> = {
  HIGH: "Alto",
  MEDIUM: "Medio",
  LOW: "Bajo",
  MATERIALIZED: "Materializado",
  PENDING: "En observación",
  EXCLUDED: "Fuera del piloto",
};
export const statusNames: Record<string, string> = {
  QUEUED: "En espera",
  ACTIVE: "En atención",
  CLOSED: "Cerrada",
  PLANNED: "Programada",
  IN_PROGRESS: "En curso",
  COMPLETED: "Completada",
  REFERRED: "Derivada",
};
export const facultyNames: Record<string, string> = {
  FIIS: "Ingeniería Industrial y de Sistemas",
  FC: "Ciencias",
  FIEE: "Ingeniería Eléctrica y Electrónica",
  FIM: "Ingeniería Mecánica",
  FIC: "Ingeniería Civil",
  FIQT: "Ingeniería Química y Textil",
  FAUA: "Arquitectura, Urbanismo y Artes",
};
export const dimensionLabels = {
  academic: "Académica",
  disengagement: "Desvinculación",
  economic: "Económica",
  institutional: "Institucional",
  trajectory: "Trayectoria",
};
export const weights = {
  academic: 0.506,
  disengagement: 0.234,
  economic: 0.035,
  institutional: 0.166,
  trajectory: 0.059,
};
export const percent = (value: number, digits = 0) =>
  `${(value * 100).toLocaleString("es-PE", { maximumFractionDigits: digits })}%`;
export const engineVersion = (value: string) =>
  value === "continua-demo-v1" ? "IDRA · versión 1" : value;
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
export const date = (value: string) =>
  new Date(value).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    timeZone: "America/Lima",
  });
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand">
      <span className="brand-symbol">
        <Leaf size={25} strokeWidth={2.1} />
      </span>
      {!compact && (
        <span>
          continúa<span className="brand-period">.</span>
        </span>
      )}
    </div>
  );
}
export function Badge({ level }: { level: Level }) {
  return (
    <span className={`badge level-${level.toLowerCase()}`}>
      <span className="badge-dot" />
      {levelNames[level]}
    </span>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className={`status status-${value.toLowerCase()}`}>
      {statusNames[value]}
    </span>
  );
}
export function Avatar({ name, size = "" }: { name: string; size?: string }) {
  return <span className={`avatar ${size}`}>{initials(name)}</span>;
}
export function Score({ student }: { student: Student }) {
  const p = student.history.at(-1)?.probability;
  return (
    <div className="score">
      <strong>{p === undefined ? "—" : percent(p, 1)}</strong>
      <span className="score-track">
        <span
          style={{ width: `${(p || 0) * 100}%` }}
          className={`fill-${student.level.toLowerCase()}`}
        />
      </span>
    </div>
  );
}
export function Empty({
  title = "No hay resultados",
  text = "Prueba con otros filtros para encontrar lo que buscas.",
  action,
}: {
  title?: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading">
      <LoaderCircle className="spin" size={28} />
      <p>Preparando tu espacio de acompañamiento…</p>
    </div>
  );
}
export function Select({
  children,
  label,
  value,
  onChange,
}: {
  children: ReactNode;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="select-wrap">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
      <ChevronDown size={15} />
    </div>
  );
}
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`modal ${wide ? "modal-wide" : ""}`}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <div className="modal-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button
          className="icon-button"
          aria-label="Cerrar ventana"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
