import type { ReactNode } from "react";
import { TALK_TRACK_SECTIONS } from "@grip/core/talkTrack";
import { t } from "@grip/core/i18n";
import styles from "./TalkTrack.module.css";
import { TalkRows } from "./TalkRows";
import { VERDICTS } from "./talkVerdicts";
import type { TalkGradeResult } from "./types";

type Props = {
  sections: Record<string, string>;
  grade: number | null;
  gradeDetail: TalkGradeResult | null;
  /** The follow-up round, offered once the reasoning is graded. */
  followups: ReactNode;
  onEdit: (id: string) => void;
  rowRefs: Record<string, HTMLDetailsElement | null>;
};

// The grader's side: a verdict per section, its evidence and gap, then the follow-ups.
export function TalkReview({ sections, grade, gradeDetail, followups, onEdit, rowRefs }: Props) {
  if (!gradeDetail) {
    // A score saved before feedback was stored with it (or by an older app version).
    return <p className={styles.hint}>{t(grade === null ? "talk.reviewEmpty" : "talk.gradeDetailUnavailable")}</p>;
  }
  const rows = TALK_TRACK_SECTIONS.map((section) => {
    const graded = gradeDetail.suggestion.sections.find((item) => item.section === section.id);
    const verdict = graded ? VERDICTS[graded.verdict] : null;
    // "Missing" beside visible text reads as a contradiction. The service's
    // placeholder floor is what happened, so name it.
    const verdictKey =
      graded?.verdict === "missing" && (sections[section.id] ?? "").trim() ? "talk.verdictTooThin" : verdict?.key;
    return {
      id: section.id,
      summary: (
        <>
          <span className={styles.label}>{section.label}</span>
          {verdict && verdictKey && (
            <span
              className={styles.chip}
              style={{ color: verdict.color }}
            >
              {t(verdictKey)}
            </span>
          )}
        </>
      ),
      body: (
        <>
          {/* The quoted span the credit was given for: the grade's evidence. */}
          {graded?.evidence && (
            <span
              className={styles.evidence}
              style={{ color: verdict?.color }}
            >
              <span>{`“${graded.evidence}”`}</span>
            </span>
          )}
          {/* Grading by absence: what an interviewer would still ask here. */}
          {graded && <span className={styles.gap}>{graded.gap}</span>}
          <button
            type="button"
            className={styles.link}
            onClick={() => onEdit(section.id)}
          >
            {t("talk.editSection")}
          </button>
        </>
      ),
    };
  });

  return (
    <>
      {gradeDetail.divergence !== null && gradeDetail.divergence > 0 && (
        <p
          className={styles.hint}
          style={{ color: "var(--c-warning-bright)" }}
        >
          {t("talk.gradeDivergence", { points: gradeDetail.divergence })}
        </p>
      )}
      <TalkRows
        rows={rows}
        rowRefs={rowRefs}
      />
      <details className={styles.followups}>
        <summary>{t("board.pushback")}</summary>
        <div className={styles.followupsBody}>
          <p>
            <strong>{t("talk.gradeFollowup")} </strong>
            {gradeDetail.suggestion.hardest_followup}
          </p>
          {followups}
        </div>
      </details>
    </>
  );
}
