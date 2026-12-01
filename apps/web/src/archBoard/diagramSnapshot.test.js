import assert from "node:assert/strict";
import { test } from "node:test";
import { diagramSnapshot, reviewBriefTooLong, reviewMatches } from "./diagramSnapshot.js";

test("review inputs ignore layout and order but preserve directed architecture", () => {
  const nodes = [
    { id: "api", type: "api", x: 10 },
    { id: "queue", type: "queue" },
  ];
  const edge = { id: "e", from: "api", to: "queue", mode: "async" };
  const snapshot = diagramSnapshot("Deliver", nodes, [edge]);
  assert.deepEqual(diagramSnapshot("Deliver", [nodes[1], { ...nodes[0], x: 20 }], [edge]), snapshot);
  assert.notDeepEqual(diagramSnapshot("Deliver", nodes, [{ ...edge, mode: "sync" }]), snapshot);
  assert.notDeepEqual(diagramSnapshot("Retry", nodes, [edge]), snapshot);
});

test("even identical inputs from a reopened document are a different review", () => {
  const current = { document: 1, signature: "{}" };
  assert.equal(reviewMatches(current, { ...current }), true);
  assert.equal(reviewMatches(current, { ...current, document: 2 }), false);
  assert.equal(reviewMatches(current, { ...current, signature: "[]" }), false);
});

test("diagram review counts Unicode characters the same way as the API", () => {
  assert.equal(reviewBriefTooLong("🧩".repeat(2000)), false);
  assert.equal(reviewBriefTooLong("🧩".repeat(2001)), true);
});
