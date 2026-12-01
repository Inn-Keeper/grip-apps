import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { scoreTalkTrack } from "@grip/core/talkTrack";
import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import styles from "./TalkTrack.module.css";
import { TalkSummary } from "./TalkSummary";
import { TalkWrite } from "./TalkWrite";
import { TalkReview } from "./TalkReview";
import type { TalkGradeResult } from "./types";

type Tab = "write" | "review";
const TABS: Tab[] = ["write", "review"];

export function TalkTrack({
  sections,
  rating,
  grade,
  gradeDetail,
  grading,
  gradeError,
  savingForGrade,
  gradeBlocked,
  onGrade,
  onChangeSection,
  onChangeRating,
  focusSection,
  onFocused,
  followups = null,
  free = false,
}: {
  sections: Record<string, string>;
  rating: number | null;
  grade: number | null;
  grading: boolean;
  savingForGrade: boolean;
  gradeError: (Error & { status?: number; code?: string }) | null;
  /** Localized reason grading is unavailable right now, or null when it is ready. */
  gradeBlocked: string | null;
  /** Already filtered by gradeState: null once the grade it belongs to is gone. */
  gradeDetail: TalkGradeResult | null;
  /** Null when VITE_AI_URL is unset, which hides the action entirely. */
  onGrade: (() => void) | null;
  onChangeSection: (id: string, value: string) => void;
  onChangeRating: (value: number | null) => void;
  /** A section to put the cursor in, set when the verdict card points at it. */
  focusSection: string | null;
  onFocused: () => void;
  /** The follow-up round, shown under the feedback in Review. */
  followups?: ReactNode;
  /** A free board has no checklist, so the intro can't promise a board score. */
  free?: boolean;
}) {
  const id = useId();
  const [tab, setTab] = useState<Tab>(gradeDetail ? "review" : "write");
  // A section to open once its tab is showing; external requests always mean Write.
  const [target, setTarget] = useState<{ tab: Tab; id: string } | null>(null);
  const rows = useRef<Record<Tab, Record<string, HTMLDetailsElement | null>>>({ write: {}, review: {} });
  const fields = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const { answered } = scoreTalkTrack({ sections, rating });

  useEffect(() => {
    if (!focusSection) return;
    setTarget({ tab: "write", id: focusSection });
    onFocused();
  }, [focusSection, onFocused]);

  // Two passes: switch the tab, then open the row once that tab is rendered.
  useEffect(() => {
    if (!target) return;
    if (tab !== target.tab) {
      setTab(target.tab);
      return;
    }
    const row = rows.current[target.tab][target.id];
    if (row) row.open = true;
    // Focus rather than scroll: this panel lives in the right rail, so scrolling
    // the main column would not reach it, and focus is what a screen reader
    // announces (rule 43). The browser brings a focused field into view itself.
    if (target.tab === "write") fields.current[target.id]?.focus();
    else row?.querySelector("summary")?.focus();
    setTarget(null);
  }, [target, tab]);

  // A grade that just landed is read where it lands.
  const wasGrading = useRef(grading);
  useEffect(() => {
    if (wasGrading.current && !grading && gradeDetail) setTab("review");
    wasGrading.current = grading;
  }, [grading, gradeDetail]);

  const onTabKey = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const next = tab === "write" ? "review" : "write";
    setTab(next);
    document.getElementById(`${id}-${next}-tab`)?.focus();
  };

  return (
    <section
      className={styles.panel}
      aria-labelledby={`${id}-title`}
    >
      <h2
        id={`${id}-title`}
        className={styles.head}
      >
        <BrandIcon
          name="spark"
          color={colors.accentBright}
          size={16}
        />
        {t("talk.title")}
      </h2>
      <TalkSummary
        answered={answered}
        grade={grade}
        rating={rating}
        gradeDetail={gradeDetail}
        onOpen={(section) => setTarget({ tab: gradeDetail ? "review" : "write", id: section })}
      />

      <div
        className={styles.tabs}
        role="tablist"
        aria-label={t("talk.tabsLabel")}
        onKeyDown={onTabKey}
      >
        {TABS.map((name) => (
          <button
            key={name}
            id={`${id}-${name}-tab`}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === name}
            aria-controls={`${id}-${name}`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
          >
            {name === "write"
              ? t("talk.tabWrite")
              : grade === null
                ? t("talk.tabReview")
                : `${t("talk.tabReview")} · ${grade}%`}
          </button>
        ))}
      </div>

      {/* Both panels stay mounted so the rows keep their open state across tab switches. */}
      <div
        id={`${id}-write`}
        role="tabpanel"
        aria-labelledby={`${id}-write-tab`}
        hidden={tab !== "write"}
      >
        <p className={styles.hint}>
          {t(free ? "talk.introFree" : "talk.intro")} {t("talk.draftHint")}
        </p>
        <TalkWrite
          sections={sections}
          answered={answered}
          rating={rating}
          onChangeSection={onChangeSection}
          onChangeRating={onChangeRating}
          grade={{ grade, grading, savingForGrade, error: gradeError, blocked: gradeBlocked, onGrade }}
          rowRefs={rows.current.write}
          fieldRefs={fields.current}
        />
      </div>
      <div
        id={`${id}-review`}
        role="tabpanel"
        aria-labelledby={`${id}-review-tab`}
        hidden={tab !== "review"}
      >
        <TalkReview
          sections={sections}
          grade={grade}
          gradeDetail={gradeDetail}
          followups={followups}
          onEdit={(section) => setTarget({ tab: "write", id: section })}
          rowRefs={rows.current.review}
        />
      </div>
    </section>
  );
}
