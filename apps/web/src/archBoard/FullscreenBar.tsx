import type { RefObject } from "react";
import { formatClock } from "@grip/core/designTimer";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import { ErrorText } from "../components/ErrorText";
import { Tip } from "./Tip";
import { MOD } from "./boardControls";
import styles from "./ArchBoard.module.css";
import { SaveButton } from "./SaveButton";
import { SlidingPill } from "./SlidingPill";
import type { DesignRound } from "./useDesignRound";
import type { RailAction } from "./WorkflowSteps";

type Props = {
  status: { text: string; dirty: boolean; saving: boolean };
  save: { pending: boolean; onSave: () => void; error: string | null };
  load: { open: boolean; onToggle: () => void; triggerRef: RefObject<HTMLButtonElement | null> };
  history: { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };
  /** The running round or sprint, or null when no clock was started. */
  round: DesignRound | null;
  /** Ends a running sprint; null when there is none to end. */
  onFinishSprint: (() => void) | null;
  action: RailAction | null;
  primary: Omit<RailAction, "highlight"> | null;
  /** Shows or hides the floating talk track. */
  talk: { open: boolean; onToggle: () => void; restoreRef: RefObject<HTMLButtonElement | null> };
};

// Fullscreen is for drawing: this strip carries only what drawing needs from the page
// outside it (save, undo, the clock and the step's action).
export function FullscreenBar({ status, save, load, history, round, onFinishSprint, action, primary, talk }: Props) {
  return (
    <div
      className={`${styles.toolBar} ${styles.fullscreenBar}`}
      role="toolbar"
      aria-label={t("board.fullscreenBar")}
    >
      <SlidingPill />
      <SaveButton
        className={styles.zoomButton}
        status={status}
        save={save}
      />
      <button
        type="button"
        className={styles.zoomButton}
        ref={load.triggerRef}
        onClick={load.onToggle}
        aria-expanded={load.open}
        aria-haspopup="dialog"
      >
        <BrandIcon
          name="board"
          color="currentColor"
          size={13}
        />
        {t("board.loadBoard")}
      </button>
      <button
        type="button"
        className={styles.zoomButton}
        onClick={history.onUndo}
        disabled={!history.canUndo}
      >
        <BrandIcon
          name="undo"
          color="currentColor"
          size={13}
        />
        {t("board.undo")}
        <Tip
          label={t("board.undo")}
          keys={`${MOD} Z`}
        />
      </button>
      <button
        type="button"
        className={styles.zoomButton}
        onClick={history.onRedo}
        disabled={!history.canRedo}
      >
        <BrandIcon
          name="redo"
          color="currentColor"
          size={13}
        />
        {t("board.redo")}
        <Tip
          label={t("board.redo")}
          keys={`${MOD} Shift Z`}
        />
      </button>
      {round && (
        <span
          className={styles.fullscreenClock}
          style={{ color: round.overrun ? colors.dangerBright : colors.textBright }}
        >
          {round.overrun ? formatClock(-round.overrunMs) : formatClock(round.remainingMs)}
          <span className={styles.fullscreenPhase}>{round.overrun ? t("timer.overtime") : round.phase.label}</span>
        </span>
      )}
      {onFinishSprint && (
        <button
          type="button"
          className={styles.zoomButton}
          onClick={onFinishSprint}
        >
          <BrandIcon
            name="done"
            color="currentColor"
            size={13}
          />
          {t("sprint.finish")}
        </button>
      )}
      <button
        type="button"
        className={styles.zoomButton}
        ref={talk.restoreRef}
        onClick={talk.onToggle}
        aria-expanded={talk.open}
        aria-label={t(talk.open ? "board.floatingMinimize" : "board.floatingRestore", { label: t("talk.title") })}
      >
        <BrandIcon
          name="spark"
          color={talk.open ? colors.accentBright : colors.textDim}
          size={13}
        />
        {t("talk.title")}
      </button>
      {action && (
        <button
          type="button"
          className={styles.zoomButton}
          onClick={action.onClick}
          disabled={action.disabled}
        >
          <BrandIcon
            name={action.icon}
            size={13}
          />
          {action.label}
        </button>
      )}
      {primary && (
        <button
          type="button"
          className={styles.fullscreenAction}
          onClick={primary.onClick}
          disabled={primary.disabled}
          style={{
            background: colors.accent,
            color: colors.onAccent,
          }}
        >
          <BrandIcon
            name={primary.icon}
            color={colors.onAccent}
            size={13}
          />
          {primary.label}
        </button>
      )}
      {save.error && (
        <div className={styles.fullscreenSaveError}>
          <ErrorText>{save.error}</ErrorText>
        </div>
      )}
    </div>
  );
}
