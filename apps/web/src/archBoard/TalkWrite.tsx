import type React from "react";
import { useEffect, useRef } from "react";
import { SELF_RATING_MAX, TALK_TRACK_SECTIONS } from "@grip/core/talkTrack";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { AbbrText } from "../components/AbbrText";
import { BrandIcon } from "../components/BrandIcon";
import { ErrorText } from "../components/ErrorText";
import spinner from "../components/Spinner.module.css";
import boardStyles from "./ArchBoard.module.css";
import styles from "./TalkTrack.module.css";
import { TalkRows } from "./TalkRows";

export type GradeControls = {
  grade: number | null;
  grading: boolean;
  savingForGrade: boolean;
  error: (Error & { status?: number; code?: string }) | null;
  /** Localized reason grading is unavailable right now, or null when it is ready. */
  blocked: string | null;
  /** Null when VITE_AI_URL is unset, which hides the action entirely. */
  onGrade: (() => void) | null;
};

type Props = {
  sections: Record<string, string>;
  answered: string[];
  rating: number | null;
  onChangeSection: (id: string, value: string) => void;
  onChangeRating: (value: number | null) => void;
  grade: GradeControls;
  rowRefs: Record<string, HTMLDetailsElement | null>;
  fieldRefs: Record<string, HTMLTextAreaElement | null>;
};

// The writing side: one row per section, the self-rating and the grade action.
export function TalkWrite({
  sections,
  answered,
  rating,
  onChangeSection,
  onChangeRating,
  grade,
  rowRefs,
  fieldRefs,
}: Props) {
  const rows = TALK_TRACK_SECTIONS.map((section) => {
    const covered = answered.includes(section.id);
    return {
      id: section.id,
      summary: (
        <>
          <BrandIcon
            name={covered ? "check" : "board"}
            color={covered ? colors.successBright : colors.textFaint}
            size={13}
          />
          <span className={styles.label}>{section.label}</span>
        </>
      ),
      body: (
        <>
          <span className={styles.hint}>
            <AbbrText>{section.hint}</AbbrText>
          </span>
          <textarea
            ref={(el) => {
              fieldRefs[section.id] = el;
            }}
            aria-label={section.label}
            className={styles.field}
            data-covered={covered || undefined}
            value={sections[section.id] ?? ""}
            onChange={(e) => onChangeSection(section.id, e.target.value)}
            rows={4}
          />
        </>
      ),
    };
  });

  return (
    <>
      <TalkRows
        rows={rows}
        rowRefs={rowRefs}
      />
      <div className={styles.rating}>
        <span
          className={styles.ratingLabel}
          title={t("talk.ratingHint")}
        >
          {t("talk.ratingLabel")}
        </span>
        {Array.from({ length: SELF_RATING_MAX }, (_, i) => i + 1).map((value) => (
          <button
            key={value}
            type="button"
            className={styles.ratingButton}
            aria-pressed={rating === value}
            onClick={() => onChangeRating(rating === value ? null : value)}
          >
            {value}
          </button>
        ))}
      </div>
      {grade.onGrade && (
        <GradeAction
          {...grade}
          onGrade={grade.onGrade}
        />
      )}
    </>
  );
}

// Plain words for what went wrong; the service's own message stays out of the UI.
const errorKey = (error: { code?: string }) => {
  switch (error.code) {
    case "board_save_conflict":
      return "board.saveConflict";
    case "board_save_failed":
      return "talk.gradeSaveFailed";
    case "board_changed":
      return "talk.gradeBoardChanged";
    case "provider_unavailable":
      return "talk.gradeUnreachable";
    case "authentication_required":
      return "talk.gradeSignIn";
    default:
      return "talk.gradeRetry";
  }
};

function GradeAction({
  grade,
  grading,
  savingForGrade,
  error,
  blocked,
  onGrade,
}: GradeControls & { onGrade: () => void }) {
  const errorRef = useRef<HTMLDivElement>(null);
  // The panel can be taller than the screen; bring a new error into view next to the button.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);
  return (
    <div className={styles.grade}>
      {/* The step this panel exists for: it shines until the reasoning has a grade. */}
      <button
        type="button"
        onClick={onGrade}
        disabled={grading || blocked !== null}
        aria-busy={grading}
        className={`${boardStyles.railAction}${!grading && !blocked && grade === null ? ` ${boardStyles.railActionShine}` : ""}`}
        style={
          {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            width: "100%",
            padding: "11px 16px",
            background: blocked ? "transparent" : colors.accent,
            border: `1px solid ${blocked ? colors.borderSoft : colors.accent}`,
            borderRadius: 10,
            color: blocked ? colors.textDim : colors.onAccent,
            fontSize: "var(--fs-body)",
            fontWeight: 700,
            cursor: grading || blocked ? "default" : "pointer",
            ["--twinkle-color" as string]: colors.accentBright,
          } as React.CSSProperties
        }
      >
        {grading ? (
          <span
            aria-hidden="true"
            className={spinner.spinner}
          />
        ) : (
          <BrandIcon
            name="spark"
            color={blocked ? colors.textDim : colors.onAccent}
            size={16}
          />
        )}
        {grading ? t(savingForGrade ? "talk.gradeSaving" : "talk.grading") : t("talk.gradeAction")}
      </button>
      {/* Right under the button that was clicked; a 429 is already explained by the blocked line. */}
      <div ref={errorRef}>
        {error && error.status !== 429 && <ErrorText margin="0">{t(errorKey(error))}</ErrorText>}
      </div>
      {/* Rule 13: the reason sits next to the button that was clicked. */}
      <span
        aria-live="polite"
        className={styles.hint}
      >
        {blocked ?? (grade === null ? t("talk.gradeHint") : t("talk.gradeScore"))}
      </span>
    </div>
  );
}
