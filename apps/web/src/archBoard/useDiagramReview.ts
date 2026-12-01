import { useMutation, useQueryClient } from "@tanstack/react-query";
import { talkGrade } from "../lib/api";
import { archBoardQueryKeys } from "./queries";
import type { DiagramFinding } from "./DiagramReview";

export function useDiagramReview() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({ snapshot }: { snapshot: object; document: number; signature: string }) => {
      if (!talkGrade) throw new Error("AI is unavailable.");
      return (await talkGrade.reviewDiagram({ snapshot, signal: AbortSignal.timeout(190_000) })) as {
        findings: DiagramFinding[];
      };
    },
    onError: (error: Error & { status?: number; retryAt?: number }) => {
      if (error.status === 429) void cache.invalidateQueries({ queryKey: archBoardQueryKeys.gradingStatus });
    },
  });
}
