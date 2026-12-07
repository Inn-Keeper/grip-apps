// Saved Arch Boards and their public share links.
import type { BoardEdge, BoardNode } from "../arch.js";
import type { BoardOverview, BoardSummary, SavedBoard, SharedBoard } from "../api";
import { normalizeTalkTrack } from "../talkTrack.js";
import { parseAssessment } from "../gradeState.js";
import { fail, type Db, type Tables, type TablesInsert } from "./shared";
import type { Json } from "../database.types";

// Everything the UI maps; user_id stays server-side.
const BOARD_COLUMNS =
  "id,title,scenario_id,story_id,brief,nodes,edges,talk_track,talk_grade,talk_assessment,share_token,created_at,updated_at";
type BoardRow = Omit<Tables<"arch_boards">, "user_id">;
type BoardSummaryRow = Pick<
  BoardRow,
  "id" | "title" | "scenario_id" | "story_id" | "share_token" | "created_at" | "updated_at"
>;

// nodes/edges are jsonb; the board editor owns their shape.
const asNodes = (json: unknown) => (json ?? []) as BoardNode[];
const asEdges = (json: unknown) => (json ?? []) as BoardEdge[];

// Postgres jsonb may return object fields in a different order than the editor.
function snapshotKey(value: unknown): string {
  return JSON.stringify(value, (_, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  );
}

export class BoardSaveConflictError extends Error {
  constructor() {
    super("The saved board has changed.");
    this.name = "BoardSaveConflictError";
  }
}

export function boardsApi(supabase: Db) {
  const boardToUi = (r: BoardRow): SavedBoard => ({
    id: r.id,
    title: r.title,
    scenarioId: r.scenario_id,
    storyId: r.story_id ?? null,
    brief: r.brief ?? "",
    nodes: asNodes(r.nodes),
    edges: asEdges(r.edges),
    talkTrack: normalizeTalkTrack(r.talk_track),
    talkGrade: Number.isFinite(r.talk_grade) ? r.talk_grade : null,
    talkAssessment: parseAssessment(r.talk_assessment),
    shareToken: r.share_token ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });

  const boardToDb = (b: SavedBoard) =>
    ({
      title: b.title,
      scenario_id: b.scenarioId,
      nodes: b.nodes ?? [],
      edges: b.edges ?? [],
      talk_track: normalizeTalkTrack(b.talkTrack),
      talk_grade:
        typeof b.talkGrade === "number" && Number.isFinite(b.talkGrade) && b.talkGrade >= 0 && b.talkGrade <= 100
          ? Math.round(b.talkGrade)
          : null,
      ...(b.talkAssessment !== undefined && { talk_assessment: (parseAssessment(b.talkAssessment) ?? null) as Json }),
      // Only when the caller knows about the link, so clients without it (mobile) don't clear it.
      ...(b.storyId !== undefined && { story_id: b.storyId || null }),
      ...(b.brief !== undefined && { brief: b.brief.trim() || null }),
    }) satisfies TablesInsert<"arch_boards">;

  const boardSummaryToUi = (r: BoardSummaryRow): BoardSummary => ({
    id: r.id,
    title: r.title,
    scenarioId: r.scenario_id,
    storyId: r.story_id ?? null,
    shareToken: r.share_token ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });

  async function listBoardSummaries(): Promise<BoardSummary[]> {
    const { data, error } = await supabase
      .from("arch_boards")
      .select("id,title,scenario_id,story_id,share_token,created_at,updated_at")
      .order("updated_at", { ascending: false });
    if (error) fail(error);
    return data.map(boardSummaryToUi);
  }

  async function getBoard(id: string): Promise<SavedBoard> {
    const { data, error } = await supabase.from("arch_boards").select(BOARD_COLUMNS).eq("id", id).single();
    if (error) fail(error);
    return boardToUi(data);
  }

  async function listBoards(): Promise<SavedBoard[]> {
    const { data, error } = await supabase
      .from("arch_boards")
      .select(BOARD_COLUMNS)
      .order("updated_at", { ascending: false });
    if (error) fail(error);
    return data.map(boardToUi);
  }

  /** Newest first, without talk tracks or share links: for readiness scores and story links. */
  async function listBoardOverviews(): Promise<BoardOverview[]> {
    const { data, error } = await supabase
      .from("arch_boards")
      .select("id,title,scenario_id,story_id,nodes,edges,talk_grade,updated_at")
      .order("updated_at", { ascending: false });
    if (error) fail(error);
    return data.map((r) => ({
      id: r.id,
      title: r.title,
      scenarioId: r.scenario_id,
      storyId: r.story_id,
      nodes: asNodes(r.nodes),
      edges: asEdges(r.edges),
      talkGrade: r.talk_grade,
      updatedAt: r.updated_at,
    }));
  }

  async function upsertBoard(
    board: SavedBoard,
    draftId: string | null = null,
    expected?: SavedBoard,
  ): Promise<SavedBoard> {
    const row = boardToDb(board);
    if (board.id && expected) {
      const id = board.id;
      const updateAt = async (version: string) => {
        const { data, error } = await supabase
          .from("arch_boards")
          .update(row)
          .eq("id", id)
          .eq("updated_at", version)
          .select(BOARD_COLUMNS)
          .maybeSingle();
        if (error) fail(error);
        return data;
      };
      if (!expected.updatedAt || expected.id !== id) throw new BoardSaveConflictError();

      const saved = await updateAt(expected.updatedAt);
      if (saved) return boardToUi(saved);

      // Sharing can bump updated_at without changing the editable snapshot.
      const { data: latest, error } = await supabase
        .from("arch_boards")
        .select(BOARD_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (error) fail(error);
      const current = latest && boardToUi(latest);
      const currentKey = current && snapshotKey(boardToDb(current));
      // A reload can interrupt the acknowledgement after the database commits.
      if (current && currentKey === snapshotKey(row)) return current;
      if (latest && currentKey === snapshotKey(boardToDb(expected))) {
        const retry = await updateAt(latest.updated_at);
        if (retry) return boardToUi(retry);
      }
      throw new BoardSaveConflictError();
    }

    const insertRow: TablesInsert<"arch_boards"> = draftId ? { ...row, id: draftId } : row;
    const q = board.id
      ? supabase.from("arch_boards").update(row).eq("id", board.id)
      : supabase.from("arch_boards").insert(insertRow);
    const { data, error } = await q.select(BOARD_COLUMNS).single();
    if (!board.id && draftId && error?.code === "23505") {
      // An interrupted first save may already have created this ID.
      const { data: existing, error: readError } = await supabase
        .from("arch_boards")
        .select(BOARD_COLUMNS)
        .eq("id", draftId)
        .maybeSingle();
      if (readError) fail(readError);
      if (existing) {
        const current = boardToUi(existing);
        if (snapshotKey(boardToDb(current)) === snapshotKey(row)) return current;
        throw new BoardSaveConflictError();
      }
    }
    if (error) fail(error);
    return boardToUi(data);
  }

  async function deleteBoard(id: string): Promise<void> {
    const { error } = await supabase.from("arch_boards").delete().eq("id", id);
    if (error) fail(error);
  }

  /** Enables or revokes a board's public share link; returns the token when enabled, null when revoked. */
  async function setBoardSharing(id: string, enable: boolean): Promise<string | null> {
    const { data, error } = await supabase.rpc("set_board_sharing", { board_id: id, enable });
    if (error) fail(error);
    return data ?? null;
  }

  /** Reads a shared board by its token. Works signed out (token-scoped RPC, no open select policy on arch_boards). */
  async function getSharedBoard(token: string): Promise<SharedBoard | null> {
    const { data, error } = await supabase.rpc("get_shared_board", { token });
    if (error) fail(error);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return {
      title: row.title,
      scenarioId: row.scenario_id,
      nodes: asNodes(row.nodes),
      edges: asEdges(row.edges),
      updatedAt: row.updated_at,
    };
  }

  return {
    listBoards,
    listBoardSummaries,
    listBoardOverviews,
    getBoard,
    upsertBoard,
    deleteBoard,
    setBoardSharing,
    getSharedBoard,
  };
}
