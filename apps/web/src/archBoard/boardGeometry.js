import { STANDARD, takenPorts } from "./ports.js";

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
 * The standard rings in use, per node id: a side whose middle ring carries a connection.
 * Read from the same ports the edges are drawn from, so a filled ring always sits under a line.
 * @param {{ from: string, to: string }[]} edges
 * @param {Record<string, { x: number, y: number }>} nodeById
 * @param {(node: any) => { width: number, height: number }} sizeOf
 * @returns {Map<string, Set<"top" | "right" | "bottom" | "left">>}
 */
export function connectedSides(edges, nodeById, sizeOf) {
  const sides = new Map();
  for (const [key, ts] of takenPorts(edges, nodeById, sizeOf)) {
    if (!ts.includes(STANDARD)) continue;
    const [id, side] = key.split(":");
    sides.set(id, (sides.get(id) ?? new Set()).add(side));
  }
  return sides;
}
