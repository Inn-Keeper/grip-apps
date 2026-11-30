import { test } from "node:test";
import assert from "node:assert/strict";
import { clampOffset, measureChatViewport } from "./chatViewport.js";

test("chat follows a keyboard that shrinks only the visual viewport", () => {
  assert.deepEqual(measureChatViewport({ height: 480, offsetTop: 0 }, 812), { height: 480, bottom: 332 });
});

test("visual viewport panning and keyboard dismissal keep the inset accurate", () => {
  assert.deepEqual(measureChatViewport({ height: 480, offsetTop: 100 }, 812), { height: 480, bottom: 232 });
  assert.deepEqual(measureChatViewport({ height: 812, offsetTop: 0 }, 812), { height: 812, bottom: 0 });
  assert.deepEqual(measureChatViewport({ height: 812, offsetTop: 20 }, 812), { height: 812, bottom: 0 });
});

test("browsers without visualViewport use the layout viewport", () => {
  assert.deepEqual(measureChatViewport(null, 812), { height: 812, bottom: 0 });
});

test("a dragged chat stays inside the viewport", () => {
  const rect = { left: 300, top: 700, right: 356, bottom: 756 };
  assert.deepEqual(clampOffset({ x: -50, y: -100 }, rect, 400, 800), { x: -50, y: -100 });
  assert.deepEqual(clampOffset({ x: -999, y: 999 }, rect, 400, 800), { x: -292, y: 36 });
  assert.deepEqual(clampOffset({ x: 999, y: -999 }, rect, 400, 800), { x: 36, y: -692 });
});
