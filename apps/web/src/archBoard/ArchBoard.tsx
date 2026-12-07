import { BoardSaveConflictError } from "@grip/core/api";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  SHAPE_SIZE,
  designOnly,
  findPlacement,
  nodeSize,
  isFreeScenario,
  meta,
  nodeLabel,
  SCENARIOS,
  evaluate,
  styleOf,
  type FreeStyle,
} from "@grip/core/arch";
import * as boardEdits from "@grip/core/boardEdits";
import { getLocale, t } from "@grip/core/i18n";
import { buildPushback } from "@grip/core/pushback";
import { FollowupRound } from "./FollowupRound";
import { SprintLog } from "./SprintLog";
import { FullscreenBar } from "./FullscreenBar";
import { FloatingPanel } from "./FloatingPanel";
import { BoardHelp } from "./BoardHelp";
import { BoardHint } from "./BoardHint";
import { BoardPorts } from "./BoardPorts";
import { buildGradeFacts } from "@grip/core/talkGrade";
import { emptyTalkTrack, scoreTalkTrack, TALK_TRACK_SECTIONS } from "@grip/core/talkTrack";
import { colors, font } from "../lib/tokens";
import { WorkspaceLayout } from "../components/WorkspaceLayout";
import { workspaceFocusStyle } from "../components/fieldStyles";
import { NODE_H, NODE_W, TOOLS_INSET, WORLD } from "./constants";
import { DesignTimer } from "./DesignTimer";
import { EdgeInspector } from "./EdgeInspector";
import { BoardTextNote } from "./BoardTextNote";
import { CanvasTools } from "./CanvasTools";
import { SHAPE_KEYS, TOOL_KEYS, type Shape, type Tool } from "./boardControls";
import { StylePanel } from "./StylePanel";
import { styleShortcut } from "./freeStyle.js";
import { BoardShape } from "./BoardShape";
import { BoardFreeArrows } from "./BoardFreeArrows";
import { DrawLayer } from "./DrawLayer";
import { DiagramReview, type DiagramFinding, type DiagramTarget } from "./DiagramReview";
import { DIAGRAM_REVIEW_BRIEF_LIMIT, diagramSnapshot, reviewBriefTooLong, reviewMatches } from "./diagramSnapshot.js";
import { useDiagramReview } from "./useDiagramReview";
import { EvalResults } from "./EvalResults";
import { NodeInspector } from "./NodeInspector";
import { SavedBoardsContent, SavedBoardsPanel } from "./SavedBoardsPanel";
import { ScenarioPanel } from "./ScenarioPanel";
import { ScorePanel } from "./ScorePanel";
import { TimerOffer } from "./TimerOffer";
import { ScenarioForm } from "./ScenarioForm";
import { TalkTrack } from "./TalkTrack";
import { useBoardViewport } from "./useBoardViewport";
import { useFullscreen } from "./useFullscreen";
import { useInView } from "./useInView";
import { ViewportControls } from "./ViewportControls";
import { BoardSurface } from "./BoardSurface";
import { BoardNextUp } from "./BoardNextUp";
import { BoardToolbar } from "./BoardToolbar";
import { useCanvasPointer } from "./useCanvasPointer";
import { BoardEdges } from "./BoardEdges";
import { BoardNodeCard } from "./BoardNodeCard";
import { useBoardDocument, type BoardDoc } from "./useBoardDocument";
import {
  assessmentFor,
  gradeInputsKey,
  gradeStillApplies,
  gradeVerdict,
  topologyChanged,
  topologyKey,
} from "@grip/core/gradeState";
import { checkTargets, describeProgress, evaluationDelta, nextUndescribedEdge } from "./boardFeedback.js";
import { primaryActionKind } from "./primaryAction.js";
import { centeringShift } from "./viewport.js";
import { connectedSides } from "./boardGeometry.js";
import { pickPorts } from "./ports.js";
import { boundsOf, clampGroupDelta, idsInRect, moveBy } from "./selection.js";
import { boardStepCopy, workflowStep } from "@grip/core/workflowState";
import { WorkflowSteps, type RailAction } from "./WorkflowSteps";
import { useBoardShortcuts } from "./useBoardShortcuts";
import { useDesignRound } from "./useDesignRound";
import { useScenarioCatalog } from "./useScenarioCatalog";
import { clearBoardHandoff, readBoardHandoff } from "../lib/boardHandoff";
import styles from "./ArchBoard.module.css";
import {
  useDeleteBoardMutation,
  useDeleteScenarioMutation,
  useGradeTalkTrackMutation,
  useGradeFollowupsMutation,
  useSprintsQuery,
  useAddSprintMutation,
  useGradingStatusQuery,
  useSaveBoardMutation,
  useSavedBoardsQuery,
  useLoadBoard,
  useSaveScenarioMutation,
  talkGradeEnabled,
} from "./queries";
import type { AugmentedScenario, BoardEdge, BoardNode, BoardSummary, Port, SavedBoard, SprintResult } from "./types";
import { ROUND_MINUTES, formatClock } from "@grip/core/designTimer";
import { ErrorText } from "../components/ErrorText";
import { activeBoardSession } from "./activeBoard.js";

type BoardDraft = { doc: BoardDoc; saved?: SavedBoard; draftId: string | null };
type BoardFeedback = { evaluated?: string; review?: { signature: string; findings: DiagramFinding[] } };

export default function ArchBoard({ userId }: { userId: string }) {
  const [sessionBoard] = useState(() => activeBoardSession(() => window.sessionStorage, userId));
  // A story hands over its scenario (new board) or one of its saved boards; cleared once the board mounts.
  const [handoff] = useState(readBoardHandoff);
  const [draft] = useState<BoardDraft | null>(() => (handoff ? null : sessionBoard.draft()));
  const [resumeBoardId] = useState(() => (handoff ? handoff.boardId : draft ? null : sessionBoard.read()));
  useEffect(() => {
    if (handoff) sessionBoard.remember(handoff.boardId ?? null);
    clearBoardHandoff();
  }, [handoff, sessionBoard]);
  // Setup can land here first (system design goal); say what this board is and where the rest went.
  const [setupNote, setSetupNote] = useState(!!handoff?.fromSetup);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [inspectingId, setInspectingId] = useState<string | null>(null);
  // The armed tool: Text waits for a click, Arrow and Line for a drag.
  const [tool, setTool] = useState<Tool | null>(null);
  const [arrowDraft, setArrowDraft] = useState<{ x: number; y: number; x2: number; y2: number } | null>(null);
  // The selected node: its resize handles and the style panel follow it.
  // It survives blur so the panel's own buttons work.
  const [styleTargetId, setStyleTargetId] = useState<string | null>(null);
  // Two or more selected elements move, nudge and delete together; one stays a plain styleTarget.
  const [group, setGroup] = useState<string[]>([]);
  const [inspectingEdgeId, setInspectingEdgeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback>(
    () => (draft && sessionBoard.feedback(draft.saved?.id ?? draft.draftId)) || {},
  );
  // The finished skeleton sprint, until the clock is reset.
  const [sprintResult, setSprintResult] = useState<SprintResult | null>(null);
  const previousEvaluation = useRef<ReturnType<typeof evaluate> | null>(null);
  const [evaluationChange, setEvaluationChange] = useState<ReturnType<typeof evaluationDelta>>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<{
    label: string;
    nodeIds: string[];
    edgeIds: string[];
    missing: boolean;
  } | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const [fullscreenBoardsOpen, setFullscreenBoardsOpen] = useState(false);
  const [loadingBoardId, setLoadingBoardId] = useState<string | null>(null);
  const [boardLoadError, setBoardLoadError] = useState<string | null>(null);
  const loadBoardTrigger = useRef<HTMLButtonElement>(null);
  const [talkOpen, setTalkOpen] = useState(false);
  const [evaluationOpen, setEvaluationOpen] = useState(false);
  const workspaceMainRef = useRef<HTMLElement>(null);
  const evaluationRef = useRef<HTMLDivElement>(null);
  const restoreTalkRef = useRef<HTMLButtonElement>(null);
  const diagramDocument = useRef(0);
  const review = useDiagramReview();
  // Bumped by the empty board's "Add component" to open the canvas's Components picker.
  const [componentsRequest, setComponentsRequest] = useState(0);
  const editorRef = useRef<HTMLDivElement>(null);
  // The whole editor goes fullscreen, palette included: a board you cannot add
  // to is a picture, not a workspace.
  const { isFullscreen, canFullscreen, toggleFullscreen, fullscreenBlocked } = useFullscreen(editorRef);
  // The section the verdict card sends you to; cleared once the cursor lands.
  const [focusSection, setFocusSection] = useState<string | null>(null);
  const round = useDesignRound();
  // The step's action lives in the sticky rail only. The clock joins the rail
  // only while its own panel is off screen (rule 6).
  const [timerVisible, timerRef] = useInView(true);
  // While a sprint runs the score and checklist stay hidden: recall, not lookup.
  const sprinting = round.sprint && round.started && !sprintResult;
  const [activeBoardId, setActiveBoardId] = useState<string | null>(draft?.saved?.id ?? null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const persistedBoard = useRef<{ saved?: SavedBoard; draftId: string | null }>({
    saved: draft?.saved,
    draftId: draft?.draftId ?? null,
  });
  const pendingSave = useRef<Promise<void> | null>(null);
  const failedSave = useRef<{ snapshot: BoardDoc; error: unknown } | null>(null);
  // A drop is a finished edit: it saves at once instead of waiting out the typing debounce.
  const saveNow = useRef(false);
  const preparingGrade = useRef(false);
  const [savingForGrade, setSavingForGrade] = useState(false);
  const [saveGradeError, setSaveGradeError] = useState<(Error & { code: string }) | null>(null);

  // A replaced document (commit, undo, redo) drops a half-drawn arrow, and the topology result only when the diagram changed.
  const board = useBoardDocument(
    () =>
      draft?.doc ?? {
        scenarioId: handoff?.scenarioId ?? (SCENARIOS[0] as AugmentedScenario).id,
        // The story this board is designed for; part of the saved snapshot like the rest.
        storyId: handoff?.boardId ? null : (handoff?.storyId ?? null),
        nodes: [],
        edges: [],
        talkSections: emptyTalkTrack(),
        talkRating: null,
        talkGrade: null,
        brief: "",
        talkAssessment: null,
      },
    (prev, next) => {
      if (topologyChanged(prev, next)) {
        setFeedbackTarget(null);
      }
      cancelConnection();
    },
    Boolean(draft),
  );
  const { doc, commit, isDirty } = board;
  const { scenarioId, storyId, nodes, edges, talkSections, talkRating, talkGrade, brief } = doc;
  // A free board has no checklist: no steps, no Evaluate, no design score.
  const free = isFreeScenario(scenarioId);

  const boardPoint = (e: { clientX: number; clientY: number }) =>
    canvasRef.current ? toBoard(e.clientX, e.clientY) : null;
  const nodesRef = useRef<BoardNode[]>([]);
  nodesRef.current = nodes;
  // The 0 key runs the same Fit as the button, set once fitDiagram exists below.
  const fitKeyRef = useRef<(() => void) | null>(null);
  const selectRectRef = useRef<((rect: { left: number; top: number; right: number; bottom: number }) => void) | null>(
    null,
  );
  const grabRef = useRef<((event: PointerEvent) => boolean) | null>(null);
  const {
    view,
    setView,
    toBoard,
    zoomStep,
    resetZoom,
    fit,
    fitScale,
    size: canvasSize,
    sizeOf,
    consumePan,
    autoPan,
    stopAutoPan,
    selectBox,
  } = useBoardViewport(canvasRef, nodesRef, fitKeyRef, selectRectRef, grabRef);
  const pointer = useCanvasPointer({
    nodes,
    setNodes: board.setNodes,
    canvasPoint: (e) => boardPoint(e),
    addEdge: (from, to, how) => addEdge(from, to, how),
    onMoved: (moved) => {
      saveNow.current = true;
      board.recordNodes(moved);
    },
    autoPan,
    stopAutoPan,
    groupOf: (id) => (group.includes(id) ? group : [id]),
    sizeOf,
  });
  const { connectFrom, connectDrag, cancelConnection } = pointer;
  // Entering or leaving full screen resizes the canvas; frame the board for the new size.
  const wasFullscreen = useRef(isFullscreen);
  useEffect(() => {
    if (wasFullscreen.current === isFullscreen) return;
    wasFullscreen.current = isFullscreen;
    if (!isFullscreen) setFullscreenBoardsOpen(false);
    const frame = window.requestAnimationFrame(() => fit(nodesRef.current));
    return () => window.cancelAnimationFrame(frame);
  }, [isFullscreen, fit]);

  // A loaded board is framed after it renders; a bare rAF can beat the async commit.
  const [fitRequest, setFitRequest] = useState(0);
  useEffect(() => {
    if (!fitRequest) return;
    const frame = window.requestAnimationFrame(() => fit(nodesRef.current));
    return () => window.cancelAnimationFrame(frame);
  }, [fitRequest, fit]);

  const { allScenarios, scenarioOptions, error: scenariosError, isFetching: scenariosFetching } = useScenarioCatalog();
  const scenario: AugmentedScenario =
    allScenarios.find((s) => s.id === scenarioId) ?? (SCENARIOS[0] as AugmentedScenario);
  const committedDoc = board.committedDoc;
  const result = useMemo(
    () =>
      feedback.evaluated && feedback.evaluated === topologyKey(committedDoc)
        ? evaluate(scenario as Parameters<typeof evaluate>[0], committedDoc.nodes, committedDoc.edges)
        : null,
    [feedback.evaluated, committedDoc, scenario],
  );
  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));
  // Free boxes and text are notes, so they don't move the journey forward.
  const design = designOnly(nodes, edges);
  const talkDetail = assessmentFor(doc, activeBoardId);
  const activeWorkflowStep = workflowStep(
    design.nodes.length,
    design.edges.length,
    result !== null,
    talkDetail !== null,
  );

  const toggleTool = (name: Tool) => setTool((current) => (current === name ? null : name));
  // Undo and redo can restore elements far off-screen (after a long drag): scroll them back into view.
  const revealRef = useRef<BoardNode[] | null>(null);
  const undo = () => {
    revealRef.current = nodes;
    board.undo();
  };
  const redo = () => {
    revealRef.current = nodes;
    board.redo();
  };
  useEffect(() => {
    const before = revealRef.current;
    revealRef.current = null;
    const el = canvasRef.current;
    if (!before || !el) return;
    const old = new Map(before.map((n) => [n.id, n]));
    const changed = nodes.filter((n) => {
      const o = old.get(n.id);
      return !o || o.x !== n.x || o.y !== n.y || o.x2 !== n.x2 || o.y2 !== n.y2;
    });
    if (changed.length === 0) return;
    const boxes = changed.map((n) => boundsOf(n, sizeOf));
    const left = Math.min(...boxes.map((b) => b.left));
    const top = Math.min(...boxes.map((b) => b.top));
    const right = Math.max(...boxes.map((b) => b.right));
    const bottom = Math.max(...boxes.map((b) => b.bottom));
    const onScreen =
      right * view.scale + view.x > 0 &&
      left * view.scale + view.x < el.clientWidth &&
      bottom * view.scale + view.y > 0 &&
      top * view.scale + view.y < el.clientHeight;
    if (onScreen) return;
    setView({
      ...view,
      x: el.clientWidth / 2 - ((left + right) / 2) * view.scale,
      y: el.clientHeight / 2 - ((top + bottom) / 2) * view.scale,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only on the history step that set revealRef
  }, [nodes]);
  useBoardShortcuts(
    { undo, redo },
    isDirty,
    () => {
      cancelConnection();
      setTool(null);
      setStyleTargetId(null);
      setGroup([]);
    },
    (key) => {
      if (SHAPE_KEYS[key]) addShape(SHAPE_KEYS[key]);
      else if (TOOL_KEYS[key]) toggleTool(TOOL_KEYS[key]);
    },
  );

  const {
    data: savedBoards = [],
    error: boardsError,
    isLoading: boardsLoading,
    refetch: retryBoards,
  } = useSavedBoardsQuery();
  const fetchBoard = useLoadBoard();
  const saveBoardMutation = useSaveBoardMutation();
  const deleteBoardMutation = useDeleteBoardMutation((id) => {
    if (id === persistedBoard.current.saved?.id) {
      persistedBoard.current = { draftId: null };
      failedSave.current = null;
      saveBoardMutation.reset();
      board.markSaved(board.committedDoc);
      sessionBoard.remember(null);
      setActiveBoardId(null);
    }
  });
  const saveScenarioMutation = useSaveScenarioMutation((saved) => {
    setCreatorOpen(false);
    switchScenario(saved.id);
  });
  const deleteScenarioMutation = useDeleteScenarioMutation((id) => {
    if (id === scenarioId) switchScenario((SCENARIOS[0] as AugmentedScenario).id);
  });
  // Answered from the service's memory of the last refusal, so asking is free.
  const { data: gradingStatus } = useGradingStatusQuery();
  // The score joins the snapshot, so the board turns dirty and Save persists it.
  // A late answer applies only to the board and inputs it was asked about.
  const submittedGradeRef = useRef<{ boardId: string; inputs: string } | null>(null);
  const liveDoc = useRef(doc);
  liveDoc.current = doc;
  const gradeMutation = useGradeTalkTrackMutation((graded) => {
    if (gradeStillApplies(submittedGradeRef.current, persistedBoard.current.saved?.id ?? null, liveDoc.current))
      board.setAssessment(graded);
  });
  const { data: sprints = [] } = useSprintsQuery();
  const addSprintMutation = useAddSprintMutation();
  const submittedFollowupsRef = useRef<{ boardId: string; inputs: string } | null>(null);
  const followupMutation = useGradeFollowupsMutation((round) => {
    if (gradeStillApplies(submittedFollowupsRef.current, persistedBoard.current.saved?.id ?? null, liveDoc.current))
      board.setFollowups(round);
  });

  const mayDiscard = () => !isDirty || window.confirm(t("board.discardConfirm"));
  // Replaces the whole document (load or new scenario) and clears everything derived from it.
  const startDocument = (next: BoardDoc, saved?: SavedBoard) => {
    pendingBoardRef.current = null;
    diagramDocument.current += 1;
    persistedBoard.current = { saved, draftId: null };
    failedSave.current = null;
    saveBoardMutation.reset();
    setSaveGradeError(null);
    review.reset();
    setEvaluationOpen(false);
    setFullscreenBoardsOpen(false);
    setBoardLoadError(null);
    board.reset(next);
    cancelConnection();
    setFeedback((saved?.id && sessionBoard.feedback(saved.id)) || {});
    previousEvaluation.current = null;
    setEvaluationChange(null);
    setFeedbackTarget(null);
    setInspectingEdgeId(null);
    setInspectingId(null);
    setStyleTargetId(null);
    setGroup([]);
    sessionBoard.remember(saved?.id ?? null);
    setActiveBoardId(saved?.id ?? null);
  };

  const loadBoard = (saved: SavedBoard, discardConfirmed = false) => {
    if (!discardConfirmed && !mayDiscard()) return;
    if (!allScenarios.some((item) => item.id === saved.scenarioId)) {
      window.alert(t("board.unknownScenarioMessage", { scenarioId: saved.scenarioId }));
      return;
    }
    startDocument(
      {
        scenarioId: saved.scenarioId,
        storyId: saved.storyId ?? null,
        nodes: saved.nodes,
        edges: saved.edges,
        talkSections: { ...emptyTalkTrack(), ...(saved.talkTrack?.sections ?? {}) },
        talkRating: saved.talkTrack?.rating ?? null,
        talkGrade: saved.talkGrade ?? null,
        brief: saved.brief ?? "",
        talkAssessment: saved.talkAssessment ?? null,
      },
      saved,
    );
    setSavedOpen(false);
    if (fullscreenBoardsOpen) loadBoardTrigger.current?.focus();
    setFitRequest((n) => n + 1);
  };
  const requestBoard = async (summary: Pick<BoardSummary, "id">) => {
    if (loadingBoardId || !mayDiscard()) return;
    const generation = diagramDocument.current;
    const original = liveDoc.current;
    setBoardLoadError(null);
    setLoadingBoardId(summary.id);
    try {
      await pendingSave.current;
      if (generation !== diagramDocument.current) return;
      const saved = await fetchBoard(summary.id);
      if (generation !== diagramDocument.current) return;
      if (liveDoc.current !== original && !board.isSaved(liveDoc.current) && !window.confirm(t("board.discardConfirm")))
        return;
      loadBoard(saved, true);
    } catch (error) {
      if (generation === diagramDocument.current) {
        setBoardLoadError(t("board.loadBoardError", { message: (error as Error).message }));
        setSavedOpen(true);
      }
    } finally {
      setLoadingBoardId(null);
    }
  };
  // A saved board handed over from a story loads once the custom scenarios are in, since
  // loadBoard refuses a scenario it can't find. Refs keep the effect to that one trigger.
  const pendingBoardRef = useRef(resumeBoardId);
  const loadHandedBoardRef = useRef<(id: string) => void>(() => {});
  loadHandedBoardRef.current = (id) => void requestBoard({ id });
  useEffect(() => {
    const id = pendingBoardRef.current;
    if (!id || scenariosFetching) return;
    pendingBoardRef.current = null;
    loadHandedBoardRef.current(id);
  }, [scenariosFetching]);
  const talkAnswered = scoreTalkTrack({ sections: talkSections, rating: talkRating }).answered.length;

  const switchScenario = (id: string) => {
    if (!mayDiscard()) return;
    setView({ scale: 1, x: 0, y: 0 });
    startDocument({
      scenarioId: id,
      storyId: null,
      nodes: [],
      edges: [],
      talkSections: emptyTalkTrack(),
      talkRating: null,
      talkGrade: null,
      brief: "",
      talkAssessment: null,
    });
  };

  // New nodes land in the visible part of the board, wherever the user has panned or zoomed.
  const placeNode = (type: string, size: { width: number; height: number }, extra?: Partial<BoardNode>) => {
    // Below the floating tools, so a new node never lands under them.
    const origin = { x: Math.max(0, -view.x / view.scale), y: Math.max(0, (TOOLS_INSET - view.y) / view.scale) };
    const visible = {
      width: (canvasRef.current?.clientWidth ?? 480) / view.scale,
      height: ((canvasRef.current?.clientHeight ?? 560) - TOOLS_INSET) / view.scale,
    };
    const shifted = nodes.map((n) => ({ ...n, x: n.x - origin.x, y: n.y - origin.y }));
    const point = findPlacement(shifted, visible, size, (n: BoardNode) =>
      nodeSize(n, { width: NODE_W, height: NODE_H }),
    );
    const next = boardEdits.addNode({ nodes, edges }, type, { x: point.x + origin.x, y: point.y + origin.y }, extra);
    edit(next);
    return next.nodes[next.nodes.length - 1]!.id;
  };
  const addNode = (type: string) => {
    placeNode(type, { width: NODE_W, height: NODE_H });
  };
  // A new shape is selected, so its resize handles and the style panel show at once.
  const addShape = (shape: Shape) => {
    const { w, h } = SHAPE_SIZE[shape];
    setGroup([]);
    setStyleTargetId(placeNode("box", { width: w, height: h }, { shape, w, h }));
  };
  // A line is an arrow without heads; the draw tools are one-shot, like Text.
  const addArrow = (points: { x: number; y: number; x2: number; y2: number }) => {
    const next = boardEdits.addNode(
      { nodes, edges },
      "arrow",
      { x: points.x, y: points.y },
      { x2: points.x2, y2: points.y2, ...(tool === "line" ? { style: { heads: "none" as const } } : {}) },
    );
    edit(next);
    setGroup([]);
    setStyleTargetId(next.nodes[next.nodes.length - 1]!.id);
    setTool(null);
  };

  const styleTarget = nodes.find((n) => n.id === styleTargetId) ?? null;
  const setStyle = (patch: FreeStyle) =>
    styleTarget && patchNode(styleTarget.id, { style: { ...styleTarget.style, ...patch } });
  // Style shortcuts work while the target is focused or being typed in, so they run in the capture phase.
  const onStyleShortcut = (event: React.KeyboardEvent) => {
    if (!styleTarget || styleTarget.type === "arrow") return;
    const patch = styleShortcut(event, styleOf(styleTarget));
    if (!patch) return;
    event.preventDefault();
    event.stopPropagation();
    if (Object.keys(patch).length) setStyle(patch);
  };

  // Text lands where the user clicked, with the caret roughly on the click; the tool is one-shot.
  const addText = (clientX: number, clientY: number) => {
    const point = toBoard(clientX, clientY);
    edit(boardEdits.addNode({ nodes, edges }, "text", { x: Math.max(0, point.x - 6), y: Math.max(0, point.y - 14) }));
    setTool(null);
  };

  // Structural edits follow core's rules; a commit also clears the score (applySnapshot).
  const edit = (next: { nodes: BoardNode[]; edges: BoardEdge[] }) => {
    if (next.nodes !== nodes || next.edges !== edges) commit(next);
  };

  const removeNode = (id: string) => {
    edit(boardEdits.removeNode({ nodes, edges }, id));
    if (connectFrom === id || connectDrag?.from === id) cancelConnection();
    if (inspectingId === id) setInspectingId(null);
    if (styleTargetId === id) setStyleTargetId(null);
    setGroup((current) => current.filter((member) => member !== id));
  };
  const patchNode = (id: string, patch: Partial<BoardNode>) => edit(boardEdits.patchNode({ nodes, edges }, id, patch));
  // New connections save their ports: the ring dragged from, and a free ring or the drop point where they land.
  const addEdge = (from: string, to: string, how?: { fromSide?: Port["side"]; drop?: { x: number; y: number } }) => {
    if (!nodeById[from] || !nodeById[to]) return;
    const ports = pickPorts({ from, to, fromSide: how?.fromSide, drop: how?.drop }, edges, nodeById, sizeOf);
    edit(boardEdits.addEdge({ nodes, edges }, from, to, ports));
  };
  const removeEdge = (id: string) => {
    edit(boardEdits.removeEdge({ nodes, edges }, id));
    if (inspectingEdgeId === id) setInspectingEdgeId(null);
  };
  const patchEdge = (id: string, patch: Partial<BoardEdge>) => edit(boardEdits.patchEdge({ nodes, edges }, id, patch));

  const saveCurrentBoard = useRef<(force?: boolean) => Promise<string | null>>(async () => null);
  saveCurrentBoard.current = async (force = false) => {
    const generation = diagramDocument.current;
    if (pendingSave.current) {
      await pendingSave.current;
      return generation === diagramDocument.current ? saveCurrentBoard.current(force) : null;
    }
    const snapshot = board.committedDoc;
    const target = persistedBoard.current;
    const expected = target.saved;
    if (!force && board.isSaved(snapshot)) return expected?.id ?? null;
    if (!expected?.id) target.draftId ??= crypto.randomUUID();
    let savedId: string | null = null;
    const request = saveBoardMutation
      .mutateAsync({
        draftId: target.draftId,
        expected,
        board: {
          id: expected?.id,
          title: expected?.title ?? t("board.draftTitle", { scenario: scenario.name }),
          scenarioId: snapshot.scenarioId,
          storyId: snapshot.storyId,
          nodes: snapshot.nodes,
          edges: snapshot.edges,
          talkTrack: { sections: snapshot.talkSections, rating: snapshot.talkRating },
          talkGrade: snapshot.talkGrade,
          talkAssessment: snapshot.talkAssessment,
          brief: snapshot.brief,
        },
      })
      .then(
        (saved) => {
          if (target !== persistedBoard.current) return;
          savedId = saved.id ?? null;
          target.saved = saved;
          failedSave.current = null;
          sessionBoard.remember(savedId);
          setActiveBoardId(savedId);
          board.markSaved(snapshot);
        },
        (error: unknown) => {
          if (target === persistedBoard.current) failedSave.current = { snapshot, error };
        },
      )
      .finally(() => {
        pendingSave.current = null;
      });
    pendingSave.current = request;
    await request;
    return savedId;
  };

  const hasUnsavedCommit = !board.isSaved(committedDoc);
  // Checkpoint committed edits before paint, including a grade that can be visible
  // for a full debounce interval before the server has acknowledged it.
  useLayoutEffect(() => {
    if (!hasUnsavedCommit) {
      sessionBoard.saveDraft(null);
      return;
    }
    const target = persistedBoard.current;
    if (!target.saved?.id) target.draftId ??= crypto.randomUUID();
    sessionBoard.saveDraft({ ...target, doc: committedDoc });
  }, [committedDoc, hasUnsavedCommit, activeBoardId, sessionBoard, saveBoardMutation.data]);
  const savePending = saveBoardMutation.isPending;
  useEffect(() => {
    if (
      !hasUnsavedCommit ||
      savePending ||
      failedSave.current?.snapshot === committedDoc ||
      failedSave.current?.error instanceof BoardSaveConflictError
    )
      return;
    const delay = saveNow.current ? 0 : 900;
    saveNow.current = false;
    const timer = window.setTimeout(() => {
      void saveCurrentBoard.current();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [committedDoc, hasUnsavedCommit, savePending]);

  const saveBoard = () => {
    void saveCurrentBoard.current(true);
  };
  const rememberFeedback = (patch: BoardFeedback) => {
    const target = persistedBoard.current;
    const id = target.saved?.id ?? (target.draftId ??= crypto.randomUUID());
    sessionBoard.updateFeedback(id, patch);
    setFeedback((current) => ({ ...current, ...patch }));
  };
  const evaluateDesign = () => {
    const next = evaluate(scenario as Parameters<typeof evaluate>[0], nodes, edges);
    setEvaluationChange(evaluationDelta(previousEvaluation.current, next));
    previousEvaluation.current = next;
    setFeedbackTarget(null);
    rememberFeedback({ evaluated: topologyKey(doc) });
    if (!free) setEvaluationOpen(true);
    if (isFullscreen) {
      setTalkOpen(false);
      setFullscreenBoardsOpen(false);
    }
    return next;
  };
  // A sprint ends by evaluating: the clock stops and the checks are revealed.
  const finishSprint = (ranOut: boolean) => {
    round.pause();
    const next = evaluateDesign();
    const missed = next.checks.filter((check) => !check.passed).map((check) => check.label);
    const sprint = {
      seconds: Math.min(Math.round(round.elapsedMs / 1000), round.minutes * 60),
      ranOut,
      hit: next.checks.length - missed.length,
      total: next.checks.length,
      missed,
    };
    setSprintResult(sprint);
    addSprintMutation.mutate({ ...sprint, scenarioId });
  };
  const evaluateOrFinish = () => {
    if (sprinting) finishSprint(false);
    else evaluateDesign();
  };
  // Ten minutes is the whole point: at zero the sprint ends as it stands.
  const sprintTimedOut = sprinting && round.running && round.overrun;
  useEffect(() => {
    if (sprintTimedOut) finishSprint(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sprintTimedOut]);
  // Resetting the clock clears the finished sprint with it.
  useEffect(() => {
    if (!round.started) setSprintResult(null);
  }, [round.started]);
  const scrollInWorkspace = (target: HTMLElement | null, block: "start" | "center" = "start") => {
    if (!target) return;
    const main = workspaceMainRef.current;
    const mainStyle = main && getComputedStyle(main);
    if (!main || mainStyle?.overflowY !== "auto" || isFullscreen) {
      target.scrollIntoView({ behavior: "auto", block });
      return;
    }
    const targetBounds = target.getBoundingClientRect();
    const inset = Number.parseFloat(mainStyle.scrollPaddingTop) || 0;
    const centerOffset = block === "center" ? Math.max(0, (main.clientHeight - inset - targetBounds.height) / 2) : 0;
    main.scrollTo({
      top: main.scrollTop + targetBounds.top - main.getBoundingClientRect().top - inset - centerOffset,
      behavior: "auto",
    });
  };
  const inspectEdge = (id: string) => {
    const edge = edges.find((item) => item.id === id);
    if (!edge) return;
    setFeedbackTarget(null);
    cancelConnection();
    setArrowDraft(null);
    setInspectingId(null);
    setInspectingEdgeId(id);
    setTool(null);
    fit(nodes.filter((node) => node.id === edge.from || node.id === edge.to));
    scrollInWorkspace(canvasRef.current, "center");
  };
  const inspectCheck = (check: ReturnType<typeof evaluate>["checks"][number]) => {
    cancelConnection();
    setTool(null);
    setArrowDraft(null);
    const target = checkTargets(check, nodes, edges);
    setFeedbackTarget({ ...target, label: check.label });
    setInspectingEdgeId(null);
    setInspectingId(null);
    if (target.nodeIds.length) fit(nodes.filter((node) => target.nodeIds.includes(node.id)));
    if (check.kind === "prop" && target.nodeIds[0]) setInspectingId(target.nodeIds[0]);
    else if (target.edgeIds[0]) setInspectingEdgeId(target.edgeIds[0]);
    if (target.missing) setComponentsRequest((value) => value + 1);
    scrollInWorkspace(editorRef.current);
    canvasRef.current?.focus({ preventScroll: true });
    // Flips between two identical animations so locating the same check again replays the pulse.
    if (canvasRef.current) canvasRef.current.dataset.locate = canvasRef.current.dataset.locate === "a" ? "b" : "a";
  };
  // The grader checks the candidate's arithmetic against the design checks, so
  // run evaluate() here rather than making the user press Evaluate design first.
  const gradeTalkTrack = async () => {
    if (preparingGrade.current || gradeMutation.isPending) return;
    const generation = diagramDocument.current;
    const inputs = gradeInputsKey(doc);
    preparingGrade.current = true;
    setSavingForGrade(true);
    setSaveGradeError(null);
    gradeMutation.reset();
    try {
      const boardId = await saveCurrentBoard.current(!persistedBoard.current.saved?.id && !pendingSave.current);
      if (generation !== diagramDocument.current) return;
      if (!boardId) {
        const code =
          failedSave.current?.error instanceof BoardSaveConflictError ? "board_save_conflict" : "board_save_failed";
        setSaveGradeError(Object.assign(new Error(), { code }));
        return;
      }
      if (inputs !== gradeInputsKey(liveDoc.current)) {
        setSaveGradeError(Object.assign(new Error(), { code: "board_changed" }));
        return;
      }
      const checks = result ?? evaluate(scenario as Parameters<typeof evaluate>[0], nodes, edges);
      submittedGradeRef.current = { boardId, inputs };
      gradeMutation.mutate({
        boardId,
        facts: buildGradeFacts(free ? { ...scenario, brief: brief.trim() } : scenario, nodes, checks),
        sections: talkSections,
        selfRating: talkRating,
      });
    } finally {
      preparingGrade.current = false;
      setSavingForGrade(false);
    }
  };
  const gradeFollowups = (followups: { question: string; answer: string }[]) => {
    if (!activeBoardId) return;
    const checks = result ?? evaluate(scenario as Parameters<typeof evaluate>[0], nodes, edges);
    submittedFollowupsRef.current = { boardId: activeBoardId, inputs: gradeInputsKey(doc) };
    followupMutation.mutate({
      boardId: activeBoardId,
      facts: buildGradeFacts(free ? { ...scenario, brief: brief.trim() } : scenario, nodes, checks),
      followups,
    });
  };
  // Counts written sections, not "covered" ones: the grader's floor is any text at all.
  const talkWritten = TALK_TRACK_SECTIONS.filter(({ id }) => (talkSections[id] ?? "").trim()).length;
  const limit = gradingStatus?.grading === "unavailable" ? gradingStatus : null;
  // Durations are rounded to seconds; never advertise an earlier minute than the reset.
  const gradingResumeAt = limit?.retryAt ? Math.ceil(limit.retryAt / 60_000) * 60_000 : null;
  // The grader needs a brief; on a free board that is the user's own.
  const blockedKey =
    free && !brief.trim()
      ? "board.gradeNeedsBrief"
      : limit
        ? "talk.gradeLimited"
        : talkWritten === 0
          ? "talk.gradeNeedsText"
          : null;
  const nodeName = (id: string | null) => {
    const node = nodeById[id ?? ""];
    return node ? nodeLabel(node) : meta("client").label;
  };

  // Next Up coaches the current workflow step; evaluating is the one main action (rule 1).
  // Only a validated assessment can describe the reasoning on this board.
  const verdict = gradeVerdict(
    talkDetail,
    TALK_TRACK_SECTIONS.map((section) => section.id),
  );
  const weakestLabel = verdict?.weakest
    ? (TALK_TRACK_SECTIONS.find((section) => section.id === verdict.weakest.section)?.label ?? "")
    : "";
  const clearFocusSection = useCallback(() => setFocusSection(null), []);
  const answerWeakest = () => {
    setTalkOpen(true);
    if (verdict?.weakest) setFocusSection(verdict.weakest.section);
  };
  // Opening the panel is done after the first press, so every press after it
  // puts the cursor in the next section still to write instead of doing
  // nothing while the button keeps asking to be pressed.
  const writeTalkTrack = () => {
    setTalkOpen(true);
    const unwritten = TALK_TRACK_SECTIONS.find((section) => !(talkSections[section.id] ?? "").trim());
    setFocusSection((unwritten ?? TALK_TRACK_SECTIONS[0]!).id);
  };
  const pendingDescription = nextUndescribedEdge(design.edges) as BoardEdge | null;
  const baseStepCopy = boardStepCopy({
    step: activeWorkflowStep,
    connectFromName: connectFrom ? nodeName(connectFrom) : null,
    scenarioName: scenario.name,
    verdict,
    weakestLabel,
  });
  const stepCopy =
    activeWorkflowStep === 3
      ? pendingDescription
        ? {
            title: t("board.describeArrow", {
              from: nodeName(pendingDescription.from),
              to: nodeName(pendingDescription.to),
            }),
            sub: t(
              !pendingDescription.mode && !pendingDescription.protocol
                ? "board.arrowNeedsBoth"
                : !pendingDescription.mode
                  ? "board.arrowNeedsMode"
                  : "board.arrowNeedsProtocol",
            ),
          }
        : { title: t("board.connectionsReady"), sub: t("board.connectionsReadyHint") }
      : baseStepCopy;
  const explaining = activeWorkflowStep >= 4;
  // Keep the guided action available alongside the dedicated evaluation action.
  const kind = primaryActionKind({
    hasUndescribed: Boolean(pendingDescription),
    hasWeakest: Boolean(verdict?.weakest),
    explaining,
    empty: design.nodes.length === 0,
    free,
  });
  const primaryAction: RailAction =
    kind === "add"
      ? {
          label: t("board.addComponentAction"),
          icon: "layers",
          onClick: () => setComponentsRequest((n) => n + 1),
          disabled: false,
          highlight: true,
        }
      : kind === "describe" && pendingDescription
        ? // Its editor is already open: the asking is done, so the button stands down.
          {
            label: t("board.describeAction", describeProgress(design.edges)),
            icon: "board",
            onClick: () => inspectEdge(pendingDescription.id),
            disabled: inspectingEdgeId === pendingDescription.id,
            highlight: inspectingEdgeId !== pendingDescription.id,
          }
        : {
            label: t(
              kind === "answer"
                ? "board.answerAction"
                : kind === "explain"
                  ? "board.explainAction"
                  : "board.evaluateDesign",
            ),
            icon: explaining ? "spark" : "evaluate",
            onClick: kind === "answer" ? answerWeakest : kind === "explain" ? writeTalkTrack : evaluateOrFinish,
            disabled: nodes.length === 0,
            // The shine asks you to act. Once the panel is open the asking is done,
            // and continuing would be nagging while you type.
            highlight: !(explaining && talkOpen),
          };

  const evaluateAction = {
    label: t("board.evaluateDesign"),
    icon: "evaluate",
    onClick: evaluateOrFinish,
    disabled: design.nodes.length === 0,
  };

  const showFullscreenEvaluation = () => {
    setFullscreenBoardsOpen(false);
    setTalkOpen(false);
    setEvaluationOpen(true);
  };
  const showEvaluation = () => {
    evaluationRef.current?.focus({ preventScroll: true });
    scrollInWorkspace(evaluationRef.current);
  };

  const viewAction = { label: t("board.viewEvaluation"), icon: "evaluate", disabled: false };
  const nextAction = explaining ? primaryAction : result ? { ...viewAction, onClick: showEvaluation } : evaluateAction;

  const saveError = saveBoardMutation.error;
  const saveErrorMessage =
    saveError instanceof BoardSaveConflictError
      ? t("board.saveConflict")
      : saveError?.message.includes("arch_boards_one_per_story")
        ? t("board.storyTakenError")
        : saveError
          ? `${t("board.saveFailedTitle")}: ${saveError.message}`
          : null;
  const clearBoard = () => {
    if (
      (persistedBoard.current.saved?.id || persistedBoard.current.draftId) &&
      !window.confirm(t("board.clearSavedConfirm"))
    )
      return;
    commit({ nodes: [], edges: [], talkSections: emptyTalkTrack(), talkRating: null });
  };
  // Autosave follows every completed edit, so those read as saving; live drag frames don't count until the drop.
  const saveFailed = hasUnsavedCommit && saveBoardMutation.isError;
  const saving = saveBoardMutation.isPending || (hasUnsavedCommit && !saveFailed);
  const statusText = saving
    ? t("board.statusSaving")
    : saveFailed
      ? t("board.statusDirty")
      : activeBoardId
        ? t("board.saved")
        : t("board.statusNew");
  const cssVars = {
    ["--arch-border" as string]: colors.borderSoft,
    ["--arch-text-dim" as string]: colors.textDim,
    ["--arch-surface" as string]: colors.surface,
    ["--arch-canvas" as string]: colors.bgDeep,
    // The surround when the editor goes fullscreen, so it is not a black void.
    ["--arch-page" as string]: colors.bg,
    ["--arch-text" as string]: colors.text,
    ["--arch-accent" as string]: colors.accentBright,
    ["--arch-danger" as string]: colors.dangerBright,
  } as React.CSSProperties;

  // The arrow and component editors: in the right rail normally, inside the canvas in fullscreen.
  const inspectors = (
    <>
      {inspectingEdgeId &&
        edges.find((e) => e.id === inspectingEdgeId) &&
        (() => {
          const edge = edges.find((e) => e.id === inspectingEdgeId)!;
          return (
            <EdgeInspector
              edge={edge}
              from={nodeById[edge.from]}
              to={nodeById[edge.to]}
              onChange={(patch) => patchEdge(edge.id, patch)}
              onRemove={() => removeEdge(edge.id)}
              onClose={() => setInspectingEdgeId(null)}
            />
          );
        })()}

      {inspectingId && nodeById[inspectingId] && (
        <NodeInspector
          node={nodeById[inspectingId]}
          onChange={(patch) => patchNode(inspectingId, patch)}
          onClose={() => setInspectingId(null)}
        />
      )}
    </>
  );
  const closeFullscreenBoards = () => {
    setFullscreenBoardsOpen(false);
    loadBoardTrigger.current?.focus();
  };
  const toggleFullscreenBoards = () => {
    if (fullscreenBoardsOpen) closeFullscreenBoards();
    else {
      setTalkOpen(false);
      setEvaluationOpen(false);
      setFullscreenBoardsOpen(true);
    }
  };
  const minimizeTalk = () => {
    setTalkOpen(false);
    restoreTalkRef.current?.focus();
  };
  const toggleFullscreenTalk = () => {
    setFullscreenBoardsOpen(false);
    if (talkOpen) minimizeTalk();
    else {
      setEvaluationOpen(false);
      setTalkOpen(true);
    }
  };
  const fullscreenAction =
    kind === "answer" || kind === "explain"
      ? {
          ...primaryAction,
          onClick: () => {
            setFullscreenBoardsOpen(false);
            setEvaluationOpen(false);
            primaryAction.onClick();
          },
        }
      : primaryAction;
  const fullscreenNextAction = explaining
    ? fullscreenAction
    : result
      ? { ...viewAction, onClick: showFullscreenEvaluation }
      : evaluateAction;

  // Which ring on each node already carries a connection, so it can stay filled.
  const wiredSides = connectedSides(edges, nodeById, sizeOf);
  // Selecting: several ids make a group; one id is the plain single selection with its style panel.
  const select = (ids: string[]) => {
    setGroup(ids.length > 1 ? ids : []);
    setStyleTargetId(ids.length === 1 ? ids[0]! : null);
  };
  // Clicking or focusing a group member keeps the group, so it can be dragged as one.
  const selectOne = (id: string) => {
    if (!group.includes(id)) select([id]);
  };
  const isSelected = (id: string) => styleTargetId === id || group.includes(id);
  selectRectRef.current = (rect) => select(idsInRect(nodes, rect, sizeOf));
  // The group's outline on the board, padded a little so its gaps are easy to grab.
  const groupBounds = (() => {
    const members = nodes.filter((n) => group.includes(n.id));
    if (members.length < 2) return null;
    const boxes = members.map((n) => boundsOf(n, sizeOf));
    const pad = 12;
    return {
      left: Math.min(...boxes.map((b) => b.left)) - pad,
      top: Math.min(...boxes.map((b) => b.top)) - pad,
      right: Math.max(...boxes.map((b) => b.right)) + pad,
      bottom: Math.max(...boxes.map((b) => b.bottom)) + pad,
    };
  })();
  // Like Miro and Figma: a press anywhere inside the selection's outline moves the group instead of panning.
  grabRef.current = (event) => {
    const point = toBoard(event.clientX, event.clientY);
    if (
      !groupBounds ||
      point.x < groupBounds.left ||
      point.x > groupBounds.right ||
      point.y < groupBounds.top ||
      point.y > groupBounds.bottom
    )
      return false;
    pointer.startGroupDrag(event.clientX, event.clientY, group);
    return true;
  };
  // Right-click on an element selects only that element; left presses drag as before.
  const dragFor = (n: BoardNode) => ({
    down: (e: React.PointerEvent) => (e.button === 2 ? select([n.id]) : pointer.onNodePointerDown(e, n)),
    move: pointer.onNodePointerMove,
    up: pointer.onNodePointerUp,
  });
  // Group keys run in the capture phase so a focused member doesn't also move or delete itself.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName))) return;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "a") {
        if (!editorRef.current?.contains(target) && target !== document.body) return;
        event.preventDefault();
        select(nodes.map((n) => n.id));
        return;
      }
      if (group.length < 2 || mod || event.altKey) return;
      const members = nodes.filter((n) => group.includes(n.id));
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        event.stopPropagation();
        edit(group.reduce((board, id) => boardEdits.removeNode(board, id), { nodes, edges }));
        setGroup([]);
        return;
      }
      const step = event.shiftKey ? 1 : 10;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      event.stopPropagation();
      const { dx, dy } = clampGroupDelta(members, move[0], move[1], WORLD, sizeOf);
      const moved = new Map(members.map((m) => [m.id, moveBy(m, dx, dy)]));
      edit({ nodes: nodes.map((n) => moved.get(n.id) ?? n), edges });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  // Fit centres the whole diagram. When it sits too close to the board's edge for that, the
  // diagram first moves inward as one undo step; automatic framing (load, full screen) never moves it.
  const fitDiagram = () => {
    const shift = centeringShift(nodes, canvasSize(), sizeOf, WORLD, fitScale(nodes));
    if (!shift.dx && !shift.dy) return fit(nodes);
    const moved = nodes.map((n) => ({
      ...n,
      x: n.x + shift.dx,
      y: n.y + shift.dy,
      ...(n.x2 === undefined ? {} : { x2: n.x2 + shift.dx }),
      ...(n.y2 === undefined ? {} : { y2: n.y2 + shift.dy }),
    }));
    board.setNodes(moved);
    board.recordNodes(moved);
    fit(moved);
  };
  fitKeyRef.current = fitDiagram;

  const snapshot = diagramSnapshot(free ? brief : scenario.brief, nodes, edges);
  const submission = { document: diagramDocument.current, signature: JSON.stringify(snapshot) };
  const reviewCurrent = review.variables && reviewMatches(review.variables, submission);
  const reviewBlocked = reviewBriefTooLong(snapshot.brief)
    ? t("board.reviewBriefTooLong", { max: DIAGRAM_REVIEW_BRIEF_LIMIT })
    : null;
  const reviewRetryAt = review.error?.status === 429 ? (review.error.retryAt ?? limit?.retryAt) : null;
  const reviewError =
    reviewCurrent && review.error
      ? reviewRetryAt
        ? t("board.reviewLimited", {
            time: new Date(reviewRetryAt).toLocaleString(getLocale(), { dateStyle: "medium", timeStyle: "short" }),
          })
        : review.error.status === 413
          ? t("board.reviewTooLarge")
          : review.error.status === 422
            ? t("board.reviewInvalid")
            : t("board.reviewFailed")
      : null;
  const inspectReview = (target: DiagramTarget) => {
    if (isFullscreen) setEvaluationOpen(false);
    if (target.kind === "edge") inspectEdge(target.id);
    else {
      const node = nodeById[target.id];
      if (!node) return;
      cancelConnection();
      setTool(null);
      setInspectingEdgeId(null);
      setInspectingId(node.id);
      fit([node]);
      scrollInWorkspace(editorRef.current);
    }
    canvasRef.current?.focus({ preventScroll: true });
  };
  const sprintSummary =
    sprintResult &&
    t(sprintResult.ranOut ? "sprint.ranOut" : "sprint.done", {
      time: formatClock(sprintResult.seconds * 1000),
      hit: sprintResult.hit,
      total: sprintResult.total,
    });
  const evaluationResults = !free && !sprinting && (result || review.variables) && (
    <>
      {isFullscreen && sprintSummary && (
        <p
          role="status"
          className={styles.diagramReview}
        >
          {sprintSummary}
        </p>
      )}
      {result && (
        <EvalResults
          result={result}
          pushback={talkDetail && talkGradeEnabled ? [] : buildPushback(scenario, nodes)}
          showScore={isFullscreen}
          scrollIntoView={false}
          change={evaluationChange}
          onInspect={(check) => {
            if (isFullscreen) setEvaluationOpen(false);
            inspectCheck(check);
          }}
        />
      )}
      {talkGradeEnabled && snapshot.nodes.length > 0 && (
        <DiagramReview
          findings={feedback.review?.signature === submission.signature ? feedback.review.findings : undefined}
          stale={Boolean(feedback.review && feedback.review.signature !== submission.signature)}
          pending={review.isPending}
          blocked={reviewBlocked}
          error={reviewError}
          onReview={() => {
            if (review.isPending || reviewBlocked) return;
            if (!result) evaluateDesign();
            review.mutate(
              { ...submission, snapshot },
              {
                onSuccess: ({ findings }) => {
                  if (submission.document === diagramDocument.current)
                    rememberFeedback({ review: { signature: submission.signature, findings } });
                },
              },
            );
          }}
          onInspect={inspectReview}
        />
      )}
    </>
  );

  const talkTrack = (
    <TalkTrack
      sections={talkSections}
      rating={talkRating}
      grade={talkGrade}
      gradeDetail={talkDetail}
      grading={savingForGrade || gradeMutation.isPending}
      savingForGrade={savingForGrade}
      gradeError={saveGradeError ?? gradeMutation.error}
      gradeBlocked={
        blockedKey === "talk.gradeLimited"
          ? t(
              limit?.retryAt
                ? limit.code === "provider_quota_exhausted"
                  ? "talk.gradeLimited"
                  : "talk.gradeRateLimited"
                : "talk.gradeUnavailable",
              {
                time: limit?.retryAt
                  ? new Date(gradingResumeAt!).toLocaleString(getLocale(), { dateStyle: "medium", timeStyle: "short" })
                  : "",
              },
            )
          : blockedKey
            ? t(blockedKey)
            : null
      }
      onGrade={talkGradeEnabled ? gradeTalkTrack : null}
      onChangeSection={(id, value) => {
        commit({ talkSections: { ...talkSections, [id]: value } });
      }}
      onChangeRating={(value) => {
        commit({ talkRating: value });
      }}
      focusSection={focusSection}
      onFocused={clearFocusSection}
      free={free}
      followups={
        talkDetail &&
        talkGradeEnabled && (
          // Its hardest follow-up first, then the board's own.
          <FollowupRound
            key={`${activeBoardId}:${gradeInputsKey(doc)}`}
            questions={[...new Set([talkDetail.suggestion.hardest_followup, ...buildPushback(scenario, nodes)])].slice(
              0,
              6,
            )}
            saved={doc.talkAssessment?.followups}
            grading={followupMutation.isPending}
            error={followupMutation.error}
            onGrade={gradeFollowups}
          />
        )
      }
    />
  );

  const savedBoardList = {
    boards: savedBoards,
    loading: boardsLoading,
    loadingBoardId,
    loadError: boardLoadError,
    error: boardsError,
    onRetry: () => retryBoards(),
    activeBoardId,
    allScenarios,
    onLoad: requestBoard,
  };

  return (
    <WorkspaceLayout
      mainLabel={t("board.title")}
      fullWidth
      leftFirstOnPhone
      collapsibleLeft
      desktopMainScrollRef={workspaceMainRef}
      lockedHint={creatorOpen ? t("board.lockedHint") : null}
      left={
        <>
          <ScenarioPanel
            scenario={scenario}
            // The free board is not a scenario, so it stays out of the count.
            scenarioCount={allScenarios.length - 1}
            scenarioOptions={scenarioOptions}
            onSwitch={switchScenario}
            board={{ id: activeBoardId, storyId, onStoryChange: (id) => commit({ storyId: id }) }}
            freeBrief={free ? { value: brief, onChange: (value) => commit({ brief: value }) } : null}
            onNewScenario={() => setCreatorOpen(true)}
            onDeleteScenario={() =>
              window.confirm(t("board.deleteScenarioConfirm", { name: scenario.name })) &&
              deleteScenarioMutation.mutate(scenario.id)
            }
            errors={[
              deleteScenarioMutation.error
                ? t("board.deleteFailed", { message: deleteScenarioMutation.error.message })
                : null,
              scenariosError ? t("board.scenariosError") : null,
            ]}
          />

          <SavedBoardsPanel
            open={savedOpen}
            onToggle={setSavedOpen}
            {...savedBoardList}
            onDelete={(id) => deleteBoardMutation.mutate(id)}
            deleteError={deleteBoardMutation.error}
          />
        </>
      }
      right={
        <>
          {/* Right rail: the score first, then the round; inspectors sit beside the canvas (rule 13). */}
          {!free && !sprinting && (
            <ScorePanel
              result={result}
              reasoning={talkDetail ? talkGrade : null}
              written={talkAnswered}
            />
          )}

          {round.started ? (
            <div ref={timerRef}>
              <DesignTimer
                round={round}
                onFinishSprint={() => finishSprint(false)}
                summary={sprintSummary}
              />
            </div>
          ) : (
            activeWorkflowStep === 1 && (
              <>
                <TimerOffer
                  title={t("timer.offer")}
                  hint={t("timer.offerHint", { minutes: ROUND_MINUTES })}
                  onStart={round.start}
                />
                <TimerOffer
                  title={t("sprint.offer")}
                  hint={t("sprint.offerHint")}
                  onStart={round.startSprint}
                />
              </>
            )
          )}
          {/* The trend belongs where a sprint starts and where one just ended. */}
          {!free && (round.sprint || activeWorkflowStep === 1) && (
            <SprintLog
              sprints={sprints}
              saveError={addSprintMutation.error}
            />
          )}

          {/* In fullscreen the rail is off screen, so the editors float inside the canvas instead. */}
          {!isFullscreen && inspectors}

          {/* In fullscreen the rail is off screen, so the talk track floats over the canvas. */}
          {talkOpen && !isFullscreen && talkTrack}
        </>
      }
    >
      <div style={cssVars}>
        {setupNote && !creatorOpen && (
          <p
            role="status"
            className={styles.setupNote}
          >
            {t("board.setupNote")}
            <button
              type="button"
              className={styles.setupNoteClose}
              onClick={() => setSetupNote(false)}
              aria-label={t("board.setupNoteDismiss")}
            >
              ×
            </button>
          </p>
        )}
        {creatorOpen ? (
          // Creating a scenario is a task: it takes the main column and locks the rails (rules 8, 10).
          <div style={workspaceFocusStyle}>
            <button
              type="button"
              onClick={() => setCreatorOpen(false)}
              style={{
                marginBottom: 14,
                padding: 0,
                background: "transparent",
                border: "none",
                color: colors.accentBright,
                fontSize: font.size.body,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {t("board.back")}
            </button>
            <ScenarioForm
              onSave={(form) => saveScenarioMutation.mutate(form)}
              onCancel={() => setCreatorOpen(false)}
              saving={saveScenarioMutation.isPending}
              error={saveScenarioMutation.error}
            />
          </div>
        ) : (
          <>
            {!free && (
              <>
                <WorkflowSteps
                  activeStep={activeWorkflowStep}
                  action={explaining || kind === "evaluate" ? null : primaryAction}
                  primary={nextAction}
                  round={round.started && !timerVisible ? round : null}
                />
                <div>
                  <BoardNextUp
                    stepCopy={stepCopy}
                    onViewEvaluation={explaining && result ? showEvaluation : undefined}
                  />
                </div>
              </>
            )}

            <BoardToolbar
              status={{
                text: statusText,
                dirty: saveFailed,
                saving,
                saved: Boolean(activeBoardId) && !isDirty && !saveBoardMutation.isPending,
              }}
              history={{
                canUndo: board.canUndo,
                canRedo: board.canRedo,
                onUndo: undo,
                onRedo: redo,
              }}
              talk={{ open: talkOpen, answered: talkAnswered, onToggle: () => setTalkOpen((value) => !value) }}
              save={{ pending: saveBoardMutation.isPending, onSave: saveBoard }}
              onClear={clearBoard}
              arrows={{
                options: edges.map((edge) => ({
                  label: `${nodeName(edge.from)} → ${nodeName(edge.to)}${edge.protocol ? ` · ${edge.protocol === "Unspecified" ? t("edge.unspecified") : edge.protocol}` : ""}`,
                  value: edge.id,
                })),
                selectedId: inspectingEdgeId,
                onSelect: (id) => (id ? inspectEdge(id) : setInspectingEdgeId(null)),
              }}
            />
            {saveErrorMessage && !isFullscreen && <ErrorText margin="0 0 10px">{saveErrorMessage}</ErrorText>}

            {feedbackTarget && (
              <div
                role="status"
                className={styles.feedbackFocus}
              >
                <div>
                  <strong>{feedbackTarget.label}</strong>
                  <p>
                    {t(feedbackTarget.missing ? "board.feedbackMissing" : "board.feedbackLocated", {
                      nodes: feedbackTarget.nodeIds.length,
                      edges: feedbackTarget.edgeIds.length,
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedbackTarget(null)}
                  aria-label={t("common.close")}
                >
                  ×
                </button>
              </div>
            )}
            <div
              className={styles.editor}
              ref={editorRef}
              data-fullscreen={isFullscreen || undefined}
              onKeyDownCapture={onStyleShortcut}
            >
              <BoardSurface
                canvasRef={canvasRef}
                view={view}
                fullscreen={isFullscreen}
                backdrop={
                  <BoardHint
                    connectFromName={connectFrom ? nodeName(connectFrom) : null}
                    tool={tool}
                    groupSize={group.length}
                    selected={styleTarget?.type ?? null}
                    empty={nodes.length === 0}
                  />
                }
                onPointerMove={pointer.moveConnectionIfActive}
                onPointerUp={pointer.finishConnectionIfActive}
                onPointerCancel={pointer.cancelPointer}
                // A click that ends a pan is not a click on the board.
                onCanvasClick={(onSurface, e) => {
                  if (pointer.consumeGroupGrab() || consumePan() || !onSurface) return;
                  setStyleTargetId(null);
                  setGroup([]);
                  if (tool === "text") addText(e.clientX, e.clientY);
                  else cancelConnection();
                }}
                // Double clicking bare board starts a text even with the tool off.
                onCanvasDoubleClick={(onSurface, e) => {
                  if (onSurface) addText(e.clientX, e.clientY);
                }}
                textTool={tool === "text"}
                controls={
                  <>
                    {(tool === "arrow" || tool === "line") && (
                      <DrawLayer
                        toBoard={boardPoint}
                        onDraft={(p) => setArrowDraft(p)}
                        onDone={addArrow}
                      />
                    )}
                    {groupBounds && (
                      <div
                        className={styles.groupBox}
                        style={{
                          left: groupBounds.left * view.scale + view.x,
                          top: groupBounds.top * view.scale + view.y,
                          width: (groupBounds.right - groupBounds.left) * view.scale,
                          height: (groupBounds.bottom - groupBounds.top) * view.scale,
                        }}
                      />
                    )}
                    {selectBox && (
                      <div
                        className={styles.selectBox}
                        style={{
                          left: selectBox.x,
                          top: selectBox.y,
                          width: selectBox.width,
                          height: selectBox.height,
                        }}
                      />
                    )}
                    {/* One top row: the tools on the left, the fullscreen strip on the right. */}
                    <div className={styles.canvasTop}>
                      <div className={styles.canvasTools}>
                        <CanvasTools
                          onAddNode={addNode}
                          onAddShape={addShape}
                          tool={tool}
                          onTool={toggleTool}
                          openRequest={componentsRequest}
                        />
                        {styleTarget && (
                          <StylePanel
                            node={styleTarget}
                            onChange={setStyle}
                            onDelete={() => removeNode(styleTarget.id)}
                          />
                        )}
                      </div>
                      {isFullscreen && (
                        <FullscreenBar
                          status={{ text: statusText, dirty: saveFailed, saving }}
                          save={{ pending: saveBoardMutation.isPending, onSave: saveBoard, error: saveErrorMessage }}
                          load={{
                            open: fullscreenBoardsOpen,
                            onToggle: toggleFullscreenBoards,
                            triggerRef: loadBoardTrigger,
                          }}
                          history={{ canUndo: board.canUndo, canRedo: board.canRedo, onUndo: undo, onRedo: redo }}
                          round={round.started ? round : null}
                          onFinishSprint={sprinting ? () => finishSprint(false) : null}
                          action={
                            explaining && !free
                              ? {
                                  ...viewAction,
                                  onClick: showFullscreenEvaluation,
                                  disabled: !result,
                                  highlight: false,
                                }
                              : kind === "evaluate" && !free
                                ? null
                                : fullscreenAction
                          }
                          primary={free ? null : fullscreenNextAction}
                          talk={{ open: talkOpen, onToggle: toggleFullscreenTalk, restoreRef: restoreTalkRef }}
                        />
                      )}
                      <BoardHelp fullscreen={isFullscreen} />
                    </div>
                    {isFullscreen && (
                      <>
                        {fullscreenBoardsOpen && (
                          <FloatingPanel
                            label={t("board.savedBoards")}
                            onClose={closeFullscreenBoards}
                            focusOnOpen
                          >
                            <SavedBoardsContent {...savedBoardList} />
                          </FloatingPanel>
                        )}
                        <FloatingPanel
                          key={diagramDocument.current}
                          label={t("talk.title")}
                          onClose={minimizeTalk}
                          hidden={!talkOpen}
                          minimize
                          focusOnOpen
                        >
                          {talkTrack}
                        </FloatingPanel>
                        {evaluationOpen && !talkOpen && evaluationResults && (
                          <FloatingPanel
                            label={t("board.evaluateDesign")}
                            onClose={() => setEvaluationOpen(false)}
                            focusOnOpen
                          >
                            {evaluationResults}
                          </FloatingPanel>
                        )}
                        <div className={styles.fullscreenInspector}>{inspectors}</div>
                      </>
                    )}
                    <ViewportControls
                      scale={view.scale}
                      onZoomIn={() => zoomStep(1)}
                      onZoomOut={() => zoomStep(-1)}
                      onReset={resetZoom}
                      onFit={fitDiagram}
                      isFullscreen={isFullscreen}
                      onToggleFullscreen={canFullscreen ? toggleFullscreen : null}
                      notice={fullscreenBlocked ? t("board.fullscreenBlocked") : null}
                    />
                  </>
                }
              >
                <BoardEdges
                  edges={edges}
                  nodeById={nodeById}
                  selectedId={inspectingEdgeId}
                  highlightedIds={feedbackTarget?.edgeIds ?? []}
                  connectDrag={connectDrag}
                  onToggle={(id) => setInspectingEdgeId((current) => (current === id ? null : id))}
                  size={WORLD}
                />
                <BoardFreeArrows
                  arrows={nodes.filter((n) => n.type === "arrow")}
                  isSelected={isSelected}
                  groupDrag={{
                    ids: group,
                    down: pointer.onNodePointerDown,
                    move: pointer.onNodePointerMove,
                    up: pointer.onNodePointerUp,
                  }}
                  onPick={(id) => select([id])}
                  draft={arrowDraft && { ...arrowDraft, heads: tool === "line" ? "none" : "end" }}
                  size={WORLD}
                  toBoard={boardPoint}
                  autoPan={autoPan}
                  stopAutoPan={stopAutoPan}
                  onSelect={selectOne}
                  onMove={(id, points) => patchNode(id, points)}
                  onRemove={removeNode}
                />
                {nodes
                  .filter((n) => n.type !== "arrow")
                  .map((n) =>
                    n.type === "text" ? (
                      <BoardTextNote
                        key={n.id}
                        node={n}
                        drag={dragFor(n)}
                        onNudge={(dx, dy) => patchNode(n.id, { x: Math.max(0, n.x + dx), y: Math.max(0, n.y + dy) })}
                        onRemove={() => removeNode(n.id)}
                        onLabel={(label) => patchNode(n.id, { label })}
                        onSelect={() => selectOne(n.id)}
                        selected={group.includes(n.id)}
                      />
                    ) : n.type === "box" ? (
                      <BoardShape
                        key={n.id}
                        node={n}
                        selected={isSelected(n.id)}
                        connectedSides={wiredSides.get(n.id)}
                        isSource={connectFrom === n.id}
                        drag={dragFor(n)}
                        connect={{
                          start: (e, side) => pointer.startConnection(e, n, side),
                          move: pointer.moveConnectionIfActive,
                          finish: pointer.finishConnectionIfActive,
                        }}
                        toBoard={boardPoint}
                        onActivate={() => pointer.onNodeClick(n)}
                        onNudge={(dx, dy) => patchNode(n.id, { x: Math.max(0, n.x + dx), y: Math.max(0, n.y + dy) })}
                        onRemove={() => removeNode(n.id)}
                        onLabel={(label) => patchNode(n.id, { label })}
                        onResize={(r) => patchNode(n.id, r)}
                        onSelect={() => selectOne(n.id)}
                      />
                    ) : (
                      <BoardNodeCard
                        key={n.id}
                        node={n}
                        isSource={connectFrom === n.id}
                        inspecting={inspectingId === n.id}
                        highlighted={feedbackTarget?.nodeIds.includes(n.id) ?? false}
                        drag={dragFor(n)}
                        connect={{
                          start: (e, side) => pointer.startConnection(e, n, side),
                          move: pointer.moveConnectionIfActive,
                          finish: pointer.finishConnectionIfActive,
                        }}
                        onActivate={() => pointer.onNodeClick(n)}
                        onNudge={(dx, dy) => patchNode(n.id, { x: Math.max(0, n.x + dx), y: Math.max(0, n.y + dy) })}
                        onRemove={() => removeNode(n.id)}
                        onToggleInspect={() => setInspectingId((current) => (current === n.id ? null : n.id))}
                        selected={isSelected(n.id)}
                        connectedSides={wiredSides.get(n.id)}
                        toBoard={boardPoint}
                        onResize={(r) => patchNode(n.id, r)}
                        onSelect={() => selectOne(n.id)}
                      />
                    ),
                  )}
                <BoardPorts
                  edges={edges}
                  nodeById={nodeById}
                  size={WORLD}
                />
              </BoardSurface>
            </div>

            {/* Once the written round is on offer, the out-loud list would only repeat it. */}
            {!isFullscreen && evaluationResults && (
              <div
                ref={evaluationRef}
                tabIndex={-1}
                aria-label={t("board.eval.title")}
              >
                {evaluationResults}
              </div>
            )}
          </>
        )}
      </div>
    </WorkspaceLayout>
  );
}
