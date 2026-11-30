import { t } from "@grip/core/i18n";
import { colors, font } from "../lib/tokens";
import { bezierPath, edgeGeometry } from "@grip/core/edgeGeometry";
import { NODE_H, NODE_W } from "./constants";
import { nodeSize } from "@grip/core/arch";
import { nodeAxisPoint } from "./boardGeometry.js";
import type { BoardEdge, BoardNode, ConnectDrag } from "./types";
import { RING_RADIUS } from "./nodeControls";
import type { EdgeGeometry } from "@grip/core/edgeGeometry";

const NODE_SIZE = { width: NODE_W, height: NODE_H };

// The geometry runs centre to centre of the border rings; pull both ends out to the rings' rims
// so a line visibly leaves one ring and its arrowhead lands on the other.
const toRings = (g: EdgeGeometry): EdgeGeometry => {
  const out = g.dir * RING_RADIUS;
  return g.vertical ? { ...g, sy: g.sy + out, ty: g.ty - out } : { ...g, sx: g.sx + out, tx: g.tx - out };
};

type Props = {
  edges: BoardEdge[];
  nodeById: Record<string, BoardNode>;
  selectedId: string | null;
  highlightedIds?: string[];
  connectDrag: ConnectDrag | null;
  onToggle: (id: string) => void;
  size: { width: number; height: number };
};

// The arrows between nodes, plus the live line while dragging a new one.
export function BoardEdges({ edges, nodeById, selectedId, highlightedIds = [], connectDrag, onToggle, size }: Props) {
  return (
    <svg shapeRendering="geometricPrecision" style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: size.width,
        height: size.height,
        pointerEvents: "none"
      }}>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fillOpacity={0.8} style={{ fill: colors.textDim }} />
        </marker>
      </defs>
      {edges.map((e) => {
        const a = nodeById[e.from];
        const b = nodeById[e.to];
        if (!a || !b) return null;
        const g = toRings(edgeGeometry(a, b, nodeSize(a, NODE_SIZE), nodeSize(b, NODE_SIZE)));
        const { mx, sy, ty } = g;
        const d = bezierPath(g);
        const selected = selectedId === e.id || highlightedIds.includes(e.id);
        const modeLabel = e.mode === "sync" ? t("edge.sync") : e.mode === "async" ? t("edge.async") : null;
        const label = [e.protocol === "Unspecified" ? t("edge.unspecified") : e.protocol, modeLabel].filter(Boolean).join(" · ");
        return (
          <g key={e.id} data-edge-id={e.id} data-feedback={highlightedIds.includes(e.id) || undefined}>
            <path
              d={d}
              fill="none"
              // Soft by default so the components lead; a selected or highlighted arrow comes forward.
              strokeWidth={selected ? 2.5 : 1.5}
              strokeOpacity={selected ? 1 : 0.65}
              strokeLinecap="round"
              strokeLinejoin="round"
              // Async hops are dashed: the whiteboard convention for "this one doesn't block".
              strokeDasharray={e.mode === "async" ? "6 4" : undefined}
              markerEnd="url(#arrow)" style={{ stroke: selected ? colors.accentBright : colors.textDim }}
            />
            {label && (
              <g>
              <rect x={mx - (label.length * 6.5 + 16) / 2} y={(sy + ty) / 2 - 21} width={label.length * 6.5 + 16} height={22} rx={6} style={{
                  fill: colors.bgDeep,
                  stroke: selected ? colors.accent : colors.borderSoft
                }} />
              <text x={mx} y={(sy + ty) / 2 - 6} textAnchor="middle" style={{
                  fontSize: font.size.small,
                  fontWeight: 600,
                  fill: selected ? colors.accentBright : colors.textDim,
                  pointerEvents: "none"
                }}>
                {label}
              </text>
              </g>
            )}
            <path d={d} fill="none" stroke="transparent" strokeWidth="14" style={{
                pointerEvents: "stroke",
                cursor: "pointer"
              }} onClick={() => onToggle(e.id)}>
              <title>{t("edge.clickHint")}</title>
            </path>
          </g>
        );
      })}
      {connectDrag && nodeById[connectDrag.from] && (() => {
        const source = nodeById[connectDrag.from]!;
        const start = nodeAxisPoint(source, connectDrag, nodeSize(source, NODE_SIZE));
        const mx = (start.x + connectDrag.x) / 2;
        const d = `M ${start.x} ${start.y} C ${mx} ${start.y}, ${mx} ${connectDrag.y}, ${connectDrag.x} ${connectDrag.y}`;
        return <path d={d} fill="none" strokeWidth="2" strokeDasharray="5 5" markerEnd="url(#arrow)" style={{ stroke: colors.accentBright }} />;
      })()}
    </svg>
  );
}
