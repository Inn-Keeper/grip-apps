import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import { t } from "@grip/core/i18n";
import styles from "./TalkTrack.module.css";

export type Row = { id: string; summary: ReactNode; body: ReactNode };

// Collapsible rows shared by both tabs. Rows that share a `name` are an exclusive
// accordion in the browser itself; "Expand all" drops the name so every row can stay open.
export function TalkRows({ rows, rowRefs }: { rows: Row[]; rowRefs: Record<string, HTMLDetailsElement | null> }) {
  const name = useId();
  const [all, setAll] = useState(false);
  // After the render that drops the shared name, or the browser would close all but one again.
  useLayoutEffect(() => {
    for (const row of rows) {
      const el = rowRefs[row.id];
      if (el) el.open = all;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a toggle press opens or closes every row
  }, [all]);
  const toggleAll = () => setAll(!all);
  return (
    <>
      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.expand}
          aria-pressed={all}
          onClick={toggleAll}
        >
          {t(all ? "talk.collapseAll" : "talk.expandAll")}
        </button>
      </div>
      {rows.map((row) => (
        <details
          key={row.id}
          name={all ? undefined : name}
          className={styles.row}
          ref={(el) => {
            rowRefs[row.id] = el;
          }}
        >
          <summary>{row.summary}</summary>
          <div className={styles.body}>{row.body}</div>
        </details>
      ))}
    </>
  );
}
