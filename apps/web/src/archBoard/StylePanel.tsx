import { useEffect, useRef, useState } from "react";
import type React from "react";
import {
  ARROW_HEADS,
  FILL_COLORS,
  TEXT_ALIGNS,
  TEXT_COLORS,
  TEXT_SIZES,
  styleOf,
  type FreeStyle,
} from "@grip/core/arch";
import { t } from "@grip/core/i18n";
import { alpha, colors } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import { Tip } from "./Tip";
import { MOD } from "./boardControls";
import styles from "./ArchBoard.module.css";
import { STYLE_SHORTCUTS } from "./freeStyle.js";
import type { BoardNode } from "./types";

type Props = { node: BoardNode; onChange: (patch: FreeStyle) => void; onDelete: () => void };
type Key = Parameters<typeof t>[0];

const SIZE_LABELS: Record<string, string> = { s: "S", m: "M", l: "L", xl: "XL" };
const ALIGN_ICONS = { left: "alignLeft", center: "alignCenter", right: "alignRight" } as const;
const HEAD_GLYPHS: Record<string, string> = { end: "→", both: "↔", none: "—" };

// Bold, italic, underline and strikethrough: one toggle each, drawn in their own style.
const TEXT_TOGGLES = [
  { key: "bold", glyph: "B", css: { fontWeight: 800 }, shortcut: `${MOD} B` },
  { key: "italic", glyph: "I", css: { fontStyle: "italic", fontFamily: "Georgia, serif" }, shortcut: `${MOD} I` },
  { key: "underline", glyph: "U", css: { textDecoration: "underline" }, shortcut: `${MOD} U` },
  { key: "strike", glyph: "S", css: { textDecoration: "line-through" }, shortcut: `${MOD} Shift X` },
] as const;

// Arrow keys walk the buttons (toolbar pattern); Tab still reaches each one.
function moveFocus(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  buttons[(index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
}

type OptionProps = {
  pressed: boolean;
  label: string;
  keys?: string;
  shortcut?: string;
  onClick: () => void;
  children: React.ReactNode;
  style?: React.CSSProperties;
};

function Option({ pressed, label, keys, shortcut, onClick, children, style }: OptionProps) {
  return (
    <button
      type="button"
      className={styles.styleButton}
      aria-pressed={pressed}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      onClick={onClick}
      style={style}
    >
      {children}
      <Tip
        label={label}
        keys={keys}
      />
    </button>
  );
}

function Swatch({ color }: { color: string | null | undefined }) {
  // null: "no fill", drawn as an empty ring.
  return (
    <span
      className={styles.swatch}
      style={{ background: color ?? "transparent" }}
    />
  );
}

type Choice = { key: string; label: string; content: React.ReactNode };

// One button showing the current choice; the rest open in a popover, so the panel fits beside the tools.
function ChoiceMenu({
  label,
  value,
  choices,
  onPick,
  keys,
}: {
  label: string;
  keys?: string;
  value: string;
  choices: Choice[];
  onPick: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = choices.find((choice) => choice.key === value) ?? { key: value, label: value, content: value };
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", closeOutside);
    return () => window.removeEventListener("pointerdown", closeOutside);
  }, [open]);
  return (
    <div
      ref={ref}
      className={styles.colorMenu}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        className={styles.styleButton}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        onClick={() => setOpen(!open)}
      >
        {current.content}
        <BrandIcon
          name="arrowDown"
          color="currentColor"
          size={10}
        />
        <Tip
          label={`${label}: ${current.label}`}
          keys={keys}
        />
      </button>
      {open && (
        <div
          role="group"
          aria-label={label}
          className={`${styles.stylePanel} ${styles.colorMenuList}`}
        >
          {choices.map((choice) => (
            <Option
              key={choice.key}
              pressed={choice.key === current.key}
              label={choice.label}
              onClick={() => {
                onPick(choice.key);
                setOpen(false);
              }}
            >
              {choice.content}
            </Option>
          ))}
        </div>
      )}
    </div>
  );
}

// Style for the selected item. Text, shapes and components: size, colour, alignment, bold, plus fill
// on shapes and components. Arrows and lines: colour, dashed, arrowheads.
// Mouse down never takes focus, so a text being typed stays in edit mode.
export function StylePanel({ node, onChange, onDelete }: Props) {
  const style = styleOf(node);
  const arrow = node.type === "arrow";
  const colorChoices = TEXT_COLORS.map((color) => ({
    key: color,
    label: t(`board.style.color.${color}` as Key),
    content: <Swatch color={colors[color as keyof typeof colors]} />,
  }));
  const alignChoices = TEXT_ALIGNS.map((align) => {
    const a = align as keyof typeof ALIGN_ICONS;
    return {
      key: align,
      label: t(`board.style.align.${align}` as Key),
      content: (
        <BrandIcon
          name={ALIGN_ICONS[a]}
          color="currentColor"
          size={16}
        />
      ),
    };
  });
  const sizeChoices = TEXT_SIZES.map((size) => ({
    key: size,
    label: SIZE_LABELS[size] ?? size,
    content: SIZE_LABELS[size] ?? size,
  }));
  const fillChoices = FILL_COLORS.map((fill) => ({
    key: fill,
    label: fill === "none" ? t("board.style.fill.none") : t(`board.style.color.${fill}` as Key),
    content: <Swatch color={fill === "none" ? null : alpha(colors[fill as keyof typeof colors], 0.4)} />,
  }));
  return (
    <div
      role="toolbar"
      aria-label={t(arrow ? "board.style.arrowPanel" : "board.style.panel")}
      className={styles.stylePanel}
      onKeyDown={moveFocus}
      onMouseDown={(event) => event.preventDefault()}
    >
      {!arrow && (
        <div className={styles.styleGroup}>
          <ChoiceMenu
            label={t("board.style.size")}
            keys={`${MOD} Shift < >`}
            value={style.size}
            choices={sizeChoices}
            onPick={(size) => onChange({ size: size as FreeStyle["size"] })}
          />
        </div>
      )}
      <div className={styles.styleGroup}>
        <ChoiceMenu
          label={t("board.style.color")}
          value={style.color}
          choices={colorChoices}
          onPick={(color) => onChange({ color: color as FreeStyle["color"] })}
        />
        {!arrow && node.type !== "text" && (
          <ChoiceMenu
            label={t("board.style.fill")}
            value={style.fill}
            choices={fillChoices}
            onPick={(fill) => onChange({ fill: fill as FreeStyle["fill"] })}
          />
        )}
      </div>
      {!arrow && (
        <div className={styles.styleGroup}>
          <ChoiceMenu
            label={t("board.style.align")}
            value={style.align}
            choices={alignChoices}
            onPick={(align) => onChange({ align: align as FreeStyle["align"] })}
          />
        </div>
      )}
      {!arrow && (
        <div
          role="group"
          aria-label={t("board.style.text")}
          className={styles.styleGroup}
        >
          {TEXT_TOGGLES.map(({ key, glyph, css, shortcut }) => {
            const label = t(`board.style.${key}`);
            return (
              <Option
                key={key}
                pressed={style[key]}
                label={label}
                keys={shortcut}
                shortcut={STYLE_SHORTCUTS[key]}
                onClick={() => onChange({ [key]: !style[key] })}
                style={css}
              >
                {glyph}
              </Option>
            );
          })}
        </div>
      )}
      {arrow && (
        <div className={styles.styleGroup}>
          <Option
            pressed={style.dashed}
            label={t("board.style.dashed")}
            onClick={() => onChange({ dashed: !style.dashed })}
          >
            <svg
              width="18"
              height="4"
              aria-hidden="true"
            >
              <line
                x1="0"
                y1="2"
                x2="18"
                y2="2"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
            </svg>
          </Option>
        </div>
      )}
      {arrow && (
        <div
          role="group"
          aria-label={t("board.style.heads")}
          className={styles.styleGroup}
        >
          {ARROW_HEADS.map((heads) => (
            <Option
              key={heads}
              pressed={style.heads === heads}
              label={t(`board.style.heads.${heads}` as Key)}
              onClick={() => onChange({ heads: heads as FreeStyle["heads"] })}
            >
              {HEAD_GLYPHS[heads]}
            </Option>
          ))}
        </div>
      )}
      {/* Last, set apart: the one action here that removes rather than restyles. */}
      <div className={styles.styleGroup}>
        <button
          type="button"
          className={`${styles.styleButton} ${styles.deleteButton}`}
          aria-label={t("board.deleteSelected")}
          aria-keyshortcuts="Delete Backspace"
          onClick={onDelete}
        >
          <BrandIcon
            name="trash"
            color="currentColor"
            size={16}
          />
          <Tip
            label={t("board.deleteSelected")}
            keys="Delete"
            align="end"
          />
        </button>
      </div>
    </div>
  );
}
