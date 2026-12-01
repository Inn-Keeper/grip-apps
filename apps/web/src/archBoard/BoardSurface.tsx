import type React from "react";
import type { ReactNode, RefObject } from "react";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { WORLD } from "./constants";
import styles from "./ArchBoard.module.css";

type Props = {
  canvasRef: RefObject<HTMLDivElement | null>;
  view: { x: number; y: number; scale: number };
  fullscreen: boolean;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  // Every click on the canvas; onSurface is true for bare board (not a node or arrow).
  onCanvasClick: (onSurface: boolean, e: React.MouseEvent) => void;
  onCanvasDoubleClick: (onSurface: boolean, e: React.MouseEvent) => void;
  // The Text tool is armed: the board shows a text cursor.
  textTool: boolean;
  // Painted under the board, so elements dragged over it cover it.
  backdrop?: ReactNode;
  controls: ReactNode;
  children: ReactNode;
};

// The pannable, zoomable board: a plain sunken plane with the world layer inside it.
export function BoardSurface({
  canvasRef,
  view,
  fullscreen,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onCanvasClick,
  onCanvasDoubleClick,
  textTool,
  controls,
  children,
  backdrop,
}: Props) {
  return (
    <div
      ref={canvasRef}
      className={styles.canvas}
      data-board-surface="true"
      tabIndex={0}
      aria-label={t("board.canvasLabel")}
      // Focus from a click stays unringed even after a shortcut key; Tab focus keeps the ring.
      onPointerDownCapture={(e) => {
        e.currentTarget.dataset.pointerFocus = "true";
      }}
      onBlur={(e) => {
        if (e.currentTarget === e.target) delete e.currentTarget.dataset.pointerFocus;
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      data-tool={textTool ? "text" : undefined}
      onClick={(e) => onCanvasClick((e.target as HTMLElement).dataset.boardSurface === "true", e)}
      onDoubleClick={(e) => onCanvasDoubleClick((e.target as HTMLElement).dataset.boardSurface === "true", e)}
      // The canvas clips but can still be scrolled by the browser to reveal focused or typed text,
      // which shifts the board and its toolbars; panning is the view's job, so pin it.
      onScroll={(e) => {
        e.currentTarget.scrollLeft = 0;
        e.currentTarget.scrollTop = 0;
      }}
      style={{
        position: "relative",
        minWidth: 0,
        // Leave room for the journey and document controls; the canvas eats swipes,
        // so the surrounding page must remain reachable on short screens.
        height: fullscreen ? "100%" : "var(--board-canvas-height)",
        minHeight: fullscreen ? 0 : 220,
        background: colors.bgDeep,
        border: `1px solid ${colors.borderSoft}`,
        borderRadius: 14,
        overflow: "hidden",
        touchAction: "none",
      }}
    >
      {backdrop}
      <div
        data-board-surface="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WORLD.width,
          height: WORLD.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          transformOrigin: "0 0",
        }}
      >
        {children}
      </div>
      {controls}
    </div>
  );
}
