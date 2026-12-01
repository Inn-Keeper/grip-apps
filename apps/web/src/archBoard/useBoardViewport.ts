import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { BoardNode } from "./types";
import { NODE_H, NODE_W, WORLD } from "./constants";
import { nodeSize } from "@grip/core/arch";
import {
  clampView,
  edgeVelocity,
  fitView,
  nextZoomStop,
  normalizeWheel,
  screenToBoard,
  wheelZoomFactor,
  zoomAt,
} from "./viewport.js";

export type View = { scale: number; x: number; y: number };

// Past this a press on empty canvas has become a pan and must not also count as a click.
const DRAG_SLOP_PX = 4;
const KEY_PAN_PX = 60;
const SHIFT_KEY_PAN_PX = 220;
const NODE_SIZE = { width: NODE_W, height: NODE_H };
// How long edge scrolling takes to reach full speed.
const AUTO_PAN_EASE_MS = 800;

/** Empty canvas (the frame or the board layer) — where a press pans instead of hitting a node. */
const isSurface = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.dataset.boardSurface === "true";

/**
 * Pan and zoom for the board canvas: ctrl/⌘+wheel and trackpad pinch zoom at the cursor, wheel and
 * dragging empty space pan, two fingers pinch, and with the canvas focused arrows pan, +/- zoom and
 * 0 fits. Listeners are native (non-passive) so the page itself never zooms or scrolls underneath.
 */
export function useBoardViewport(
  canvasRef: RefObject<HTMLDivElement | null>,
  nodesRef: RefObject<BoardNode[]>,
  fitKeyRef?: RefObject<(() => void) | null>,
  // A right-drag on empty canvas ends here with the board-space rectangle it covered.
  onSelectRectRef?: RefObject<((rect: { left: number; top: number; right: number; bottom: number }) => void) | null>,
  // A left press on empty canvas is offered here first; true means it moves a selection instead of panning.
  grabRef?: RefObject<((event: PointerEvent) => boolean) | null>,
) {
  const [view, setViewState] = useState<View>({ scale: 1, x: 0, y: 0 });
  // The selection rectangle being right-dragged, in canvas pixels, for drawing.
  const [selectBox, setSelectBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const viewRef = useRef(view);
  // A pan just ended: the click that follows it is not a "click on empty canvas".
  const pannedRef = useRef(false);

  const size = useCallback(() => {
    const el = canvasRef.current;
    return { width: el?.clientWidth ?? 0, height: el?.clientHeight ?? 0 };
  }, [canvasRef]);

  // Every pan, zoom and fit lands here, so none can show canvas beyond the board's edges.
  const setView = useCallback(
    (next: View) => {
      const clamped = clampView(next, size(), WORLD);
      viewRef.current = clamped;
      setViewState(clamped);
    },
    [size],
  );

  const center = useCallback(() => {
    const { width, height } = size();
    return { x: width / 2, y: height / 2 };
  }, [size]);

  /** Board coordinates under a client (page) point. */
  const toBoard = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      return screenToBoard(viewRef.current, { x: clientX - (rect?.left ?? 0), y: clientY - (rect?.top ?? 0) });
    },
    [canvasRef],
  );

  const zoomStep = useCallback(
    (direction: 1 | -1) => {
      const current = viewRef.current.scale;
      const target = nextZoomStop(current * 100, direction) / 100;
      setView(zoomAt(viewRef.current, center(), target / current));
    },
    [center, setView],
  );

  const resetZoom = useCallback(() => {
    setView(zoomAt(viewRef.current, center(), 1 / viewRef.current.scale));
  }, [center, setView]);

  // Free text has no stored size (it grows with its lines), so measure it where it is drawn;
  // offset sizes are in board units because the zoom is a transform on the layer above.
  const sizeOf = useCallback(
    (n: BoardNode) => {
      if (n.type !== "text") return nodeSize(n, NODE_SIZE);
      const el = canvasRef.current?.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(n.id)}"]`);
      return el ? { width: el.offsetWidth, height: el.offsetHeight } : nodeSize(n, NODE_SIZE);
    },
    [canvasRef],
  );

  // Frames the nodes with their middle at the canvas centre. The clamp may zoom in further
  // (so the board covers the canvas), so recentre at the final scale.
  const fit = useCallback(
    (nodes: BoardNode[]) => {
      const canvas = size();
      const framed = fitView(nodes, canvas, sizeOf);
      const middle = screenToBoard(framed, { x: canvas.width / 2, y: canvas.height / 2 });
      const scale = clampView(framed, canvas, WORLD).scale;
      setView({ scale, x: canvas.width / 2 - middle.x * scale, y: canvas.height / 2 - middle.y * scale });
    },
    [setView, size, sizeOf],
  );

  /** The scale Fit would land on for these nodes, after the board-covering clamp. */
  const fitScale = useCallback(
    (nodes: BoardNode[]) => {
      const canvas = size();
      return clampView(fitView(nodes, canvas, sizeOf), canvas, WORLD).scale;
    },
    [size, sizeOf],
  );

  // Edge auto-pan while dragging: each frame scrolls toward the edge the pointer is near, then
  // replays the drag so the element stays under the pointer. Stops at the board limits.
  const autoPanRef = useRef<{
    x: number;
    y: number;
    replay: () => void;
    frame: number | null;
    since: number | null;
    last: number | null;
  } | null>(null);
  const stopAutoPan = useCallback(() => {
    const current = autoPanRef.current;
    if (current?.frame != null) window.cancelAnimationFrame(current.frame);
    autoPanRef.current = null;
  }, []);
  const autoPan = useCallback(
    (clientX: number, clientY: number, replay: () => void) => {
      const current = autoPanRef.current ?? { x: 0, y: 0, replay, frame: null, since: null, last: null };
      Object.assign(current, { x: clientX, y: clientY, replay });
      autoPanRef.current = current;
      if (current.frame != null) return;
      const step = () => {
        const pan = autoPanRef.current;
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!pan || !rect) return;
        const edge = edgeVelocity({ x: pan.x - rect.left, y: pan.y - rect.top }, size());
        // Eases in: slow for the first moments at an edge, so a short pause there doesn't fling the drag.
        const now = performance.now();
        pan.since ??= now;
        const ease = 0.15 + 0.85 * Math.min(1, (now - pan.since) / AUTO_PAN_EASE_MS);
        // Speeds are per 60fps frame; scale by the real frame time so fast screens don't scroll faster.
        const frames = Math.min(3, (now - (pan.last ?? now - 1000 / 60)) / (1000 / 60));
        pan.last = now;
        const dx = edge.dx * ease * frames;
        const dy = edge.dy * ease * frames;
        const before = viewRef.current;
        if (dx || dy) setView({ ...before, x: before.x - dx, y: before.y - dy });
        const after = viewRef.current;
        // Nothing moved: either away from the edges or already at the board's limit.
        if (after.x === before.x && after.y === before.y) {
          pan.frame = null;
          pan.since = null;
          pan.last = null;
          return;
        }
        pan.replay();
        pan.frame = window.requestAnimationFrame(step);
      };
      current.frame = window.requestAnimationFrame(step);
    },
    [canvasRef, setView, size],
  );

  /** True once, right after a pan, so the canvas click handler can ignore it. */
  const consumePan = useCallback(() => {
    const panned = pannedRef.current;
    pannedRef.current = false;
    return panned;
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const local = (event: { clientX: number; clientY: number }) => {
      const rect = el.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const panBy = (dx: number, dy: number) => {
      const v = viewRef.current;
      setView({ ...v, x: v.x + dx, y: v.y + dy });
    };

    let select: { id: number; start: { x: number; y: number } } | null = null;
    let pan: { id: number; start: { x: number; y: number }; last: { x: number; y: number }; moved: boolean } | null =
      null;
    const touches = new Map<number, { x: number; y: number }>();
    let pinch: { distance: number; mid: { x: number; y: number } } | null = null;

    const pinchState = () => {
      const [a, b] = [...touches.values()];
      if (!a || !b) return null;
      return { distance: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    };

    const wheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-board-help-scroll]")) return;
      if (event.cancelable) event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        setView(zoomAt(viewRef.current, local(event), wheelZoomFactor(event.deltaY)));
      } else {
        const { dx, dy } = normalizeWheel(event.deltaX, event.deltaY, event.deltaMode, size());
        panBy(-dx, -dy);
      }
    };

    const pointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        touches.set(event.pointerId, local(event));
        if (touches.size === 2) {
          // A second finger turns whatever the first was doing into a pinch.
          pan = null;
          pinch = pinchState();
          return;
        }
      }
      if (isSurface(event.target) && event.button === 2) {
        const point = local(event);
        select = { id: event.pointerId, start: point };
        setSelectBox({ x: point.x, y: point.y, width: 0, height: 0 });
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          /* ignore */
        }
        return;
      }
      if (!isSurface(event.target) || (event.button !== 0 && event.button !== 1)) return;
      if (event.button === 0 && grabRef?.current?.(event)) {
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          /* ignore */
        }
        return;
      }
      const point = local(event);
      pan = { id: event.pointerId, start: point, last: point, moved: false };
      // Capture keeps the pan going if the pointer leaves the canvas; a pointer that is already gone can't be captured.
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    };

    const pointerMove = (event: PointerEvent) => {
      if (select && select.id === event.pointerId) {
        const point = local(event);
        const { start } = select;
        setSelectBox({
          x: Math.min(start.x, point.x),
          y: Math.min(start.y, point.y),
          width: Math.abs(point.x - start.x),
          height: Math.abs(point.y - start.y),
        });
        return;
      }
      if (event.pointerType === "touch" && touches.has(event.pointerId)) {
        touches.set(event.pointerId, local(event));
        if (pinch) {
          const next = pinchState();
          if (!next || next.distance === 0) return;
          const zoomed = zoomAt(viewRef.current, next.mid, next.distance / pinch.distance);
          // Moving both fingers together pans as well.
          setView({ ...zoomed, x: zoomed.x + next.mid.x - pinch.mid.x, y: zoomed.y + next.mid.y - pinch.mid.y });
          pinch = next;
          return;
        }
      }
      if (!pan || pan.id !== event.pointerId) return;
      const point = local(event);
      if (!pan.moved && Math.hypot(point.x - pan.start.x, point.y - pan.start.y) > DRAG_SLOP_PX) {
        pan.moved = true;
        el.dataset.panning = "true";
      }
      if (pan.moved) panBy(point.x - pan.last.x, point.y - pan.last.y);
      pan.last = point;
    };

    const pointerUp = (event: PointerEvent) => {
      if (select && select.id === event.pointerId) {
        const a = screenToBoard(viewRef.current, select.start);
        const b = screenToBoard(viewRef.current, local(event));
        select = null;
        setSelectBox(null);
        onSelectRectRef?.current?.({
          left: Math.min(a.x, b.x),
          top: Math.min(a.y, b.y),
          right: Math.max(a.x, b.x),
          bottom: Math.max(a.y, b.y),
        });
        return;
      }
      touches.delete(event.pointerId);
      if (touches.size < 2) pinch = null;
      if (!pan || pan.id !== event.pointerId) return;
      if (pan.moved) pannedRef.current = true;
      pan = null;
      delete el.dataset.panning;
    };

    const keydown = (event: KeyboardEvent) => {
      // Only when the canvas itself is focused: nodes use arrows to move themselves.
      if (event.target !== el || event.metaKey || event.ctrlKey || event.altKey) return;
      const step = event.shiftKey ? SHIFT_KEY_PAN_PX : KEY_PAN_PX;
      const pans: Record<string, [number, number]> = {
        ArrowLeft: [step, 0],
        ArrowRight: [-step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step],
      };
      const panKey = pans[event.key];
      if (panKey) panBy(panKey[0], panKey[1]);
      else if (event.key === "+" || event.key === "=") zoomStep(1);
      else if (event.key === "-") zoomStep(-1);
      else if (event.key === "0") (fitKeyRef?.current ?? (() => fit(nodesRef.current ?? [])))();
      else return;
      event.preventDefault();
    };

    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", pointerDown);
    el.addEventListener("pointermove", pointerMove);
    el.addEventListener("pointerup", pointerUp);
    el.addEventListener("pointercancel", pointerUp);
    el.addEventListener("keydown", keydown);
    // Right-drag selects on the canvas, so the browser's own menu stays out of the way there.
    const noMenu = (event: Event) => event.preventDefault();
    el.addEventListener("contextmenu", noMenu);
    // A resized canvas (window, fullscreen) could show past the board edge until the next pan.
    const resized = new ResizeObserver(() => setView(viewRef.current));
    resized.observe(el);
    return () => {
      resized.disconnect();
      el.removeEventListener("contextmenu", noMenu);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", pointerDown);
      el.removeEventListener("pointermove", pointerMove);
      el.removeEventListener("pointerup", pointerUp);
      el.removeEventListener("pointercancel", pointerUp);
      el.removeEventListener("keydown", keydown);
    };
  }, [canvasRef, fit, fitKeyRef, grabRef, nodesRef, onSelectRectRef, setView, size, zoomStep]);

  return {
    view,
    setView,
    toBoard,
    zoomStep,
    resetZoom,
    fit,
    fitScale,
    size,
    sizeOf,
    consumePan,
    autoPan,
    stopAutoPan,
    selectBox,
  };
}
