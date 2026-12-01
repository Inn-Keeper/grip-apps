import { t } from "@grip/core/i18n";
import { TALK_TRACK_SECTIONS } from "@grip/core/talkTrack";
import { colors, font } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import { Combobox } from "../components/Combobox";
import { Tip } from "./Tip";
import { MOD } from "./boardControls";
import styles from "./ArchBoard.module.css";
import { SaveButton } from "./SaveButton";
import { SlidingPill } from "./SlidingPill";

type Props = {
  status: { text: string; dirty: boolean; saved: boolean; saving: boolean };
  history: { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };
  talk: { open: boolean; answered: number; onToggle: () => void };
  save: { pending: boolean; onSave: () => void };
  onClear: () => void;
  arrows: {
    options: { label: string; value: string }[];
    selectedId: string | null;
    onSelect: (id: string | null) => void;
  };
};

// Slim toolbar: editing controls for the canvas right under it.
export function BoardToolbar({ status, history, talk, save, onClear, arrows }: Props) {
  const empty = arrows.options.length === 0;
  return (
    <div className={styles.documentToolbar}>
      <SlidingPill />
      <SaveButton
        className={styles.toolbarButton}
        status={status}
        save={save}
      />
      <button
        type="button"
        className={styles.toolbarButton}
        onClick={history.onUndo}
        disabled={!history.canUndo}
      >
        <BrandIcon
          name="undo"
          color="currentColor"
          size={13}
        />
        {t("board.undo")}
        <Tip
          label={t("board.undo")}
          keys={`${MOD} Z`}
        />
      </button>
      <button
        type="button"
        className={styles.toolbarButton}
        onClick={history.onRedo}
        disabled={!history.canRedo}
      >
        <BrandIcon
          name="redo"
          color="currentColor"
          size={13}
        />
        {t("board.redo")}
        <Tip
          label={t("board.redo")}
          keys={`${MOD} Shift Z`}
        />
      </button>
      <button
        type="button"
        className={styles.toolbarButton}
        aria-pressed={talk.open}
        onClick={talk.onToggle}
        style={{
          color: talk.open ? colors.accentBright : undefined,
          borderColor: talk.open ? colors.accent : undefined,
        }}
      >
        <BrandIcon
          name="spark"
          color={talk.open ? colors.accentBright : colors.textDim}
          size={13}
        />
        {t("talk.title")} · {t("talk.drafted", { answered: talk.answered, total: TALK_TRACK_SECTIONS.length })}
      </button>
      <button
        type="button"
        className={styles.toolbarButton}
        onClick={onClear}
      >
        <BrandIcon
          name="trash"
          color="currentColor"
          size={13}
        />
        {t("board.clear")}
      </button>
      {/* Combobox, not a native select: the OS dropdown ignores the app's
          palette, so this one control rendered light on a dark board. */}
      <div
        className={styles.connectionRow}
        style={{
          marginLeft: "auto",
          color: colors.textDim,
        }}
      >
        <span>{t("board.editArrow")}</span>
        <Combobox
          value={arrows.selectedId ?? ""}
          onChange={(value) => arrows.onSelect(value || null)}
          disabled={empty}
          placeholder={empty ? t("board.edgeNone") : t("board.edgeSelect")}
          options={[{ label: empty ? t("board.edgeNone") : t("board.edgeSelect"), value: "" }, ...arrows.options]}
          style={{
            width: 240,
            maxWidth: "100%",
          }}
          triggerStyle={{ minHeight: 32, padding: "5px 9px", fontSize: font.size.small }}
        />
      </div>
    </div>
  );
}
