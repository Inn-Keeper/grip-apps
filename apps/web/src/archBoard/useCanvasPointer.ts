import type React from "react";
import { useRef, useState } from "react";
import { activateConnection } from "./connectionState.js";
import { NODE_H, NODE_W, SNAP_RADIUS, WORLD } from "./constants";
import { nodeSize } from "@grip/core/arch";
import { clampGroupDelta, moveBy } from "./selection.js";
import type { BoardNode, ConnectDrag, DragRef } from "./types";

type Options = {
  nodes: BoardNode[];
  setNodes: (nodes: BoardNode[]) => void;
  canvasPoint: (e: { clientX: number; clientY: number }) => { x: number; y: number } | null;
  /** Scrolls the board while a drag nears a canvas edge, replaying the drag each frame. */
  autoPan: (clientX: number, clientY: number, replay: () => void) => void;
  stopAutoPan: () => void;
  /** The ids that move together with this node: its multi-selection, or just itself. */
  groupOf: (id: string) => string[];
  /** Any node's size, with free text measured, so a group stops exactly at the board's edge. */
  sizeOf: (node: BoardNode) => { width: number; height: number };
  /** `how` carries the drag's start ring and drop point; keyboard connects pass none. */
  addEdge: (
    from: string,
    to: string,
    how?: { fromSide?: ConnectDrag["fromSide"]; drop?: { x: number; y: number } },
  ) => void;
  // A finished drag becomes one undo step.
  onMoved: (nodes: BoardNode[]) => void;
};

// Pointer work on the canvas: dragging nodes, dragging from a handle to connect.
// Drag frames are batched per animation frame; only the drop is committed.
export function useCanvasPointer({
  nodes,
  setNodes,
  canvasPoint,
  addEdge,
  onMoved,
  autoPan,
  stopAutoPan,
  groupOf,
  sizeOf,
}: Options) {
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [connectDrag, setConnectDrag] = useState<ConnectDrag | null>(null);
  const connectDragRef = useRef<ConnectDrag | null>(null);
  const dragRef = useRef<DragRef | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const pendingNodesRef = useRef<BoardNode[] | null>(null);
  // A group drag started on empty canvas inside the selection, not on a member: the canvas forwards its moves.
  const canvasGrabRef = useRef(false);
  // That drag moved, so the click the browser sends after it must not clear the selection.
  const grabbedRef = useRef(false);

  const setDrag = (next: ConnectDrag | null) => {
    connectDragRef.current = next;
    setConnectDrag(next);
  };

  const cancelConnection = () => {
    setDrag(null);
    setConnectFrom(null);
  };

  const nearestNode = (x: number, y: number, sourceId: string) => {
    let target: BoardNode | null = null;
    let best = SNAP_RADIUS;
    for (const node of nodes) {
      // Free text and free arrows take no graded arrows.
      if (node.id === sourceId || node.type === "text" || node.type === "arrow") continue;
      const { width, height } = nodeSize(node, { width: NODE_W, height: NODE_H });
      const distance = Math.hypot(node.x + width / 2 - x, node.y + height / 2 - y);
      if (distance < best) {
        best = distance;
        target = node;
      }
    }
    return target;
  };

  const DROP_MARGIN = 16;
  const nodeAt = (x: number, y: number, sourceId: string) =>
    nodes.find((node) => {
      if (node.id === sourceId || node.type === "text" || node.type === "arrow") return false;
      const { width, height } = nodeSize(node, { width: NODE_W, height: NODE_H });
      return (
        x >= node.x - DROP_MARGIN &&
        x <= node.x + width + DROP_MARGIN &&
        y >= node.y - DROP_MARGIN &&
        y <= node.y + height + DROP_MARGIN
      );
    }) ?? null;

  const startConnection = (e: React.PointerEvent, n: BoardNode, fromSide?: ConnectDrag["fromSide"]) => {
    const point = canvasPoint(e);
    if (!point) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setConnectFrom(n.id);
    setDrag({ from: n.id, x: point.x, y: point.y, moved: false, fromSide });
  };

  const moveConnection = (e: React.PointerEvent) => {
    const point = canvasPoint(e);
    const current = connectDragRef.current;
    if (point && current) setDrag({ ...current, x: point.x, y: point.y, moved: true });
  };

  const finishConnection = (e: React.PointerEvent) => {
    const current = connectDragRef.current;
    const point = canvasPoint(e);
    if (current && point) {
      // The node the drop lands on (or just beside), else the nearest by centre.
      const target = nodeAt(point.x, point.y, current.from) ?? nearestNode(point.x, point.y, current.from);
      if (target) addEdge(current.from, target.id, { fromSide: current.fromSide, drop: point });
    }
    cancelConnection();
  };

  const resetDrag = () => {
    stopAutoPan();
    if (dragFrameRef.current !== null) window.cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    pendingNodesRef.current = null;
    dragRef.current = null;
  };

  const onNodePointerDown = (e: React.PointerEvent, n: BoardNode) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = canvasPoint(e);
    if (!point) return;
    const ids = groupOf(n.id);
    dragRef.current = {
      id: n.id,
      dx: point.x - n.x,
      dy: point.y - n.y,
      moved: false,
      group: ids.length > 1 ? { start: point, nodes: nodes.filter((node) => ids.includes(node.id)) } : undefined,
    };
  };

  const onNodePointerMove = (e: React.PointerEvent) => {
    if (connectDragRef.current) return moveConnection(e);
    if (!dragRef.current) return;
    const { clientX, clientY } = e;
    dragTo(clientX, clientY);
    autoPan(clientX, clientY, () => dragTo(clientX, clientY));
  };

  // The board point under the pointer moves as the view auto-pans, so this reruns per frame.
  const dragTo = (clientX: number, clientY: number) => {
    const d = dragRef.current;
    const point = d && canvasPoint({ clientX, clientY });
    if (!d || !point) return;
    if (d.group) {
      const { start, nodes: members } = d.group;
      const { dx, dy } = clampGroupDelta(members, point.x - start.x, point.y - start.y, WORLD, sizeOf);
      const moved = new Map(members.map((m) => [m.id, moveBy(m, dx, dy)]));
      d.moved = true;
      pendingNodesRef.current = (pendingNodesRef.current ?? nodes).map((n) => moved.get(n.id) ?? n);
      if (dragFrameRef.current === null)
        dragFrameRef.current = window.requestAnimationFrame(() => {
          if (pendingNodesRef.current) setNodes(pendingNodesRef.current);
          dragFrameRef.current = null;
        });
      return;
    }
    const dragged = nodes.find((n) => n.id === d.id);
    const { width, height } = dragged
      ? nodeSize(dragged, { width: NODE_W, height: NODE_H })
      : { width: NODE_W, height: NODE_H };
    const x = Math.max(0, Math.min(WORLD.width - width, point.x - d.dx));
    const y = Math.max(0, Math.min(WORLD.height - height, point.y - d.dy));
    d.moved = true;
    pendingNodesRef.current = (pendingNodesRef.current ?? nodes).map((n) => (n.id === d.id ? { ...n, x, y } : n));
    if (dragFrameRef.current === null)
      dragFrameRef.current = window.requestAnimationFrame(() => {
        if (pendingNodesRef.current) setNodes(pendingNodesRef.current);
        dragFrameRef.current = null;
      });
  };

  /** Starts moving the given group from a press on empty canvas inside its outline. */
  const startGroupDrag = (clientX: number, clientY: number, ids: string[]) => {
    const point = canvasPoint({ clientX, clientY });
    const members = nodes.filter((node) => ids.includes(node.id));
    if (!point || members.length === 0) return;
    canvasGrabRef.current = true;
    dragRef.current = { id: members[0]!.id, dx: 0, dy: 0, moved: false, group: { start: point, nodes: members } };
  };

  const onNodePointerUp = (e: React.PointerEvent) => {
    if (canvasGrabRef.current) grabbedRef.current = dragRef.current?.moved ?? false;
    canvasGrabRef.current = false;
    if (connectDragRef.current) return finishConnection(e);
    if (dragRef.current?.moved) {
      const finalNodes = pendingNodesRef.current ?? nodes;
      resetDrag();
      setNodes(finalNodes);
      onMoved(finalNodes);
    }
    resetDrag();
  };

  // Keyboard connecting: Enter on the source, then Enter on the target.
  const onNodeClick = (n: BoardNode) => {
    const next = activateConnection(connectFrom, n.id);
    if (next.edge) addEdge(next.edge.from, next.edge.to);
    setConnectFrom(next.sourceId);
  };

  return {
    connectFrom,
    connectDrag,
    cancelConnection,
    startConnection,
    // Canvas-level handlers only act while a connection line is being dragged.
    moveConnectionIfActive: (e: React.PointerEvent) => {
      if (connectDragRef.current) moveConnection(e);
      else if (canvasGrabRef.current) onNodePointerMove(e);
    },
    finishConnectionIfActive: (e: React.PointerEvent) => {
      if (connectDragRef.current) finishConnection(e);
      else if (canvasGrabRef.current) onNodePointerUp(e);
    },
    startGroupDrag,
    /** True once, right after a group was moved from empty canvas, so its click is ignored. */
    consumeGroupGrab: () => {
      const grabbed = grabbedRef.current;
      grabbedRef.current = false;
      return grabbed;
    },
    cancelPointer: () => {
      canvasGrabRef.current = false;
      resetDrag();
      cancelConnection();
    },
    onNodePointerDown,
    onNodePointerMove,
    onNodePointerUp,
    onNodeClick,
  };
}
