import type React from "react";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import styles from "./ArchBoard.module.css";
import { cornerButton, type ConnectSide } from "./boardControls";

type PointerHandler = (e: React.PointerEvent) => void;
export type ConnectHandlers = {
  start: (e: React.PointerEvent, side: ConnectSide) => void;
  move: PointerHandler;
  finish: PointerHandler;
};

type HandleProps = {
  side: ConnectSide;
  // The node's current size: each circle sits on the middle of its side.
  size: { w: number; h: number };
  color: string | undefined;
  name: string;
  isSource: boolean;
  /** A connection already uses this side: the ring stays filled. */
  connected?: boolean;
  connect: ConnectHandlers;
  onActivate: () => void;
};

// A side circle: drag from it to draw a graded arrow; Enter or Space connects from the keyboard.
// Only the left and right circles are tab stops: four per node would bury the board in Tab presses,
// and they all start the same connection.
// A hollow ring centred on the node's border. With a mouse the press target leans outward, so grabbing
// near the edge moves the node; touch keeps a finger-sized target centred on the edge.
const coarsePointer = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const HIT = coarsePointer ? 32 : 22;
// How far the target sits outside the node's edge (the rest of it overlaps the node).
const OUTSIDE = coarsePointer ? 16 : 16;
const DOT = coarsePointer ? 16 : 10;
/** The ring's outer radius on the board: connections start and end here so they meet the ring. */
export const RING_RADIUS = DOT / 2;
// Where the border (the ring's centre) falls inside the target, measured from the node side.
const EDGE_IN_TARGET = HIT - OUTSIDE;

export function ConnectHandle({
  side,
  size,
  color,
  name,
  isSource,
  connected = false,
  connect,
  onActivate,
}: HandleProps) {
  const vertical = side === "top" || side === "bottom";
  return (
    <button
      className={styles.handle}
      data-connected={connected || undefined}
      onPointerDown={(ev) => {
        ev.stopPropagation();
        connect.start(ev, side);
      }}
      onPointerMove={(ev) => {
        ev.stopPropagation();
        connect.move(ev);
      }}
      onPointerUp={(ev) => {
        ev.stopPropagation();
        connect.finish(ev);
      }}
      // detail 0: a keyboard press; mouse and touch connect by dragging.
      onClick={(ev) => {
        ev.stopPropagation();
        if (ev.detail === 0) onActivate();
      }}
      aria-label={isSource ? t("board.cancelConnectFrom", { name }) : t("board.connectFrom", { name })}
      title={isSource ? t("board.cancelConnect") : t("board.connectTitle")}
      tabIndex={vertical ? -1 : undefined}
      style={{
        position: "absolute",
        [side]: -OUTSIDE,
        ...(vertical ? { left: size.w / 2 - HIT / 2 } : { top: size.h / 2 - HIT / 2 }),
        width: HIT,
        height: HIT,
        ["--dot" as string]: `${DOT}px`,
        ["--ring-x" as string]: `${side === "right" ? EDGE_IN_TARGET : side === "left" ? OUTSIDE : HIT / 2}px`,
        ["--ring-y" as string]: `${side === "bottom" ? EDGE_IN_TARGET : side === "top" ? OUTSIDE : HIT / 2}px`,
        borderRadius: "50%",
        border: "none",
        background: "transparent",
        ["--node-color" as string]: color,
        cursor: "crosshair",
        padding: 0,
      }}
    />
  );
}

export function RemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button
      onPointerDown={(ev) => ev.stopPropagation()}
      onClick={(ev) => {
        ev.stopPropagation();
        onRemove();
      }}
      title={t("board.remove")}
      aria-label={t("board.remove")}
      className={styles.corner}
      style={{
        ...cornerButton,
        top: -12,
        background: colors.borderSoft,
      }}
    >
      <BrandIcon
        name="close"
        color={colors.textDim}
        size={10}
      />
    </button>
  );
}
