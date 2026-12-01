// Pan/zoom math for the Arch Board canvas. A view maps board coordinates onto the
// screen: screen = board * scale + (x, y). Pure functions so the gestures stay testable.

export const MIN_SCALE = 0.25;
export const MAX_SCALE = 2;
// A single wheel event never counts for more than this, however the device reports it.
const WHEEL_DELTA_LIMIT = 100;
const WHEEL_ZOOM_SENSITIVITY = 0.01;
const PIXELS_PER_LINE = 16;

export const clampScale = (scale) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/**
 * Keep the board covering the whole canvas, so every visible point can take a shape:
 * zoom out no further than the board fills it, and pan no further than its edges.
 */
export function clampView(view, size, world) {
  const scale = Math.max(view.scale, size.width / world.width, size.height / world.height);
  const clamp = (offset, screen, length) => Math.min(0, Math.max(screen - length * scale, offset));
  return { scale, x: clamp(view.x, size.width, world.width), y: clamp(view.y, size.height, world.height) };
}

/**
 * How far to move a whole diagram so its middle can sit at the canvas centre at `scale`
 * without the view passing the board's edges (see clampView). Zero when it already can.
 */
export function centeringShift(nodes, size, nodeSize, world, scale) {
  if (nodes.length === 0 || !size.width || !size.height) return { dx: 0, dy: 0 };
  const sizeOf = typeof nodeSize === "function" ? nodeSize : () => nodeSize;
  const axis = (starts, ends, screen, length) => {
    const mid = (Math.min(...starts) + Math.max(...ends)) / 2;
    const half = screen / (2 * scale);
    return Math.round(Math.max(0, half - mid) - Math.max(0, mid - (length - half)));
  };
  return {
    dx: axis(
      nodes.map((n) => n.x),
      nodes.map((n) => n.x + sizeOf(n).width),
      size.width,
      world.width,
    ),
    dy: axis(
      nodes.map((n) => n.y),
      nodes.map((n) => n.y + sizeOf(n).height),
      size.height,
      world.height,
    ),
  };
}

// Dragging within this many pixels of a canvas edge (or past it) scrolls the board that way.
const EDGE_ZONE = 48;
const EDGE_MAX_SPEED = 10;

/**
 * Pixels per frame to pan while a drag sits near or past the canvas edges; zero far from them.
 * Positive dx/dy move the view right/down (toward higher board coordinates).
 */
export function edgeVelocity(point, size) {
  const axis = (at, length) => {
    const depth = at < EDGE_ZONE ? at - EDGE_ZONE : at > length - EDGE_ZONE ? at - (length - EDGE_ZONE) : 0;
    return Math.max(-EDGE_MAX_SPEED, Math.min(EDGE_MAX_SPEED, (depth / EDGE_ZONE) * EDGE_MAX_SPEED));
  };
  return { dx: axis(point.x, size.width), dy: axis(point.y, size.height) };
}

/** Board point under a screen point (both relative to the canvas top-left). */
export function screenToBoard(view, point) {
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
}

/** Zoom by `factor` while the board point under `anchor` stays under it. */
export function zoomAt(view, anchor, factor) {
  const scale = clampScale(view.scale * factor);
  const ratio = scale / view.scale;
  return { scale, x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio };
}

/** Wheel delta → zoom factor. Trackpad pinches arrive as small ctrl+wheel deltas, mouse wheels as big ones. */
export function wheelZoomFactor(deltaY) {
  const delta = Math.max(-WHEEL_DELTA_LIMIT, Math.min(WHEEL_DELTA_LIMIT, deltaY));
  return Math.exp(-delta * WHEEL_ZOOM_SENSITIVITY);
}

/** Line and page wheel modes (Firefox) → pixels. */
export function normalizeWheel(dx, dy, mode, size) {
  const unit = (page) => (mode === 1 ? PIXELS_PER_LINE : mode === 2 ? page : 1);
  return { dx: dx * unit(size.width), dy: dy * unit(size.height) };
}

// Ten-percent stops stepped from the current value, so repeated presses land on 90%, 80%…
// instead of drifting to 83% or 144%. ARRIVED treats a value within half a percent as on its stop.
const STOP = 10;
const ARRIVED = 0.05;

export function nextZoomStop(percent, direction) {
  const grid = percent / STOP;
  const next = direction > 0 ? Math.floor(grid + ARRIVED) + 1 : Math.ceil(grid - ARRIVED) - 1;
  return Math.min(MAX_SCALE * 100, Math.max(MIN_SCALE * 100, next * STOP));
}

/**
 * Frames every node with padding; never enlarges past `maxScale` so small boards stay readable.
 * `nodeSize` is one size for all, or a function of the node when boxes grow.
 */
export function fitView(nodes, size, nodeSize, { padding = 40, maxScale = 1 } = {}) {
  if (nodes.length === 0) return { scale: 1, x: 0, y: 0 };
  const sizeOf = typeof nodeSize === "function" ? nodeSize : () => nodeSize;
  const minX = Math.min(...nodes.map((n) => n.x)) - padding;
  const minY = Math.min(...nodes.map((n) => n.y)) - padding;
  const maxX = Math.max(...nodes.map((n) => n.x + sizeOf(n).width)) + padding;
  const maxY = Math.max(...nodes.map((n) => n.y + sizeOf(n).height)) + padding;
  const scale = clampScale(Math.min(size.width / (maxX - minX), size.height / (maxY - minY), maxScale));
  return {
    scale,
    x: (size.width - (maxX - minX) * scale) / 2 - minX * scale,
    y: (size.height - (maxY - minY) * scale) / 2 - minY * scale,
  };
}
