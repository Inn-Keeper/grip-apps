import { TALK_TRACK_SECTIONS } from "@grip/core/talkTrack";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { REVIEW_SCORE, SHIP_SCORE } from "./constants";
import { VERDICTS } from "./talkVerdicts";
import styles from "./TalkTrack.module.css";
import type { TalkGradeResult } from "./types";

type Props = {
  answered: string[];
  grade: number | null;
  rating: number | null;
  gradeDetail: TalkGradeResult | null;
  /** Opens a section: its feedback once graded, its field before that. */
  onOpen: (id: string) => void;
};

// The talk track's status at a glance: drafted, graded and self-rated, then one segment per section.
export function TalkSummary({ answered, grade, rating, gradeDetail, onOpen }: Props) {
  const gradeColor =
    grade === null
      ? undefined
      : grade >= SHIP_SCORE
        ? colors.successBright
        : grade >= REVIEW_SCORE
          ? colors.warningBright
          : colors.dangerBright;
  const tile = (label: string, value: string | null, color?: string) => (
    <div className={styles.tile}>
      <dt>{label}</dt>
      <dd
        data-empty={value === null || undefined}
        style={value === null ? undefined : { color }}
      >
        {value ?? t("talk.tileEmpty")}
      </dd>
    </div>
  );
  return (
    <>
      <dl className={styles.tiles}>
        {tile(t("talk.tileDrafted"), `${answered.length}/${TALK_TRACK_SECTIONS.length}`)}
        {tile(t("talk.tileReasoning"), grade === null ? null : `${grade}%`, gradeColor)}
        {tile(t("talk.tileSelf"), rating === null ? null : String(rating))}
      </dl>
      <div className={styles.segments}>
        {TALK_TRACK_SECTIONS.map((section, index) => {
          const verdict = gradeDetail?.suggestion.sections.find((item) => item.section === section.id)?.verdict;
          const drafted = answered.includes(section.id);
          // Before grading a segment only says whether the section has text.
          const tealed = !verdict && drafted;
          const color =
            verdict && verdict !== "missing" ? VERDICTS[verdict].color : tealed ? undefined : colors.borderSoft;
          const status = verdict ? t(VERDICTS[verdict].key) : t(drafted ? "talk.statusDrafted" : "talk.statusEmpty");
          return (
            <button
              key={section.id}
              type="button"
              className={styles.segment}
              data-drafted={tealed || undefined}
              style={{
                background: color,
                ["--i" as string]: index,
              }}
              aria-label={t("talk.segment", { label: section.label, status })}
              title={`${section.label}: ${status}`}
              onClick={() => onOpen(section.id)}
            />
          );
        })}
      </div>
    </>
  );
}
