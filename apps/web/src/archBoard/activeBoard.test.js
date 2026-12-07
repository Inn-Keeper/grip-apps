import test from "node:test";
import assert from "node:assert/strict";
import { activeBoardSession } from "./activeBoard.js";

test("refresh resumes the saved board for this account until a fresh board is started", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  activeBoardSession(() => storage, "a").remember("graded-board");
  assert.equal(activeBoardSession(() => storage, "a").read(), "graded-board");
  assert.equal(activeBoardSession(() => storage, "b").read(), null);
  activeBoardSession(() => storage, "a").remember(null);
  assert.equal(activeBoardSession(() => storage, "a").read(), null);
});

test("denied browser storage leaves the editor free to save on the server", () => {
  const session = activeBoardSession(() => {
    throw new Error("Storage is unavailable");
  }, "a");
  assert.equal(session.read(), null);
  assert.equal(session.draft(), null);
  assert.doesNotThrow(() => session.saveDraft({ doc: {} }));
  assert.doesNotThrow(() => session.remember("board"));
  assert.doesNotThrow(() => session.updateFeedback("board", { evaluated: "diagram" }));
});
