import type { FreeStyle } from "@grip/core/arch";
import type { TalkAssessment } from "@grip/core/api";

export type BoardNode = {
  id: string;
  type: string;
  x: number;
  y: number;
  partitionKey?: string;
  replicas?: number;
  label?: string;
  shape?: "rect" | "diamond" | "ellipse" | "note";
  w?: number;
  h?: number;
  x2?: number;
  y2?: number;
  style?: FreeStyle;
};
/** Where a connection meets a node: a side, and how far along it (0..1; 0.5 is the side's standard ring). */
export type Port = { side: "top" | "right" | "bottom" | "left"; t: number };
export type BoardEdge = {
  id: string;
  from: string;
  to: string;
  mode?: "sync" | "async";
  protocol?: string;
  /** Saved ends of connections drawn since ports existed; older ones use the facing standard rings. */
  fromPort?: Port;
  toPort?: Port;
};
export type ConnectDrag = { from: string; x: number; y: number; moved: boolean; fromSide?: Port["side"] };
export type DragRef = {
  id: string;
  dx: number;
  dy: number;
  moved: boolean;
  /** Set when the dragged node belongs to a multi-selection: the whole group moves from these starts. */
  group?: { start: { x: number; y: number }; nodes: BoardNode[] };
};

export type ScenarioScale = {
  dau: number;
  actionsPerUserPerDay: number;
  writesPerUserPerDay: number;
  payloadKb: number;
  retentionDays: number;
};

export type AugmentedScenario = {
  id: string;
  name: string;
  brief: string;
  scale?: ScenarioScale;
  pushback?: string;
  checks: object[];
  warnings?: object[];
  category?: string;
  custom?: boolean;
};

export type TalkTrackData = { sections: Record<string, string>; rating: number | null };

/** What grip-ai-api returns from /api/v1/ai/status. */
export type GradingStatus = {
  grading: "available" | "unavailable";
  /** Which provider receives the text; named at the first-run consent point. */
  provider?: "gemini" | "ollama";
  code?: string;
  message?: string;
  /** Seconds until the provider limit lapses. */
  retry_after?: number;
  /** Client deadline, anchored when the status is fetched. */
  retryAt?: number | null;
};

/** What grip-ai-api returns from /api/v1/ai/grade-talk-track. */
export type { TalkAssessment, TalkGradeResult } from "@grip/core/api";

export type SavedBoard = {
  id?: string;
  title: string;
  scenarioId: string;
  storyId?: string | null;
  // A free board's own brief; empty on scenario boards.
  brief?: string;
  nodes: BoardNode[];
  edges: BoardEdge[];
  talkTrack?: TalkTrackData;
  talkGrade?: number | null;
  talkAssessment?: TalkAssessment | null;
  shareToken?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type BoardSummary = Pick<SavedBoard, "id" | "title" | "scenarioId" | "storyId" | "shareToken"> & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

/** One finished skeleton sprint: time to a full diagram and the checks it covered. */
export type SprintResult = { seconds: number; ranOut: boolean; hit: number; total: number; missed: string[] };
