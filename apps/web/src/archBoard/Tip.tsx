import type { CSSProperties } from "react";
import { colors } from "../lib/tokens";
import styles from "./Tip.module.css";

const vars = {
  "--tip-border": colors.borderSoft,
  "--tip-bg": colors.bgDeep,
  "--tip-text": colors.text,
} as CSSProperties;

type Props = { label: string; keys?: string; side?: "below" | "above"; align?: "center" | "start" | "end" };

// Styled hover/focus tip, rendered inside its button so toolbars keep their direct-child buttons.
// aria-hidden: the button's aria-label and aria-keyshortcuts already say the same.
export function Tip({ label, keys, side = "below", align = "center" }: Props) {
  return (
    <span
      className={styles.tip}
      data-side={side}
      data-align={align}
      style={vars}
      aria-hidden="true"
    >
      {label}
      {keys && <kbd className={styles.keys}>{keys}</kbd>}
    </span>
  );
}
