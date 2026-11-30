import { colors } from "../lib/tokens";

// Only an earned verdict carries colour. "missing" is the absence of credit,
// not a failure, and six red badges made an empty talk track look broken.
export const VERDICTS = {
  covered: { color: colors.successBright, key: "talk.verdictCovered" },
  thin: { color: colors.warningBright, key: "talk.verdictThin" },
  missing: { color: colors.textFaint, key: "talk.verdictMissing" },
} as const;
