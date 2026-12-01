import { t } from "@grip/core/i18n";
import { boardHint } from "./hintState.js";
import type { Tool } from "./boardControls";
import styles from "./ArchBoard.module.css";

type Key = Parameters<typeof t>[0];

const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

type Props = {
  connectFromName: string | null;
  tool: Tool | null;
  groupSize: number;
  selected: string | null;
  empty: boolean;
};

// One muted line under the tools row; keyed by text so each change fades in. Not a live region: it changes on every click.
export function BoardHint({ connectFromName, tool, groupSize, selected, empty }: Props) {
  const key = boardHint({ connecting: !!connectFromName, tool, groupSize, selected, empty, touch }) as Key | null;
  if (!key) return null;
  const text = t(key, { name: connectFromName ?? "" });
  return (
    <p key={text} className={styles.boardHint}>
      {text}
    </p>
  );
}
