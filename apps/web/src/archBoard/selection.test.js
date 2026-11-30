import assert from "node:assert/strict";
import { test } from "node:test";
import { clampGroupDelta, idsInRect, moveBy, rectFrom } from "./selection.js";

const base = { width: 100, height: 50 };
const world = { width: 4000, height: 3000 };
const box = (id, x, y) => ({ id, type: "service", x, y });
const arrow = { id: "a", type: "arrow", x: 500, y: 500, x2: 300, y2: 300 };

test("a rectangle catches every node it touches, dragged in any direction", () => {
  const nodes = [box("in", 100, 100), box("edge", 240, 100), box("out", 600, 600), arrow];
  assert.deepEqual(idsInRect(nodes, rectFrom({ x: 250, y: 160 }, { x: 50, y: 50 }), base), ["in", "edge"]);
  // A backwards arrow is caught by its real span, not just from its start point.
  assert.deepEqual(idsInRect(nodes, rectFrom({ x: 290, y: 290 }, { x: 320, y: 320 }), base), ["a"]);
});

test("a group stops as one block at the board edges", () => {
  const group = [box("a", 10, 20), box("b", 3800, 200)];
  assert.deepEqual(clampGroupDelta(group, -50, -50, world, base), { dx: -10, dy: -20 });
  assert.deepEqual(clampGroupDelta(group, 500, 0, world, base), { dx: 100, dy: 0 });
});

test("moving a free arrow moves both ends", () => {
  assert.deepEqual(moveBy(arrow, 10, -5), { ...arrow, x: 510, y: 495, x2: 310, y2: 295 });
  assert.deepEqual(moveBy(box("b", 1, 2), 3, 4), box("b", 4, 6));
});
