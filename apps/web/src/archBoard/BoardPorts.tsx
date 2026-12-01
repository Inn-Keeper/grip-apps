import { TYPE_COLORS, nodeSize } from "@grip/core/arch";
import { colors } from "../lib/tokens";
import { NODE_H, NODE_W } from "./constants";
import { RING_RADIUS } from "./nodeControls";
import { STANDARD, portPoint, resolveEnds } from "./ports.js";
import type { BoardEdge, BoardNode } from "./types";

const NODE_SIZE = { width: NODE_W, height: NODE_H };
const sizeOf = (n: BoardNode) => nodeSize(n, NODE_SIZE);

// The extra rings: a connection whose side's standard ring was already taken lands on its own
// filled ring at the saved spot. Drawn above the nodes, like the standard rings, and never in the way.
export function BoardPorts({
  edges,
  nodeById,
  size,
}: {
  edges: BoardEdge[];
  nodeById: Record<string, BoardNode>;
  size: { width: number; height: number };
}) {
  const rings: { key: string; x: number; y: number; color: string }[] = [];
  for (const edge of edges) {
    const ends = resolveEnds(edge, nodeById, sizeOf);
    if (!ends) continue;
    for (const [id, port, end] of [
      [edge.from, ends.from, "from"],
      [edge.to, ends.to, "to"],
    ] as const) {
      if (port.t === STANDARD) continue;
      const node = nodeById[id]!;
      const p = portPoint(node, sizeOf(node), port);
      rings.push({ key: `${edge.id}:${end}`, x: p.x, y: p.y, color: TYPE_COLORS[node.type] ?? colors.textDim });
    }
  }
  if (rings.length === 0) return null;
  return (
    <svg
      aria-hidden="true"
      width={size.width}
      height={size.height}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        pointerEvents: "none",
        overflow: "visible",
      }}
    >
      {rings.map((r) => (
        <circle
          key={r.key}
          cx={r.x}
          cy={r.y}
          r={RING_RADIUS - 0.75}
          strokeWidth={1.5}
          style={{
            fill: r.color,
            stroke: r.color,
          }}
        />
      ))}
    </svg>
  );
}
