import assert from "node:assert/strict";
import { test } from "node:test";
import { boardHint } from "./hintState.js";

const idle = { connecting: false, tool: null, groupSize: 0, selected: false, empty: false, touch: false };

test("the most specific state wins", () => {
  assert.equal(boardHint({ ...idle, connecting: true, tool: "arrow", selected: true }), "board.stepConnectTarget");
  assert.equal(boardHint({ ...idle, tool: "text", groupSize: 3 }), "board.hint.text");
  assert.equal(boardHint({ ...idle, tool: "line" }), "board.hint.draw");
  assert.equal(boardHint({ ...idle, groupSize: 2, selected: true }), "board.hint.group");
  assert.equal(boardHint({ ...idle, selected: true }), "board.hint.selected");
  assert.equal(boardHint({ ...idle, empty: true }), "board.hint.empty");
  assert.equal(boardHint(idle), "board.hint.idle");
});

test("touch gets tap wording and no mouse-only idle hint", () => {
  assert.equal(boardHint({ ...idle, touch: true, empty: true }), "board.hint.emptyTouch");
  assert.equal(boardHint({ ...idle, touch: true }), null);
});
