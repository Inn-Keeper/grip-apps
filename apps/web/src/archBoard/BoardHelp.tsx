import { useEffect, useId, useState } from "react";
import { t } from "@grip/core/i18n";
import { BrandIcon } from "../components/BrandIcon";
import styles from "./ArchBoard.module.css";

type Key = Parameters<typeof t>[0];

// Touch-first devices get pinch and tap wording instead of Ctrl/⌘ + scroll.
const coarsePointer = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

// One short line per gesture, each with an icon that names it at a glance.
const TIPS: { icon: string; key: Key; touchKey?: Key }[] = [
  { icon: "layers", key: "board.help.components" },
  { icon: "shapeRect", key: "board.help.draw" },
  { icon: "arrowRight", key: "board.help.connect" },
  { icon: "board", key: "board.help.pan", touchKey: "board.help.panTouch" },
  { icon: "check", key: "board.help.select", touchKey: "board.help.selectTouch" },
  { icon: "search", key: "board.help.zoom", touchKey: "board.help.zoomTouch" },
  { icon: "text", key: "board.help.text", touchKey: "board.help.textTouch" },
  { icon: "trash", key: "board.help.delete" },
];

// How the canvas works, top right: open on an empty board, a "?" once closed or once the board has content.
export function BoardHelp({ empty }: { empty: boolean }) {
  const id = useId();
  // null until the user chooses, so an empty board opens it and a loaded one keeps it small.
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? empty;
  // Escape closes it from anywhere, like the board's other floating panels.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setChoice(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className={styles.help}>
      <section
        className={open ? styles.helpPanel : undefined}
        aria-label={open ? t("board.help.title") : undefined}
      >
        <div className={open ? styles.helpHeader : undefined}>
          {open && <h2 className={styles.helpTitle}>{t("board.help.title")}</h2>}
          <button
            type="button"
            className={styles.helpToggle}
            aria-expanded={open}
            aria-controls={id}
            aria-label={t(open ? "board.help.close" : "board.help.open")}
            title={t(open ? "board.help.close" : "board.help.open")}
            onClick={() => setChoice(!open)}
          >
            {open ? (
              <BrandIcon
                name="close"
                color="currentColor"
                size={14}
              />
            ) : (
              "?"
            )}
          </button>
        </div>
        <ul
          id={id}
          className={open ? styles.helpList : undefined}
          hidden={!open}
        >
          {TIPS.map(({ icon, key, touchKey }) => (
            <li key={key}>
              <BrandIcon
                name={icon}
                color="currentColor"
                size={14}
              />
              <span>{t(coarsePointer && touchKey ? touchKey : key)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
