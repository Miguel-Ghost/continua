import type { DimensionKey, Student, Workspace } from "./types";

export type Signals = Record<DimensionKey, number>;
export type DemoPreset = "academic" | "engagement" | "combined";

export function recordedSignals(student: Student): Signals {
  const cut = student.history.at(-1)!;
  return {
    academic: cut.academic,
    disengagement: cut.disengagement,
    economic: cut.economic,
    institutional: cut.institutional,
    trajectory: cut.trajectory,
  };
}

export function scenarioPreset(recorded: Signals, preset: DemoPreset): Signals {
  const values = { ...recorded };
  if (preset === "academic")
    values.academic = Math.max(0, values.academic - 25);
  if (preset === "engagement")
    values.disengagement = Math.max(0, values.disengagement - 30);
  if (preset === "combined") {
    values.academic = Math.max(0, values.academic - 45);
    values.disengagement = Math.max(0, values.disengagement - 40);
    values.institutional = Math.max(0, values.institutional - 15);
  }
  return values;
}

export function demoCandidates(data: Workspace): Student[] {
  const queued = new Set(
    data.alerts.filter((a) => a.status === "QUEUED").map((a) => a.studentId),
  );
  return data.students
    .filter((s) => !s.optedOut && !s.materialized && s.history.length >= 2)
    .sort(
      (a, b) =>
        Number(queued.has(b.id)) - Number(queued.has(a.id)) ||
        Number(b.qualityPassed) - Number(a.qualityPassed) ||
        (b.history.at(-1)?.probability ?? 0) -
          (a.history.at(-1)?.probability ?? 0) ||
        a.id - b.id,
    );
}
