import { useEffect, useRef, type CSSProperties } from "react";
import { t } from "@grip/core/i18n";
import { alpha, colors, font } from "../lib/tokens";
import { formatClock } from "@grip/core/designTimer";
import { BrandIcon } from "../components/BrandIcon";
import styles from "./ArchBoard.module.css";
import type { DesignRound } from "./useDesignRound";
import { WORKFLOW_STEPS, stepState } from "@grip/core/workflowState";

export type RailAction = {
  label: string;
  icon: string;
  onClick: () => void;
  disabled: boolean;
  /** False once the action has been taken, which stops the shine. */
  highlight: boolean;
};

/** The whole journey. Finished steps stay on screen, marked done. */
export function WorkflowSteps({
  activeStep,
  action,
  primary,
  round,
}: {
  activeStep: number;
  /** The current step shortcut. */
  action: RailAction | null;
  primary: Omit<RailAction, "highlight">;
  /** The running round, only while its panel is off screen. One progress surface. */
  round: DesignRound | null;
}) {
  const rail = useRef<HTMLDivElement>(null);

  // Publish the real height: the pills wrap on narrow screens, so a fixed value
  // would leave scrolled-to content either clipped or floating.
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    const publish = () => document.documentElement.style.setProperty("--rail-h", `${node.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--rail-h");
    };
  }, []);

  return (
    <div
      ref={rail}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
        // Sticky so evaluating, which scrolls the results into view, cannot take
        // the sense of progress off screen with it. --rail-h in index.html keeps
        // scroll targets clear of it, so it hides nothing (rule 7).
        position: "sticky",
        top: "var(--workspace-main-sticky-top, var(--header-h, 0px))",
        // Above .zoomControls (z-index 2): that control belongs to the canvas,
        // and once the canvas has scrolled past there is nothing to zoom.
        zIndex: 3,
        padding: "6px 0 10px",
        background: colors.bg,
      }}
    >
      <ol
        aria-label={t("board.railLabel")}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          flexWrap: "wrap",
          // Keep the steps together when they wrap beneath the main action.
          flex: "1 1 270px",
          minWidth: 0,
          margin: 0,
          padding: 0,
          listStyle: "none",
        }}
      >
        {WORKFLOW_STEPS.map(({ step, labelKey }) => {
          const state = stepState(step, activeStep);
          const done = state === "done";
          const current = state === "current";
          return (
            <li
              key={step}
              aria-current={current ? "step" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                minHeight: 24,
                padding: "3px 10px 3px 6px",
                borderRadius: 999,
                // Only the current step gets a light edge (rule 22).
                border: `1px solid ${current ? colors.accent : "transparent"}`,
                background: current ? alpha(colors.accent, 0.1) : "transparent",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: done ? colors.successBright : current ? colors.accent : "transparent",
                  border: done || current ? "none" : `1px solid ${colors.borderSoft}`,
                  color: done || current ? colors.onAccent : colors.textFaint,
                  fontSize: font.size.caption,
                  fontWeight: 700,
                  lineHeight: 1,
                }}
              >
                {done ? "✓" : step}
              </span>
              <span
                style={{
                  fontSize: font.size.label,
                  fontWeight: current ? 800 : 600,
                  color: current ? colors.textBright : done ? colors.textDim : colors.textFaint,
                }}
              >
                {t(labelKey as Parameters<typeof t>[0])}
              </span>
            </li>
          );
        })}
      </ol>
      {round && (
        <span
          aria-label={round.overrun ? t("timer.overtime") : round.phase.label}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            flex: "0 0 auto",
            padding: "3px 10px",
            borderRadius: 999,
            border: `1px solid ${round.overrun ? alpha(colors.danger, 0.33) : colors.borderSoft}`,
            background: colors.surface,
            fontSize: font.size.label,
          }}
        >
          <span
            style={{
              fontWeight: 700,
              color: round.overrun ? colors.dangerBright : colors.textBright,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {round.overrun ? formatClock(-round.overrunMs) : formatClock(round.remainingMs)}
          </span>
          <span style={{ color: colors.textFaint }}>{round.overrun ? t("timer.overtime") : round.phase.label}</span>
        </span>
      )}
      {action && (
        <button
          type="button"
          className={`${styles.railAction}${action.highlight && primary.disabled ? ` ${styles.railActionShine}` : ""}`}
          onClick={action.onClick}
          disabled={action.disabled}
          style={
            {
              display: "flex",
              alignItems: "center",
              gap: 6,
              flex: "0 0 auto",
              padding: "6px 14px",
              background: primary.disabled ? colors.accent : colors.surface,
              border: `1px solid ${primary.disabled ? "transparent" : colors.borderSoft}`,
              borderRadius: 8,
              color: primary.disabled ? colors.onAccent : colors.textDim,
              fontSize: font.size.small,
              fontWeight: 700,
              cursor: action.disabled ? "default" : "pointer",
              opacity: action.disabled ? 0.6 : 1,
              ["--twinkle-color" as string]: colors.accentBright,
            } as CSSProperties
          }
        >
          <BrandIcon
            name={action.icon}
            color={primary.disabled ? colors.onAccent : colors.textDim}
            size={13}
          />
          {action.label}
        </button>
      )}
      <button
        type="button"
        className={styles.evaluateAction}
        onClick={primary.onClick}
        disabled={primary.disabled}
        style={{
          background: colors.accent,
          color: colors.onAccent,
          fontSize: font.size.bodyLg,
        }}
      >
        <BrandIcon
          name={primary.icon}
          color={colors.onAccent}
          size={18}
        />
        {primary.label}
      </button>
    </div>
  );
}
