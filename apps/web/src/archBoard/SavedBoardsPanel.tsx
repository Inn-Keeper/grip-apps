import { t } from "@grip/core/i18n";
import { colors, font } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import { SavedBoards } from "./SavedBoards";
import styles from "./ArchBoard.module.css";
import type { AugmentedScenario, BoardSummary } from "./types";
import { ErrorText } from "../components/ErrorText";

type ContentProps = {
  boards: BoardSummary[];
  loading: boolean;
  loadingBoardId: string | null;
  loadError: string | null;
  error: Error | null;
  onRetry: () => void;
  activeBoardId: string | null;
  allScenarios: AugmentedScenario[];
  onLoad: (board: BoardSummary) => void;
  onDelete?: (id: string) => void;
  deleteError?: Error | null;
};

export function SavedBoardsPanel({
  open,
  onToggle,
  ...content
}: ContentProps & {
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  return (
    <details
      className={styles.savedBoards}
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className={styles.savedSummary}>
        <BrandIcon
          name="story"
          color={colors.accentBright}
          size={16}
        />
        <span style={{ flex: 1 }}>{t("board.savedBoards")}</span>
        {!content.loading && (
          <span
            style={{
              color: colors.textFaint,
              fontSize: font.size.small,
            }}
          >
            {content.boards.length}
          </span>
        )}
      </summary>
      <SavedBoardsContent {...content} />
    </details>
  );
}

export function SavedBoardsContent({ loading, error, onRetry, loadError, deleteError, ...list }: ContentProps) {
  return (
    <div style={{ padding: list.onDelete ? "0 14px 14px" : "12px 14px 0" }}>
      {loading ? (
        <p
          style={{
            margin: 0,
            color: colors.textFaint,
            fontSize: font.size.small,
          }}
        >
          {t("board.boardsLoading")}
        </p>
      ) : error ? (
        <ErrorText>
          {t("board.boardsError", { message: error.message })}{" "}
          <button
            type="button"
            className={styles.toolbarButton}
            onClick={onRetry}
          >
            {t("board.retry")}
          </button>
        </ErrorText>
      ) : (
        <SavedBoards {...list} />
      )}
      {loadError && <ErrorText margin="0 0 10px">{loadError}</ErrorText>}
      {deleteError && (
        <ErrorText margin="10px 0 0">{t("board.deleteFailed", { message: deleteError.message })}</ErrorText>
      )}
    </div>
  );
}
