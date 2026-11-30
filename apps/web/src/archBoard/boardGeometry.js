import { edgeGeometry } from "@grip/core/edgeGeometry";

// Where a drag-to-connect line leaves its source: the middle of the side facing the pointer,
// top or bottom when the pointer is more above or below than beside (as the drawn arrow does).
export function nodeAxisPoint(node, target, nodeSize) {
  const cx = node.x + nodeSize.width / 2;
  const cy = node.y + nodeSize.height / 2;
  const dx = (target?.x ?? node.x + nodeSize.width) - cx;
  const dy = (target?.y ?? cy) - cy;
  // Compared against the half sizes, so a wide card still leaves sideways for a pointer off its end.
  if (Math.abs(dy) / nodeSize.height > Math.abs(dx) / nodeSize.width) {
    return { x: cx, y: dy >= 0 ? node.y + nodeSize.height : node.y };
  }
  return { x: dx >= 0 ? node.x + nodeSize.width : node.x, y: cy };
}

/**
 * The sides each connection uses, per node id, decided by the same geometry that draws it,
 * so a filled ring always sits where a line lands.
 * @param {{ from: string, to: string }[]} edges
 * @param {Record<string, { x: number, y: number }>} nodeById
 * @param {(node: any) => { width: number, height: number }} sizeOf
 * @returns {Map<string, Set<"top" | "right" | "bottom" | "left">>}
 */
export function connectedSides(edges, nodeById, sizeOf) {
  const sides = new Map();
  const add = (id, side) => sides.set(id, (sides.get(id) ?? new Set()).add(side));
  for (const e of edges) {
    const a = nodeById[e.from];
    const b = nodeById[e.to];
    if (!a || !b) continue;
    const g = edgeGeometry(a, b, sizeOf(a), sizeOf(b));
    const out = g.vertical ? (g.dir > 0 ? "bottom" : "top") : (g.dir > 0 ? "right" : "left");
    const back = { bottom: "top", top: "bottom", right: "left", left: "right" }[out];
    add(e.from, out);
    add(e.to, back);
  }
  return sides;
}
