export type Level =
  | "HIGH"
  | "MEDIUM"
  | "LOW"
  | "MATERIALIZED"
  | "PENDING"
  | "EXCLUDED";
export interface User {
  username: string;
  name: string;
  role: "ADMIN" | "COORDINATOR" | "TUTOR";
  tutorId: number | null;
}
export interface Snapshot {
  week: number;
  probability: number;
  academic: number;
  disengagement: number;
  economic: number;
  institutional: number;
  trajectory: number;
}
export interface Student {
  id: number;
  code: string;
  name: string;
  email: string;
  faculty: string;
  program: string;
  cycle: number;
  optedOut: boolean;
  materialized: boolean;
  history: Snapshot[];
  level: Level;
  qualityPassed: boolean;
}
export interface Alert {
  id: number;
  studentId: number;
  level: Level;
  status: "QUEUED" | "ACTIVE" | "CLOSED";
  humanReview: boolean;
  dimension: string;
  action: string;
  createdAt: string;
  dueAt: string;
}
export interface Tutor {
  id: number;
  name: string;
  faculty: string;
  capacity: number;
  activeCases: number;
}
export interface Intervention {
  id: number;
  alertId: number;
  studentId: number;
  tutorId: number;
  action: string;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "REFERRED";
  note: string;
  createdAt: string;
  updatedAt: string;
}
export interface AuditEvent {
  id: number;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}
export interface Workspace {
  user: User;
  students: Student[];
  alerts: Alert[];
  tutors: Tutor[];
  interventions: Intervention[];
  audit: AuditEvent[];
  demo: boolean;
}
export type Page =
  | "assistant"
  | "demo"
  | "dashboard"
  | "students"
  | "alerts"
  | "interventions"
  | "tutors"
  | "model"
  | "governance";

export type DimensionKey =
  | "academic"
  | "disengagement"
  | "economic"
  | "institutional"
  | "trajectory";
export interface SignalReview {
  id: number;
  week: number;
  dimension: DimensionKey;
  status: "CONFIRMED" | "QUESTIONED";
  note: string;
  actor: string;
  createdAt: string;
}
export interface ExplanationFactor {
  key: DimensionKey;
  label: string;
  value: number;
  referenceValue: number;
  contribution: number;
  source: string;
  evidence: string;
  review: SignalReview | null;
}
export interface FactorChange {
  key: DimensionKey;
  label: string;
  previousValue: number;
  currentValue: number;
  contributionChange: number;
}
export interface CutChange {
  previousWeek: number;
  week: number;
  comparable: boolean;
  previousProbability: number;
  probability: number;
  difference: number | null;
  summary: string;
  factors: FactorChange[];
}
export interface Explanation {
  available: boolean;
  modelVersion: string;
  method: string;
  week: number | null;
  probability: number | null;
  referenceProbability: number;
  referenceValue: number;
  summary: string;
  protocolSummary: string;
  pendingReviews: number;
  canReview: boolean;
  factors: ExplanationFactor[];
  changes: CutChange[];
  reviews: SignalReview[];
}
export interface Scenario {
  week: number;
  modelVersion: string;
  recordedProbability: number;
  hypotheticalProbability: number;
  difference: number;
  recordedLevel: Level;
  hypotheticalLevel: Level;
  factors: FactorChange[];
  scope: string;
}
export type AssistantTask =
  | "brief"
  | "plan"
  | "contact"
  | "quality"
  | "changes";
export interface AssignmentDraft {
  action: string;
  note: string;
}
export interface AssistantResponse {
  intent: string;
  title: string;
  summary: string;
  observations: string[];
  plan: { when: string; title: string; detail: string; owner: string }[];
  contactDraft: string;
  questions: string[];
  evidence: { label: string; detail: string; source: string }[];
  method: string;
  scope: string;
  suggestedAction: string;
  suggestedNote: string;
}
