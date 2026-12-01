import type React from "react";
import { useState } from "react";
import {
  FILL_ALPHA,
  MIN_CARD,
  STATEFUL_TYPES,
  TEXT_FONT_TOKEN,
  TYPE_COLORS,
  nodeLabel,
  nodeSize,
  resizeRect,
  styleOf,
  textDecorationOf,
} from "@grip/core/arch";
import { t } from "@grip/core/i18n";
import { alpha, colors, font, shadow } from "../lib/tokens";
import { nodeIconName } from "../components/brandIconNames";
import { BrandIcon } from "../components/BrandIcon";
import { NODE_H, NODE_W } from "./constants";
import styles from "./ArchBoard.module.css";
import { CONNECT_SIDES, cornerButton, nudgeFromKey, resizeFromKey, type Rect } from "./boardControls";
import { ResizeHandles } from "./ResizeHandles";
import { ConnectHandle, RemoveButton, type ConnectHandlers } from "./nodeControls";
import type { BoardNode } from "./types";

const NO_SIDES: ReadonlySet<string> = new Set();

type PointerHandler = (e: React.PointerEvent) => void;

type Props = {
  node: BoardNode;
  selected: boolean;
  isSource: boolean;
  inspecting: boolean;
  highlighted?: boolean;
  drag: { down: PointerHandler; move: PointerHandler; up: PointerHandler };
  // Dragging from a side handle draws an arrow.
  connect: ConnectHandlers;
  onActivate: () => void;
  onNudge: (dx: number, dy: number) => void;
  onRemove: () => void;
  onToggleInspect: () => void;
  toBoard: (e: React.PointerEvent) => { x: number; y: number } | null;
  onResize: (rect: Rect) => void;
  // Focus picks the node, which shows its resize handles.
  onSelect: () => void;
  /** Sides that already carry a connection; their rings stay filled. */
  connectedSides?: ReadonlySet<string>;
};

// One built-in component on the canvas: drag to move, drag a handle or press Enter to connect, arrows to nudge,
// and drag a corner handle or Alt+arrows to resize. The border, icon and faint tint keep the type colour (node identity);
// fill and label follow the style panel. Neither size nor style changes the grade.
// Free shapes are BoardShape, free text is BoardTextNote.
export function BoardNodeCard({
  node: n,
  selected,
  isSource,
  inspecting,
  highlighted = false,
  drag,
  connect,
  onActivate,
  onNudge,
  onRemove,
  onToggleInspect,
  toBoard,
  onResize,
  onSelect,
  connectedSides = NO_SIDES,
}: Props) {
  const name = nodeLabel(n);
  const color = TYPE_COLORS[n.type] ?? colors.textDim;
  const size = nodeSize(n, { width: NODE_W, height: NODE_H });
  const [draft, setDraft] = useState<Rect | null>(null);
  const rect = draft ?? { x: n.x, y: n.y, w: size.width, h: size.height };
  const handle = { size: { w: rect.w, h: rect.h }, color, name, isSource, connect, onActivate };
  const style = styleOf(n);

  return (
    <div
      className={styles.node}
      data-node-id={n.id}
      data-feedback={highlighted || undefined}
      onPointerDown={drag.down}
      onPointerMove={drag.move}
      onPointerUp={drag.up}
      tabIndex={0}
      role="group"
      aria-label={t("board.nodeLabel", { name })}
      aria-keyshortcuts="Alt+ArrowRight Alt+ArrowLeft Alt+ArrowUp Alt+ArrowDown"
      onFocus={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          onActivate();
        }
        const grow = resizeFromKey(event);
        if (grow) {
          event.preventDefault();
          onResize(resizeRect(rect, "se", ...grow, MIN_CARD));
          return;
        }
        const nudge = nudgeFromKey(event);
        if (nudge) {
          event.preventDefault();
          onNudge(...nudge);
        }
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          onRemove();
        }
      }}
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        boxSizing: "border-box",
        background:
          style.fill === "none"
            ? `color-mix(in srgb, ${color} 7%, ${colors.surface})`
            : alpha(colors[style.fill], parseInt(FILL_ALPHA, 16) / 255),
        border: `1px solid ${isSource ? colors.textBright : selected || highlighted ? colors.accentBright : alpha(color, 0.45)}`,
        borderRadius: 10,
        cursor: "grab",
        touchAction: "none",
        userSelect: "none",
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "0 9px",
        boxShadow:
          selected || highlighted
            ? `0 0 0 3px ${alpha(colors.accent, 0.16)}, ${shadow.card}`
            : isSource
              ? `0 0 0 3px ${alpha(color, 0.19)}, ${shadow.card}`
              : shadow.card,
      }}
    >
      <BrandIcon
        name={nodeIconName(n.type)}
        color={color}
        size={15}
      />
      <span
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 1,
          flex: 1,
          minWidth: 0,
          textAlign: style.align,
        }}
      >
        <span
          style={{
            fontSize: font.size[TEXT_FONT_TOKEN.card[style.size] as keyof typeof font.size],
            fontWeight: style.bold ? 700 : 600,
            fontStyle: style.italic ? "italic" : undefined,
            textDecoration: textDecorationOf(style),
            color: colors[style.color],
            lineHeight: 1.3,
            overflowWrap: "anywhere",
          }}
        >
          {name}
        </span>
        {(n.partitionKey?.trim() || n.replicas) && (
          <span
            style={{
              fontSize: font.size.label,
              color: colors.textFaint,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {[n.partitionKey?.trim(), n.replicas ? `×${n.replicas}` : null].filter(Boolean).join(" · ")}
          </span>
        )}
      </span>
      {STATEFUL_TYPES.includes(n.type) && (
        <button
          onPointerDown={(ev) => ev.stopPropagation()}
          onClick={(ev) => {
            ev.stopPropagation();
            onToggleInspect();
          }}
          title={t("node.inspect")}
          className={styles.corner}
          data-on={inspecting || undefined}
          style={{
            ...cornerButton,
            bottom: -12,
            // Selected, the corner is a resize handle: step inside it.
            right: selected ? 10 : -12,
            background: inspecting ? colors.accent : colors.borderSoft,
          }}
        >
          <BrandIcon
            name="maintenance"
            color={inspecting ? colors.onAccent : colors.textDim}
            size={10}
          />
        </button>
      )}
      {/* Selected, the style panel's trash bin takes over, and the corner is a resize handle. */}
      {!selected && <RemoveButton onRemove={onRemove} />}
      {CONNECT_SIDES.map((side) => (
        <ConnectHandle
          key={side}
          side={side}
          connected={connectedSides.has(side)}
          {...handle}
        />
      ))}
      {selected && (
        <ResizeHandles
          rect={rect}
          min={MIN_CARD}
          toBoard={toBoard}
          onDraft={setDraft}
          onResize={onResize}
        />
      )}
    </div>
  );
}
