import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../lib/api";
import { anchorGradingStatus, gradingRefreshInterval } from "./gradingAvailability.js";
import type { BoardSummary, GradingStatus, SavedBoard, TalkGradeResult } from "./types";
import type { CustomScenario, FollowupRound } from "@grip/core/api";

export const archBoardQueryKeys = {
  gradingStatus: ["talk-grade-status"] as const,
  boards: ["arch-board-summaries"] as const,
  // Full boards (nodes + edges) for Quest scoring. Must not share the summaries key:
  // summaries lack nodes/edges, and a shared cache entry crashed Quest's evaluate().
  boardOverviews: ["arch-board-overviews"] as const,
  board: (id: string) => ["arch-board", id] as const,
  customScenarios: ["custom-scenarios"] as const,
  sprints: ["design-sprints"] as const,
};

export function useCustomScenariosQuery() {
  return useQuery({
    queryKey: archBoardQueryKeys.customScenarios,
    queryFn: api.listCustomScenarios,
  });
}

export function useSavedBoardsQuery(enabled = true) {
  return useQuery({
    queryKey: archBoardQueryKeys.boards,
    queryFn: api.listBoardSummaries,
    enabled,
  });
}

export function useLoadBoard() {
  const queryClient = useQueryClient();
  return (id: string) =>
    queryClient.fetchQuery({ queryKey: archBoardQueryKeys.board(id), queryFn: () => api.getBoard(id), staleTime: 0 });
}

export function useSaveBoardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ board, draftId, expected }: { board: SavedBoard; draftId: string | null; expected?: SavedBoard }) =>
      api.upsertBoard(board, draftId, expected),
    onSuccess: (board: SavedBoard) => {
      if (board.id) queryClient.setQueryData(archBoardQueryKeys.board(board.id), board);
      queryClient.invalidateQueries({ queryKey: archBoardQueryKeys.boardOverviews });
      queryClient.setQueryData<BoardSummary[]>(archBoardQueryKeys.boards, (current) => {
        if (!current || !board.id) return current;
        const summary: BoardSummary = {
          id: board.id,
          title: board.title,
          scenarioId: board.scenarioId,
          storyId: board.storyId ?? null,
          shareToken: board.shareToken ?? null,
          createdAt: board.createdAt ?? new Date().toISOString(),
          updatedAt: board.updatedAt ?? new Date().toISOString(),
        };
        return [summary, ...current.filter((item) => item.id !== board.id)];
      });
    },
  });
}

/** False when VITE_AI_URL is unset: the board then hides grading entirely. */
export const talkGradeEnabled = Boolean(api.talkGrade);

/**
 * Whether the grader is answering right now. The service replies from memory of
 * the last provider rate limit, so polling it spends no quota — but it only
 * knows once a request has been refused, because Google publishes no balance.
 */
export function useGradingStatusQuery() {
  return useQuery({
    queryKey: archBoardQueryKeys.gradingStatus,
    queryFn: async () =>
      anchorGradingStatus((await api.talkGrade!.getGradingStatus()) as GradingStatus) as GradingStatus,
    refetchInterval: (query) => gradingRefreshInterval(query.state.data),
    enabled: talkGradeEnabled,
    // A limit lapses on its own, so a stale "unavailable" must not stick.
    staleTime: 30_000,
  });
}

/**
 * Grades the talk track through grip-ai-api. Not cached: a grade belongs to the
 * exact text that was sent, and that text changes as the user types.
 */
export function useGradeTalkTrackMutation(onGraded: (result: TalkGradeResult) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      boardId: string;
      facts: object;
      sections: Record<string, string>;
      selfRating: number | null;
    }) => {
      const client = api.talkGrade;
      if (!client) throw new Error("talkGrade: VITE_AI_URL is not configured");
      return (await client.gradeTalkTrack(input)) as TalkGradeResult;
    },
    onSuccess: onGraded,
    onError: (error: Error & { status?: number }) => {
      // A refusal is how the service learns the limit; pick it up immediately.
      if (error?.status === 429) queryClient.invalidateQueries({ queryKey: archBoardQueryKeys.gradingStatus });
    },
  });
}

export function useShareBoardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enable }: { id: string; enable: boolean }) => api.setBoardSharing(id, enable),
    onSuccess: (token, variables) =>
      queryClient.setQueryData<BoardSummary[]>(archBoardQueryKeys.boards, (current) =>
        current?.map((item) => (item.id === variables.id ? { ...item, shareToken: token } : item)),
      ),
  });
}

export function useDeleteBoardMutation(onDeleted: (id: string) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteBoard,
    onSuccess: (_data: unknown, id: string) => {
      onDeleted(id);
      queryClient.removeQueries({ queryKey: archBoardQueryKeys.board(id) });
      queryClient.invalidateQueries({ queryKey: archBoardQueryKeys.boardOverviews });
      queryClient.setQueryData<BoardSummary[]>(archBoardQueryKeys.boards, (current) =>
        current?.filter((item) => item.id !== id),
      );
    },
  });
}

export function useSaveScenarioMutation(onSaved: (saved: { id: string }) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scenario: CustomScenario) => api.upsertCustomScenario(scenario),
    onSuccess: (saved: { id: string }) => {
      queryClient.invalidateQueries({ queryKey: archBoardQueryKeys.customScenarios });
      onSaved(saved);
    },
  });
}

export function useDeleteScenarioMutation(onDeleted: (id: string) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteCustomScenario,
    onSuccess: (_data: unknown, id: string) => {
      queryClient.invalidateQueries({ queryKey: archBoardQueryKeys.customScenarios });
      onDeleted(id);
    },
  });
}

type FollowupInput = { boardId: string; facts: object; followups: { question: string; answer: string }[] };
type FollowupGrades = { score: number; answers: { verdict: "covered" | "thin" | "missing"; gap: string }[] };

/** Grades the follow-up answers and pairs each verdict with the answer it was given for. */
export function useGradeFollowupsMutation(onGraded: (round: FollowupRound) => void) {
  return useMutation({
    mutationFn: async (input: FollowupInput): Promise<FollowupRound> => {
      const client = api.talkGrade;
      if (!client) throw new Error("talkGrade: VITE_AI_URL is not configured");
      const graded = (await client.gradeFollowups(input)) as FollowupGrades;
      return {
        score: graded.score,
        items: input.followups.map((item, i) => ({
          ...item,
          verdict: graded.answers[i]?.verdict ?? "missing",
          gap: graded.answers[i]?.gap ?? "",
        })),
      };
    },
    onSuccess: onGraded,
  });
}

export function useSprintsQuery() {
  // No retry: before migration 0035 the table is missing and retrying cannot help.
  return useQuery({ queryKey: archBoardQueryKeys.sprints, queryFn: api.listSprints, retry: false });
}

export function useAddSprintMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.addSprint,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: archBoardQueryKeys.sprints }),
  });
}
