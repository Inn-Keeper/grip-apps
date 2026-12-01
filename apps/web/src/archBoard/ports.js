// Connection ports on the Arch Board. Each side has one standard ring (t = 0.5); it takes one
// connection. More connections on a side get their own ring at a stored spot on the border.
// A port is { side, t }: t runs 0..1 along the side, left to right or top to bottom.
import { edgeGeometry } from "@grip/core/edgeGeometry";

export const STANDARD = 0.5;
// Extra rings keep clear of the corners and of each other.
const T_MIN = 0.1;
const T_MAX = 0.9;
const MIN_GAP = 0.12;

const OUTWARD = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
const clampT = (t) => Math.min(T_MAX, Math.max(T_MIN, t));

/** Board point of a port on a node of the given size. */
export function portPoint(node, size, { side, t }) {
  if (side === "top") return { x: node.x + size.width * t, y: node.y };
  if (side === "bottom") return { x: node.x + size.width * t, y: node.y + size.height };
  if (side === "left") return { x: node.x, y: node.y + size.height * t };
  return { x: node.x + size.width, y: node.y + size.height * t };
}

/** The side of a node nearest a point, and where along it the point falls (kept off the corners). */
export function projectToBorder(node, size, point) {
  const distances = {
    top: Math.abs(point.y - node.y),
    bottom: Math.abs(point.y - (node.y + size.height)),
    left: Math.abs(point.x - node.x),
    right: Math.abs(point.x - (node.x + size.width)),
  };
  const side = Object.keys(distances).reduce((best, s) => (distances[s] < distances[best] ? s : best), "top");
  const along =
    side === "top" || side === "bottom" ? (point.x - node.x) / size.width : (point.y - node.y) / size.height;
  return { side, t: clampT(along) };
}

/** The sides an edge without stored ports uses: the facing sides, as edges always have. */
function autoSides(a, b, sizeA, sizeB) {
  const g = edgeGeometry(a, b, sizeA, sizeB);
  const from = g.vertical ? (g.dir > 0 ? "bottom" : "top") : g.dir > 0 ? "right" : "left";
  const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" };
  return { from, to: opposite[from] };
}

/** Both ends of an edge as ports: stored ones as saved, older edges on their facing standard rings. */
export function resolveEnds(edge, nodeById, sizeOf) {
  const a = nodeById[edge.from];
  const b = nodeById[edge.to];
  if (!a || !b) return null;
  const auto = edge.fromPort && edge.toPort ? null : autoSides(a, b, sizeOf(a), sizeOf(b));
  return {
    from: edge.fromPort ?? { side: auto.from, t: STANDARD },
    to: edge.toPort ?? { side: auto.to, t: STANDARD },
  };
}

/** Every port in use, per node and side: the t values taken there. */
export function takenPorts(edges, nodeById, sizeOf) {
  const taken = new Map();
  const add = (id, port) => {
    const key = `${id}:${port.side}`;
    taken.set(key, [...(taken.get(key) ?? []), port.t]);
  };
  for (const edge of edges) {
    const ends = resolveEnds(edge, nodeById, sizeOf);
    if (!ends) continue;
    add(edge.from, ends.from);
    add(edge.to, ends.to);
  }
  return taken;
}

const isFree = (ts, t) => ts.every((taken) => Math.abs(taken - t) >= MIN_GAP);

/** The free spot nearest the standard ring on a side, stepping outwards both ways. */
export function nearestFree(ts) {
  for (let step = 1; step * MIN_GAP <= T_MAX - STANDARD + 1e-9; step++) {
    for (const t of [STANDARD + step * MIN_GAP, STANDARD - step * MIN_GAP]) {
      if (t >= T_MIN - 1e-9 && t <= T_MAX + 1e-9 && isFree(ts, t)) return Math.round(t * 1000) / 1000;
    }
  }
  // A crowded side: share the last spot rather than leave the board.
  return T_MAX;
}

/**
 * Ports for a new connection. The start uses the ring it was dragged from (or the facing side),
 * the end the side nearest the drop. A used standard ring sends the end to the drop point,
 * or with no drop point (keyboard) to the nearest free spot.
 */
export function pickPorts({ from, to, fromSide, drop }, edges, nodeById, sizeOf) {
  const a = nodeById[from];
  const b = nodeById[to];
  const taken = takenPorts(edges, nodeById, sizeOf);
  const auto = autoSides(a, b, sizeOf(a), sizeOf(b));
  const place = (id, side, wanted) => {
    const ts = taken.get(`${id}:${side}`) ?? [];
    if (!ts.includes(STANDARD) && (wanted === undefined || isFree(ts, STANDARD))) return { side, t: STANDARD };
    if (wanted !== undefined && wanted !== STANDARD && isFree([...ts, STANDARD], wanted)) return { side, t: wanted };
    return { side, t: nearestFree([...ts, STANDARD]) };
  };
  const fromPort = place(from, fromSide ?? auto.from, undefined);
  const dropped = drop ? projectToBorder(b, sizeOf(b), drop) : null;
  const toSide = dropped?.side ?? auto.to;
  const toTs = taken.get(`${to}:${toSide}`) ?? [];
  const toPort = toTs.includes(STANDARD) ? place(to, toSide, dropped?.t) : { side: toSide, t: STANDARD };
  return { fromPort, toPort };
}

/** Outward unit vector of a side. */
export const outward = (side) => OUTWARD[side];

/**
 * A smooth path between two ports: each end leaves straight out of its own side, with a handle
 * that grows with the distance (as the facing-side curves do), so any pair of sides works.
 */
export function portPath(p1, side1, p2, side2) {
  const n1 = OUTWARD[side1];
  const n2 = OUTWARD[side2];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const along = Math.abs(dx * n1.x + dy * n1.y);
  const across = Math.abs(dx * n1.y - dy * n1.x);
  const handle = Math.min(160, Math.max(24, along / 2, across / 4));
  const c1 = { x: p1.x + n1.x * handle, y: p1.y + n1.y * handle };
  const c2 = { x: p2.x + n2.x * handle, y: p2.y + n2.y * handle };
  const mid = {
    x: 0.125 * p1.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * p2.x,
    y: 0.125 * p1.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * p2.y,
  };
  return { d: `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`, mid };
}
