/** @param {{ height: number, offsetTop: number } | null} viewport
 * @param {number} layoutHeight
 */
export function measureChatViewport(viewport, layoutHeight) {
  return {
    height: viewport?.height ?? layoutHeight,
    bottom: viewport ? Math.max(0, layoutHeight - viewport.height - viewport.offsetTop) : 0,
  };
}

export const EDGE = 8;

/** Clamps a drag offset so an element whose untranslated box is `rect` stays inside the viewport.
 * @param {{ x: number, y: number }} offset
 * @param {{ left: number, top: number, right: number, bottom: number }} rect
 * @param {number} width
 * @param {number} height
 */
export function clampOffset(offset, rect, width, height) {
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
  return {
    x: clamp(offset.x, EDGE - rect.left, width - EDGE - rect.right),
    y: clamp(offset.y, EDGE - rect.top, height - EDGE - rect.bottom),
  };
}
