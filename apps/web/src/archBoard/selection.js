// Multi-selection on the Arch Board: what a selection rectangle catches, and moving a group as one block.
import { nodeSize } from "@grip/core/arch";

/**
 * Board-space box of a node; a free arrow spans both of its ends, whichever way it points.
 * `base` is the default node size, or a function giving any node's size (e.g. measured text).
 */
export function boundsOf(node, base) {
  if (node.type === "arrow") {
    const x2 = node.x2 ?? node.x;
    const y2 = node.y2 ?? node.y;
    return {
      left: Math.min(node.x, x2),
      top: Math.min(node.y, y2),
      right: Math.max(node.x, x2),
      bottom: Math.max(node.y, y2),
    };
  }
  const { width, height } = typeof base === "function" ? base(node) : nodeSize(node, base);
  return { left: node.x, top: node.y, right: node.x + width, bottom: node.y + height };
}

/** Ids of every node the rectangle touches (any overlap counts). */
export const idsInRect = (nodes, rect, base) =>
  nodes
    .filter((n) => {
      const b = boundsOf(n, base);
      return b.left <= rect.right && b.right >= rect.left && b.top <= rect.bottom && b.bottom >= rect.top;
    })
    .map((n) => n.id);

/** A rectangle from two corners dragged in any direction. */
export const rectFrom = (a, b) => ({
  left: Math.min(a.x, b.x),
  top: Math.min(a.y, b.y),
  right: Math.max(a.x, b.x),
  bottom: Math.max(a.y, b.y),
});

/** The move a group may make: the whole block stops when any member reaches a board edge. */
export function clampGroupDelta(nodes, dx, dy, world, base) {
  if (nodes.length === 0) return { dx: 0, dy: 0 };
  const boxes = nodes.map((n) => boundsOf(n, base));
  const left = Math.min(...boxes.map((b) => b.left));
  const top = Math.min(...boxes.map((b) => b.top));
  const right = Math.max(...boxes.map((b) => b.right));
  const bottom = Math.max(...boxes.map((b) => b.bottom));
  return {
    dx: Math.min(world.width - right, Math.max(-left, dx)),
    dy: Math.min(world.height - bottom, Math.max(-top, dy)),
  };
}

/** A node moved by (dx, dy); free arrows move both ends. */
export const moveBy = (node, dx, dy) => ({
  ...node,
  x: node.x + dx,
  y: node.y + dy,
  ...(node.x2 === undefined ? {} : { x2: node.x2 + dx }),
  ...(node.y2 === undefined ? {} : { y2: node.y2 + dy }),
});
