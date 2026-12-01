import { colors } from "../lib/tokens";
import { NextUpShell } from "../components/NextUpShell";
import type { RailAction } from "./WorkflowSteps";

export function BoardNextUp({ stepCopy, action }: {
  stepCopy: { title: string; sub: string };
  action: RailAction | null;
}) {
  return (
    <NextUpShell
      title={stepCopy.title}
      sub={stepCopy.sub}
      tone={colors.accent ?? ""}
      actionLabel={action?.label ?? ""}
      actionIcon={action?.icon}
      disabled={action?.disabled}
      onAction={action?.onClick ?? null}
    />
  );
}
