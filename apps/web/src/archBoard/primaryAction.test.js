import assert from "node:assert/strict";
import { test } from "node:test";
import { primaryActionKind } from "./primaryAction.js";

test("a weak section beats writing the talk track", () => {
  assert.equal(primaryActionKind({ hasWeakest: true, explaining: true }), "answer");
});

test("explaining offers the talk track, otherwise evaluate", () => {
  assert.equal(primaryActionKind({ hasWeakest: false, explaining: true }), "explain");
  assert.equal(primaryActionKind({ hasWeakest: false, explaining: false }), "evaluate");
});

test("an empty scored board offers to add a component, not a disabled Evaluate", () => {
  assert.equal(primaryActionKind({ hasWeakest: false, explaining: false, empty: true }), "add");
});

test("a free board keeps its unscored behavior when empty", () => {
  assert.notEqual(primaryActionKind({ hasWeakest: false, explaining: false, empty: true, free: true }), "add");
});

test("a diagram with nodes keeps the evaluation path", () => {
  assert.equal(primaryActionKind({ hasWeakest: false, explaining: false, empty: false }), "evaluate");
});


test("an incomplete connection offers description before evaluation, but never interrupts explanation", () => {
  assert.equal(primaryActionKind({ hasUndescribed: true }), "describe");
  assert.equal(primaryActionKind({ hasUndescribed: true, explaining: true }), "explain");
});
