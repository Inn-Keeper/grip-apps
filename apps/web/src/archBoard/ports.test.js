import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestFree, pickPorts, portPath, portPoint, projectToBorder, resolveEnds, takenPorts } from "./ports.js";

const size = { width: 100, height: 50 };
const sizeOf = () => size;
const nodeById = { a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, c: { x: 300, y: 200 }, d: { x: 300, y: -200 } };

test("a port sits on its side at its fraction", () => {
  assert.deepEqual(portPoint(nodeById.b, size, { side: "left", t: 0.5 }), { x: 300, y: 25 });
  assert.deepEqual(portPoint(nodeById.b, size, { side: "top", t: 0.25 }), { x: 325, y: 0 });
});

test("a drop lands on the nearest side, kept off the corners", () => {
  assert.deepEqual(projectToBorder(nodeById.b, size, { x: 302, y: 40 }), { side: "left", t: 0.8 });
  assert.deepEqual(projectToBorder(nodeById.b, size, { x: 399, y: 1 }).side, "top");
  assert.equal(projectToBorder(nodeById.b, size, { x: 301, y: 49 }).t <= 0.9, true);
});

test("older edges without ports use their facing standard rings", () => {
  assert.deepEqual(resolveEnds({ from: "a", to: "b" }, nodeById, sizeOf), {
    from: { side: "right", t: 0.5 },
    to: { side: "left", t: 0.5 },
  });
});

test("a free standard ring is used; a taken one sends the new end to the drop point", () => {
  const first = pickPorts({ from: "a", to: "b", fromSide: "right", drop: { x: 301, y: 10 } }, [], nodeById, sizeOf);
  assert.deepEqual(first, { fromPort: { side: "right", t: 0.5 }, toPort: { side: "left", t: 0.5 } });
  const edges = [{ from: "a", to: "b", ...first }];
  const second = pickPorts({ from: "c", to: "b", fromSide: "left", drop: { x: 301, y: 40 } }, edges, nodeById, sizeOf);
  assert.deepEqual(second.toPort, { side: "left", t: 0.8 });
  // The start's ring was free, so it stays on the ring it was dragged from.
  assert.deepEqual(second.fromPort, { side: "left", t: 0.5 });
});

test("a used start ring and keyboard connects move to the nearest free spot", () => {
  const edges = [{ from: "a", to: "b", fromPort: { side: "right", t: 0.5 }, toPort: { side: "left", t: 0.5 } }];
  const again = pickPorts({ from: "a", to: "c", fromSide: "right" }, edges, nodeById, sizeOf);
  assert.deepEqual(again.fromPort, { side: "right", t: 0.62 });
  const keyboard = pickPorts({ from: "d", to: "b" }, edges, nodeById, sizeOf);
  assert.equal(keyboard.toPort.side, "top");
  assert.equal(keyboard.toPort.t, 0.5);
});

test("free spots step out from the middle and skip taken ones", () => {
  assert.equal(nearestFree([0.5]), 0.62);
  assert.equal(nearestFree([0.5, 0.62]), 0.38);
  assert.deepEqual([...takenPorts([{ from: "a", to: "b" }], nodeById, sizeOf).keys()], ["a:right", "b:left"]);
});

test("a path leaves each port straight out of its side", () => {
  const { d } = portPath({ x: 100, y: 25 }, "right", { x: 325, y: 0 }, "top");
  assert.match(d, /^M 100 25 C 2\d\d(\.\d+)? 25 325 -\d+(\.\d+)? 325 0$/);
});
