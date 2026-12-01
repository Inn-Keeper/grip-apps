import { useState } from "react";
import { t } from "@grip/core/i18n";
import { alpha, colors, shadow, font } from "../lib/tokens";
import { useAuthUserQuery } from "../profile/queries";
import { useStoriesQuery } from "../storyBank/queries";
import { useShareBoardMutation } from "./queries";
import type { AugmentedScenario, BoardSummary } from "./types";
import { ErrorText } from "../components/ErrorText";

const COPIED_RESET_MS = 1500;

const shareUrl = (token: string) => `${window.location.origin}/share/${token}`;

export function SavedBoards({
  activeBoardId,
  allScenarios,
  boards,
  onDelete,
  onLoad,
  loadingBoardId = null,
}: {
  activeBoardId: string | null;
  allScenarios: AugmentedScenario[];
  boards: BoardSummary[];
  onDelete?: (id: string) => void;
  onLoad: (board: BoardSummary) => void;
  loadingBoardId?: string | null;
}) {
  const shareMutation = useShareBoardMutation();
  const { data: stories = [] } = useStoriesQuery();
  // Demo (anonymous) users can't create public links; the database rejects it too.
  const isDemo = !!useAuthUserQuery().data?.is_anonymous;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<string | null>(null);

  const copyLink = async (board: BoardSummary) => {
    if (!board.shareToken || !board.id) return;
    setCopyErrorId(null);
    try {
      await navigator.clipboard.writeText(shareUrl(board.shareToken));
      setCopiedId(board.id);
      window.setTimeout(() => setCopiedId((current) => (current === board.id ? null : current)), COPIED_RESET_MS);
    } catch {
      setCopyErrorId(board.id);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        gap: 10,
        flexDirection: onDelete ? "row" : "column",
        overflowX: "auto",
        paddingBottom: 12,
      }}
    >
      {boards.length === 0 ? (
        <p
          style={{
            margin: 0,
            fontSize: font.size.small,
            color: colors.textFaint,
          }}
        >
          {t("board.savedEmpty")}
        </p>
      ) : (
        boards.map((board) => {
          const boardScenario = allScenarios.find((item) => item.id === board.scenarioId);
          const boardStory = board.storyId ? stories.find((item) => item.id === board.storyId) : undefined;
          const active = board.id === activeBoardId;
          return (
            <div
              key={board.id}
              style={{
                minWidth: onDelete ? 220 : 0,
                padding: "10px 12px",
                background: colors.surface,
                border: `1px solid ${active ? colors.accent : colors.borderSoft}`,
                boxShadow: shadow.card,
                borderRadius: 10,
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <span
                style={{
                  fontSize: font.size.small,
                  fontWeight: 700,
                  color: colors.textBright,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {board.title}
              </span>
              <span
                style={{
                  fontSize: font.size.label,
                  color: colors.textFaint,
                }}
              >
                {boardScenario?.name ?? board.scenarioId}{" "}
                {t("board.saved.updated", { date: new Date(board.updatedAt).toLocaleDateString() })}
              </span>
              {boardStory && (
                <span
                  style={{
                    fontSize: font.size.label,
                    color: colors.accentBright,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {t("board.saved.story", { title: boardStory.title })}
                </span>
              )}
              {copyErrorId === board.id && board.shareToken && (
                <ErrorText size="label">
                  {t("board.saved.copyFailed")} <span style={{ userSelect: "all" }}>{shareUrl(board.shareToken)}</span>
                </ErrorText>
              )}
              {shareMutation.error && shareMutation.variables?.id === board.id && (
                <ErrorText size="label">{shareMutation.error.message}</ErrorText>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                {onDelete &&
                  (board.shareToken ? (
                    <>
                      <button
                        onClick={() => copyLink(board)}
                        style={{
                          padding: "3px 10px",
                          background: "transparent",
                          border: `1px solid ${alpha(colors.success, 0.38)}`,
                          borderRadius: 6,
                          color: colors.successBright,
                          fontSize: font.size.label,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {copiedId === board.id ? t("board.linkCopied") : t("board.copyLink")}
                      </button>
                      <button
                        onClick={() => board.id && shareMutation.mutate({ id: board.id, enable: false })}
                        style={{
                          padding: "3px 10px",
                          background: "transparent",
                          border: `1px solid ${colors.borderSoft}`,
                          borderRadius: 6,
                          color: colors.textDim,
                          fontSize: font.size.label,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {t("board.unshare")}
                      </button>
                    </>
                  ) : isDemo ? (
                    <span
                      style={{
                        padding: "3px 4px",
                        color: colors.textFaint,
                        fontSize: font.size.label,
                      }}
                    >
                      {t("demo.signInToShare")}
                    </span>
                  ) : (
                    <button
                      onClick={() => board.id && shareMutation.mutate({ id: board.id, enable: true })}
                      disabled={shareMutation.isPending}
                      style={{
                        padding: "3px 10px",
                        background: "transparent",
                        border: `1px solid ${colors.borderSoft}`,
                        borderRadius: 6,
                        color: colors.textDim,
                        fontSize: font.size.label,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {t("board.share")}
                    </button>
                  ))}
                <button
                  onClick={() => onLoad(board)}
                  disabled={loadingBoardId !== null}
                  aria-busy={loadingBoardId === board.id}
                  style={{
                    padding: "3px 10px",
                    background: "transparent",
                    border: `1px solid ${alpha(colors.accent, 0.38)}`,
                    borderRadius: 6,
                    color: colors.accentBright,
                    fontSize: font.size.label,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {t(loadingBoardId === board.id ? "common.loading" : "common.load")}
                </button>
                {onDelete && (
                  <button
                    onClick={() =>
                      board.id && window.confirm(t("board.deleteMessage", { title: board.title })) && onDelete(board.id)
                    }
                    style={{
                      padding: "3px 10px",
                      background: "transparent",
                      border: `1px solid ${alpha(colors.danger, 0.31)}`,
                      borderRadius: 6,
                      color: colors.dangerBright,
                      fontSize: font.size.label,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {t("common.delete")}
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
