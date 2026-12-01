import { useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { t } from "@grip/core/i18n";
import { BrandIcon } from "./BrandIcon";
import { Tip } from "../archBoard/Tip";
import { colors, font, layout, shadow } from "../lib/tokens";
import styles from "./WorkspaceLayout.module.css";

type WorkspaceLayoutProps = {
  left: ReactNode;
  children: ReactNode;
  right: ReactNode;
  mainLabel?: string;
  density?: "normal" | "compact";
  // Space to keep clear under the left rail, e.g. for Poe fixed at the bottom-left.
  leftRailBottomInset?: number;
  // While a focused task runs, both rails lock (rule 10) and this hint says why.
  lockedHint?: string | null;
  // Ignore the page max width, e.g. for the Arch Board canvas.
  fullWidth?: boolean;
  // Phones show the left rail above the content, for a brief the content depends on.
  leftFirstOnPhone?: boolean;
  desktopMainScrollRef?: Ref<HTMLElement>;
  // Lets the left rail fold away so the main column takes its room, e.g. the Arch Board canvas.
  collapsibleLeft?: boolean;
};

// Main workspace layout with 3 columns: left rail, main content, right rail. The rails can be locked (inert) with a hint.
export function WorkspaceLayout({
  left,
  children,
  right,
  mainLabel = "Workspace",
  density = "normal",
  leftRailBottomInset,
  lockedHint,
  fullWidth,
  leftFirstOnPhone,
  desktopMainScrollRef,
  collapsibleLeft,
}: WorkspaceLayoutProps) {
  const [leftCollapsed, setLeftCollapsed] = useState(!!collapsibleLeft);
  const compact = density === "compact";

  return (
    <main
      className={`${styles.shell}${leftFirstOnPhone ? ` ${styles.leftFirst}` : ""}${desktopMainScrollRef ? ` ${styles.mainScroll}` : ""}${leftCollapsed ? ` ${styles.leftCollapsed}` : ""}`}
      style={
        {
          background: colors.bg,
          ...(fullWidth && { "--page-max": "none" }),
          "--workspace-top": `${layout.workspaceTop}px`,
          "--workspace-bottom-inset": `${layout.workspaceBottomInset}px`,
          "--workspace-left-bottom-inset": `${leftRailBottomInset ?? layout.workspaceBottomInset}px`,
          "--workspace-gap": compact ? "18px" : "22px",
          "--workspace-padding": compact ? "18px 24px 40px" : "22px 24px 44px",
          "--workspace-rail-min": `${layout.workspaceRailMin}px`,
          "--workspace-left-rail-max": `${layout.workspaceLeftRailMax}px`,
          "--workspace-right-rail-min": `${layout.workspaceRightRailMin}px`,
          "--workspace-right-rail-max": `${layout.workspaceRightRailMax}px`,
        } as CSSProperties
      }
    >
      <aside className={`${styles.rail} ${styles.leftRail}`}>
        {collapsibleLeft && (
          <button
            type="button"
            className={styles.collapseToggle}
            aria-expanded={!leftCollapsed}
            aria-label={t(leftCollapsed ? "workspace.showPanel" : "workspace.hidePanel")}
            onClick={() => setLeftCollapsed((value) => !value)}
          >
            <BrandIcon
              name={leftCollapsed ? "panelOpen" : "panelClose"}
              color="currentColor"
              size={16}
            />
            <Tip
              label={t(leftCollapsed ? "workspace.showPanel" : "workspace.hidePanel")}
              align="start"
            />
          </button>
        )}
        {lockedHint && (
          <p
            role="status"
            style={{
              margin: 0,
              padding: "0 4px",
              color: colors.textDim,
              fontSize: font.size.small,
              fontWeight: 600,
            }}
          >
            {lockedHint}
          </p>
        )}
        <RailContent locked={!!lockedHint}>{left}</RailContent>
      </aside>
      <section
        ref={desktopMainScrollRef}
        aria-label={mainLabel}
        className={styles.main}
      >
        {children}
      </section>
      <aside className={`${styles.rail} ${styles.rightRail}`}>
        <RailContent locked={!!lockedHint}>{right}</RailContent>
      </aside>
    </main>
  );
}

type WorkspacePanelProps = { children: ReactNode; tone?: "default" | "sunken"; style?: CSSProperties };

// Floating card-like panel with a border and optional sunken tone.
export function WorkspacePanel({ children, tone = "default", style }: WorkspacePanelProps) {
  return (
    <div
      style={{
        background: tone === "sunken" ? colors.well : colors.surface,
        border: `1px solid ${colors.borderDeep}`,
        borderRadius: 6,
        boxShadow: tone === "sunken" ? undefined : shadow.card,
        padding: 18,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

type WorkspaceTitleProps = { icon: ReactNode; title: string; subtitle?: string; right?: ReactNode };

export function WorkspaceTitle({ icon, title, subtitle, right }: WorkspaceTitleProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
      }}
    >
      {icon}
      <div
        style={{
          flex: 1,
          minWidth: 0,
        }}
      >
        <h2
          style={{
            margin: 0,
            color: colors.textBright,
            fontSize: font.size.body,
            // 700, not 800: at 13px Inter's heaviest weight closes up the letter gaps (DESIGN.md: 800 is for hero numbers).
            fontWeight: 700,
          }}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            style={{
              margin: "4px 0 0",
              color: colors.textFaint,
              fontSize: font.size.label,
              lineHeight: 1.45,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
      {right}
    </div>
  );
}

// Keeps the rail's column gap; when locked, the rail can't be reached by mouse, keyboard or screen reader.
function RailContent({ locked, children }: { locked: boolean; children: ReactNode }) {
  return (
    <div
      inert={locked}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        opacity: locked ? 0.45 : 1,
        transition: "opacity 200ms ease",
      }}
    >
      {children}
    </div>
  );
}
