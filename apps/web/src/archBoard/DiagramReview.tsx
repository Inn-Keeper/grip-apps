import { useId } from "react";
import { t } from "@grip/core/i18n";
import styles from "./ArchBoard.module.css";

export type DiagramTarget = { kind: "node" | "edge"; id: string };
export type DiagramFinding = { impact: string; next_step: string; target: DiagramTarget | null };

export function DiagramReview({
  findings,
  stale,
  pending,
  blocked,
  error,
  onReview,
  onInspect,
}: {
  findings?: DiagramFinding[];
  stale: boolean;
  pending: boolean;
  blocked: string | null;
  error: string | null;
  onReview: () => void;
  onInspect: (target: DiagramTarget) => void;
}) {
  const blockedId = useId();
  return (
    <section
      className={styles.diagramReview}
      aria-label={t("board.reviewDiagram")}
    >
      <button
        type="button"
        className={styles.zoomButton}
        disabled={pending || Boolean(blocked)}
        aria-describedby={blocked ? blockedId : undefined}
        onClick={onReview}
      >
        {t(pending ? "board.reviewPending" : "board.reviewDiagram")}
      </button>
      {blocked && <p id={blockedId}>{blocked}</p>}
      {!blocked && error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {stale ? (
          <p>{t("board.reviewStale")}</p>
        ) : (
          findings &&
          (findings.length === 0 ? (
            <p>{t("board.reviewClear")}</p>
          ) : (
            <ol>
              {findings.map(({ impact, next_step, target }, i) => (
                <li key={i}>
                  <strong>{impact}</strong>
                  <p>{next_step}</p>
                  {target && (
                    <button
                      type="button"
                      className={styles.zoomButton}
                      onClick={() => onInspect(target)}
                    >
                      {t("board.reviewInspect")}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ))
        )}
      </div>
    </section>
  );
}
