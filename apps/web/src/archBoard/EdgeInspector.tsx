import { useEffect, useRef } from "react";
import { EDGE_MODES, EDGE_PROTOCOLS, nodeLabel } from "@grip/core/arch";
import { t } from "@grip/core/i18n";
import { alpha, colors, shadow, font } from "../lib/tokens";
import type { BoardEdge, BoardNode } from "./types";

export function EdgeInspector({
  edge,
  from,
  to,
  onChange,
  onRemove,
  onClose,
}: {
  edge: BoardEdge;
  from: BoardNode | undefined;
  to: BoardNode | undefined;
  onChange: (patch: Partial<BoardEdge>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.focus();
  }, [edge.id]);
  const chip = (active: boolean) => ({
    padding: "6px 12px",
    minHeight: 44,
    background: active ? colors.accent : "transparent",
    border: `1px solid ${active ? colors.accent : colors.borderSoft}`,
    borderRadius: 8,
    color: active ? colors.onAccent : colors.textDim,
    fontSize: font.size.small,
    fontWeight: 600,
    cursor: "pointer",
  });

  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label={t("edge.title")}
      style={{
        marginTop: 12,
        padding: "14px 16px",
        background: colors.surface,
        border: `1px solid ${colors.borderSoft}`,
        boxShadow: shadow.card,
        borderRadius: 10,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-end",
        gap: 18,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 3,
          minWidth: 160,
        }}
      >
        <span
          style={{
            fontSize: font.size.label,
            fontWeight: 700,
            color: colors.textDim,
          }}
        >
          {t("edge.title")}
        </span>
        <span
          style={{
            fontSize: font.size.body,
            fontWeight: 700,
            color: colors.textBright,
          }}
        >
          {from ? nodeLabel(from) : "?"} → {to ? nodeLabel(to) : "?"}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 5,
        }}
      >
        <span
          style={{
            fontSize: font.size.label,
            fontWeight: 700,
            color: colors.textDim,
          }}
        >
          {t("edge.mode")}
        </span>
        <div
          style={{
            display: "flex",
            gap: 6,
          }}
        >
          {EDGE_MODES.map((mode: string) => (
            <button
              key={mode}
              onClick={() => onChange({ mode: edge.mode === mode ? undefined : (mode as BoardEdge["mode"]) })}
              aria-pressed={edge.mode === mode}
              style={chip(edge.mode === mode)}
            >
              {mode === "sync" ? t("edge.sync") : t("edge.async")}
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 5,
          flex: 1,
          minWidth: 240,
        }}
      >
        <span
          style={{
            fontSize: font.size.label,
            fontWeight: 700,
            color: colors.textDim,
          }}
        >
          {t("edge.protocol")}
        </span>
        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          {[...EDGE_PROTOCOLS, "Redis (RESP)", "Unspecified"].map((protocol: string) => (
            <button
              key={protocol}
              onClick={() => onChange({ protocol: edge.protocol === protocol ? undefined : protocol })}
              aria-pressed={edge.protocol === protocol}
              style={chip(edge.protocol === protocol)}
            >
              {protocol === "Unspecified" ? t("edge.unspecified") : protocol}
            </button>
          ))}
        </div>
      </div>

      <p
        style={{
          margin: 0,
          color: colors.textFaint,
          fontSize: font.size.small,
          lineHeight: 1.5,
        }}
      >
        {t("edge.protocolHint")}
      </p>
      <div
        style={{
          display: "flex",
          gap: 8,
        }}
      >
        <button
          onClick={onRemove}
          style={{
            padding: "7px 14px",
            background: "transparent",
            border: `1px solid ${alpha(colors.danger, 0.31)}`,
            borderRadius: 8,
            color: colors.dangerBright,
            fontSize: font.size.small,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {t("board.removeConnection")}
        </button>
        <button
          onClick={onClose}
          style={{
            padding: "7px 14px",
            background: "transparent",
            border: `1px solid ${colors.borderSoft}`,
            borderRadius: 8,
            color: colors.textDim,
            fontSize: font.size.small,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {t("common.close")}
        </button>
      </div>
    </section>
  );
}
