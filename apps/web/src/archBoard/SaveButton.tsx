import { t } from "@grip/core/i18n";
import { colors } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import spinner from "../components/Spinner.module.css";
import { Tip } from "./Tip";
import styles from "./ArchBoard.module.css";

type Props = {
  className: string | undefined;
  status: { text: string; dirty: boolean; saving: boolean; saved?: boolean };
  save: { pending: boolean; onSave: () => void };
};

// Status and save in one: the label tracks autosave, a click saves now.
export function SaveButton({ className, status, save }: Props) {
  const text = status.saved ? t("board.saved") : status.text;
  // Saving and Saved share one grid cell, so autosave never resizes the button.
  const labels = [t("board.statusSaving"), t("board.saved"), text];
  return (
    <button
      type="button"
      className={className}
      onClick={save.onSave}
      disabled={save.pending}
      aria-busy={save.pending}
      style={{ color: status.dirty ? colors.warningBright : undefined }}
    >
      {status.saving ? (
        <span
          aria-hidden="true"
          className={spinner.spinner}
        />
      ) : (
        <BrandIcon
          name={status.saved ? "check" : "saved"}
          color={status.saved ? colors.successBright : "currentColor"}
          size={13}
        />
      )}
      <span className={styles.saveLabel}>
        <span aria-live="polite">{text}</span>
        {[...new Set(labels)]
          .filter((label) => label !== text)
          .map((label) => (
            <span
              key={label}
              aria-hidden="true"
            >
              {label}
            </span>
          ))}
      </span>
      <Tip label={t("board.saveNow")} />
    </button>
  );
}
