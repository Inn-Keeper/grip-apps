import type React from "react";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import styles from "./ArchBoard.module.css";
import { cornerButton, type ConnectSide } from "./boardControls";

type PointerHandler = (e: React.PointerEvent) => void;
export type ConnectHandlers = { start: PointerHandler; move: PointerHandler; finish: PointerHandler };

type HandleProps = {
  side: ConnectSide;
  // The node's current size: each circle sits on the middle of its side.
  size: { w: number; h: number };
  color: string | undefined;
  name: string;
  isSource: boolean;
  connect: ConnectHandlers;
  onActivate: () => void;
};

// A side circle: drag from it to draw a graded arrow; Enter or Space connects from the keyboard.
// Only the left and right circles are tab stops: four per node would bury the board in Tab presses,
// and they all start the same connection.
// Mouse: a small target that barely reaches into the node, so grabbing near the edge moves the node.
// Touch keeps a finger-sized target centred on the edge.
const coarsePointer = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const HIT = coarsePointer ? 32 : 22;
// How far the target sits outside the node's edge (the rest of it overlaps the node).
const OUTSIDE = coarsePointer ? 16 : 18;
const DOT = coarsePointer ? 18 : 10;

export function ConnectHandle({ side, size, color, name, isSource, connect, onActivate }: HandleProps) {
  const vertical = side === "top" || side === "bottom";
  return (
    <button
      className={styles.handle}
      data-side={side}
      onPointerDown={(ev) => { ev.stopPropagation(); connect.start(ev); }}
      onPointerMove={(ev) => { ev.stopPropagation(); connect.move(ev); }}
      onPointerUp={(ev) => { ev.stopPropagation(); connect.finish(ev); }}
      // detail 0: a keyboard press; mouse and touch connect by dragging.
      onClick={(ev) => { ev.stopPropagation(); if (ev.detail === 0) onActivate(); }}
      aria-label={isSource ? t("board.cancelConnectFrom", { name }) : t("board.connectFrom", { name })}
      title={isSource ? t("board.cancelConnect") : t("board.connectTitle")}
      tabIndex={vertical ? -1 : undefined}
      style={{
        position: "absolute",
        [side]: -OUTSIDE,
        ...(vertical ? { left: size.w / 2 - HIT / 2 } : { top: size.h / 2 - HIT / 2 }),
        width: HIT,
        height: HIT,
        ["--dot-inset" as string]: `${(HIT - DOT) / 2}px`,
        // The stem runs from the dot's centre back to the node's edge.
        ["--stem" as string]: `${OUTSIDE - HIT / 2 + 1}px`,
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
      onClick={(ev) => { ev.stopPropagation(); onRemove(); }}
      title={t("board.remove")}
      aria-label={t("board.remove")}
      className={styles.corner}
      style={{
        ...cornerButton,
        top: -12,
        background: colors.borderSoft
      }}
    >
      <BrandIcon name="close" color={colors.textDim} size={10} />
    </button>
  );
}
