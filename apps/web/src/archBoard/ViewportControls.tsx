import { t } from "@grip/core/i18n";
import styles from "./ArchBoard.module.css";
import { SlidingPill } from "./SlidingPill";
import { MAX_SCALE, MIN_SCALE } from "./viewport.js";

type Props = {
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFit: () => void;
  isFullscreen: boolean;
  /** Null where the browser has no Fullscreen API, which hides the button. */
  onToggleFullscreen: (() => void) | null;
  /** Shown above the controls, e.g. when the browser refused full screen. */
  notice?: string | null;
};

// Always-visible zoom controls, so zooming is discoverable without knowing the gestures.
export function ViewportControls({
  scale,
  onZoomIn,
  onZoomOut,
  onReset,
  onFit,
  isFullscreen,
  onToggleFullscreen,
  notice = null,
}: Props) {
  const percent = Math.round(scale * 100);
  return (
    <div
      className={styles.zoomControls}
      role="toolbar"
      aria-label={t("board.zoomControls")}
    >
      <SlidingPill />
      <button
        type="button"
        className={styles.zoomButton}
        onClick={onZoomOut}
        disabled={scale <= MIN_SCALE}
        title={`${t("board.zoomOut")} (−)`}
        aria-label={t("board.zoomOut")}
      >
        −
      </button>
      <button
        type="button"
        className={`${styles.zoomButton} ${styles.zoomPercent}`}
        onClick={onReset}
        title={t("board.zoomReset")}
        aria-label={t("board.zoomReset")}
      >
        {percent}%
      </button>
      <button
        type="button"
        className={styles.zoomButton}
        onClick={onZoomIn}
        disabled={scale >= MAX_SCALE}
        title={`${t("board.zoomIn")} (+)`}
        aria-label={t("board.zoomIn")}
      >
        +
      </button>
      <button
        type="button"
        className={styles.zoomButton}
        onClick={onFit}
        title={`${t("board.fitHint")} (0)`}
      >
        {t("board.fit")}
      </button>
      {onToggleFullscreen && (
        <button
          type="button"
          className={styles.zoomButton}
          onClick={onToggleFullscreen}
          title={isFullscreen ? t("board.exitFullscreenHint") : t("board.fullscreenHint")}
          aria-pressed={isFullscreen}
        >
          {isFullscreen ? t("board.exitFullscreen") : t("board.fullscreen")}
        </button>
      )}
      {/* Always mounted so screen readers announce the notice when it appears. */}
      <p
        role="status"
        className={styles.zoomNotice}
      >
        {notice}
      </p>
    </div>
  );
}
