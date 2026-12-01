import { useQuery } from "@tanstack/react-query";
import {
  FREE_SCENARIO,
  SCENARIOS,
  TYPE_COLORS,
  evaluate,
  isFreeScenario,
  isFreeType,
  meta,
  nodeLabel,
  styleOf,
} from "@grip/core/arch";
import { t } from "@grip/core/i18n";
import { brand, colors, font } from "../lib/tokens";
import { getSharedBoard } from "../lib/api";
import { BrandMark } from "../components/BrandMark";
import { EvalResults } from "./EvalResults";
import { headPoints } from "@grip/core/edgeGeometry";
import type { AugmentedScenario, BoardEdge, BoardNode } from "./types";

const NODE_W = 96;
const NODE_H = 44;
const CANVAS_PAD = 40;

// Read-only SVG snapshot of a board — no gestures, no editing, no auth.
function BoardSnapshot({ nodes, edges }: { nodes: BoardNode[]; edges: BoardEdge[] }) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const maxX = Math.max(...nodes.map((n) => n.x), 0) + NODE_W + CANVAS_PAD;
  const maxY = Math.max(...nodes.map((n) => n.y), 0) + NODE_H + CANVAS_PAD;
  const minX = Math.min(...nodes.map((n) => n.x), 0) - CANVAS_PAD;
  const minY = Math.min(...nodes.map((n) => n.y), 0) - CANVAS_PAD;

  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      style={{
        width: "100%",
        maxHeight: 520,
        background: colors.bgDeep,
        borderRadius: 14,
        border: `1px solid ${colors.borderSoft}`,
      }}
    >
      <defs>
        <marker
          id="share-arrow"
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="4"
          orient="auto"
        >
          <path
            d="M0,0 L8,4 L0,8 z"
            style={{ fill: colors.textFaint }}
          />
        </marker>
      </defs>
      {edges.map((edge) => {
        const from = byId[edge.from];
        const to = byId[edge.to];
        if (!from || !to) return null;
        return (
          <line
            key={edge.id}
            x1={from.x + NODE_W / 2}
            y1={from.y + NODE_H / 2}
            x2={to.x + NODE_W / 2}
            y2={to.y + NODE_H / 2}
            strokeWidth={1.5}
            markerEnd="url(#share-arrow)"
            style={{ stroke: colors.textFaint }}
          />
        );
      })}
      {nodes.map((node) => {
        const spec = meta(node.type);
        const color = TYPE_COLORS[node.type] ?? colors.accent;
        if (node.type === "arrow") {
          const style = styleOf(node);
          const from = { x: node.x, y: node.y };
          const to = { x: node.x2 ?? node.x, y: node.y2 ?? node.y };
          const stroke = colors[style.color];
          return (
            <g key={node.id}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                strokeWidth={1.5}
                strokeDasharray={style.dashed ? "6 4" : undefined}
                style={{ stroke: stroke }}
              />
              {style.heads !== "none" && (
                <polygon
                  points={headPoints(from, to, 8, 4)}
                  style={{ fill: stroke }}
                />
              )}
              {style.heads === "both" && (
                <polygon
                  points={headPoints(to, from, 8, 4)}
                  style={{ fill: stroke }}
                />
              )}
            </g>
          );
        }
        // ponytail: shapes draw as plain rectangles here; diamonds, ellipses and fills are board-only for now.
        if (isFreeType(node.type)) {
          return (
            <g key={node.id}>
              {node.type === "box" && (
                <rect
                  x={node.x}
                  y={node.y}
                  width={NODE_W}
                  height={NODE_H}
                  rx={10}
                  strokeWidth={1.5}
                  style={{
                    fill: colors.surface,
                    stroke: colors.textFaint,
                  }}
                />
              )}
              <text
                x={node.x + NODE_W / 2}
                y={node.y + NODE_H / 2 + 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                style={{ fill: colors.text }}
              >
                {nodeLabel(node)}
              </text>
            </g>
          );
        }
        return (
          <g key={node.id}>
            <rect
              x={node.x}
              y={node.y}
              width={NODE_W}
              height={NODE_H}
              rx={10}
              strokeWidth={1.5}
              style={{
                fill: colors.surface,
                stroke: color,
              }}
            />
            <text
              x={node.x + NODE_W / 2}
              y={node.y + 19}
              textAnchor="middle"
              fontSize={13}
            >
              {spec.emoji}
            </text>
            <text
              x={node.x + NODE_W / 2}
              y={node.y + 34}
              textAnchor="middle"
              fontSize={9}
              fontWeight={700}
              style={{ fill: colors.text }}
            >
              {spec.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function SharedBoardPage({ token }: { token: string }) {
  const {
    data: board,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["shared-board", token],
    queryFn: () => getSharedBoard(token),
    retry: false,
  });

  const free = isFreeScenario(board?.scenarioId);
  const scenario = board
    ? ((free ? FREE_SCENARIO : SCENARIOS.find((s: { id: string }) => s.id === board.scenarioId)) as
        | AugmentedScenario
        | undefined)
    : undefined;
  // A free board has no checklist, so there is nothing to score.
  const result =
    board && scenario && !free ? evaluate(scenario as Parameters<typeof evaluate>[0], board.nodes, board.edges) : null;

  return (
    <div
      style={{
        fontFamily: "'Inter', system-ui, sans-serif",
        minHeight: "100svh",
        background: colors.bg,
        color: colors.text,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "32px 20px 60px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "min(100%, 960px)",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <BrandMark size={24} />
          <span
            style={{
              fontSize: font.size.bodyLg,
              fontWeight: 800,
              color: colors.textBright,
            }}
          >
            {brand.productName}
          </span>
          <span
            style={{
              fontSize: font.size.small,
              color: colors.textFaint,
            }}
          >
            · {t("board.sharedTitle")}
          </span>
        </div>

        {isLoading && (
          <p
            style={{
              color: colors.textFaint,
              fontSize: font.size.body,
            }}
          >
            {t("common.loading")}
          </p>
        )}

        {!isLoading && (error || !board) && (
          <p
            style={{
              color: colors.dangerBright,
              fontSize: font.size.body,
            }}
          >
            {t("board.sharedNotFound")}
          </p>
        )}

        {board && (
          <>
            <div>
              <h1
                style={{
                  margin: "0 0 4px",
                  fontSize: font.size.heading,
                  fontWeight: 700,
                  color: colors.textBright,
                }}
              >
                {board.title}
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: font.size.body,
                  color: colors.textFaint,
                }}
              >
                {scenario ? scenario.name : board.scenarioId} · {t("board.sharedReadOnly")}
              </p>
              {scenario && (
                <p
                  style={{
                    margin: "10px 0 0",
                    fontSize: font.size.body,
                    lineHeight: 1.6,
                    color: colors.textDim,
                    maxWidth: 720,
                  }}
                >
                  {scenario.brief}
                </p>
              )}
            </div>

            <BoardSnapshot
              nodes={board.nodes}
              edges={board.edges}
            />

            {result && scenario ? (
              <EvalResults result={result} />
            ) : (
              !free && (
                <p
                  style={{
                    margin: 0,
                    fontSize: font.size.body,
                    color: colors.textFaint,
                  }}
                >
                  {t("board.sharedScenarioMissing")}
                </p>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
