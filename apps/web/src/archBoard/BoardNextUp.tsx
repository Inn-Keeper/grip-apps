import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { NextUpLink, NextUpShell } from "../components/NextUpShell";

export function BoardNextUp({
  stepCopy,
  onViewEvaluation,
}: {
  stepCopy: { title: string; sub: string };
  onViewEvaluation?: () => void;
}) {
  return (
    <NextUpShell
      title={stepCopy.title}
      sub={stepCopy.sub}
      tone={colors.accent ?? ""}
      actionLabel=""
      onAction={null}
      links={
        onViewEvaluation && (
          <NextUpLink
            label={t("board.viewEvaluation")}
            onClick={onViewEvaluation}
            withOr={false}
          />
        )
      }
    />
  );
}
