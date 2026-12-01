import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { t } from "@grip/core/i18n";
import { Tip } from "./Tip";
import styles from "./ArchBoard.module.css";

const MARGIN = 12;
// Keeps the header on the canvas so the panel can always be dragged back.
const HEADER_REACH = 48;
const KEY_STEP = 20;
const SHIFT_KEY_STEP = 80;

// A panel over the fullscreen canvas, moved by its grip with a pointer or the arrow keys.
// ponytail: position lives in memory and resets each fullscreen; persist it if people miss it.
export function FloatingPanel({
  label,
  onClose,
  children,
  minimize = false,
  focusOnOpen = false,
  hidden = false,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  minimize?: boolean;
  focusOnOpen?: boolean;
  hidden?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusOnOpen && !hidden) gripRef.current?.focus();
  }, [focusOnOpen, hidden]);
  const [pos, setPos] = useState({ x: MARGIN, y: 64 });
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  // The canvas pans on wheel with a native listener; stop it here so the panel scrolls instead.
  useEffect(() => {
    const el = ref.current;
    const stop = (event: WheelEvent) => event.stopPropagation();
    el?.addEventListener("wheel", stop);
    return () => el?.removeEventListener("wheel", stop);
  }, []);

  const moveTo = (x: number, y: number) => {
    const el = ref.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return;
    setPos({
      x: Math.min(Math.max(x, 0), Math.max(parent.clientWidth - el.offsetWidth, 0)),
      y: Math.min(Math.max(y, 0), Math.max(parent.clientHeight - HEADER_REACH, 0)),
    });
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { dx: event.clientX - pos.x, dy: event.clientY - pos.y };
  };
  const onPointerMove = (event: PointerEvent) => {
    if (drag.current) moveTo(event.clientX - drag.current.dx, event.clientY - drag.current.dy);
  };
  const onPointerEnd = () => {
    drag.current = null;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? SHIFT_KEY_STEP : KEY_STEP;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    moveTo(pos.x + move[0], pos.y + move[1]);
  };

  return (
    <div
      ref={ref}
      hidden={hidden}
      className={styles.floatingPanel}
      role="dialog"
      aria-label={label}
      style={{
        left: pos.x,
        top: pos.y,
        maxHeight: `calc(100% - ${pos.y + MARGIN}px)`,
      }}
    >
      <div className={styles.floatingHeader}>
        <button
          type="button"
          ref={gripRef}
          className={styles.floatingGrip}
          aria-label={t("board.floatingMove", { label })}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          <span aria-hidden="true">⠿</span>
          {label}
          <Tip
            label={t("board.floatingMoveHint")}
            align="start"
          />
        </button>
        <button
          type="button"
          className={styles.zoomButton}
          onClick={onClose}
          aria-label={t(minimize ? "board.floatingMinimize" : "board.floatingClose", { label })}
        >
          {minimize ? "−" : "×"}
        </button>
      </div>
      <div className={styles.floatingBody}>{children}</div>
    </div>
  );
}
