import { useLayoutEffect, useRef, useState } from "react";
import styles from "./ArchBoard.module.css";

type Box = { left: number; top: number; width: number; height: number };

// One highlight that glides between a toolbar's buttons, like the main nav's pill:
// it follows hover and keyboard focus, and fades out when the pointer leaves.
export function SlidingPill() {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    const bar = ref.current?.parentElement;
    if (!bar) return;
    // Hiding keeps the last box, so the pill fades in place instead of jumping.
    const place = (el: HTMLElement | null) => {
      setShown(!!el);
      if (el) setBox({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });
    };
    const target = (node: EventTarget | null) =>
      (node as HTMLElement | null)?.closest<HTMLButtonElement>("button:not(:disabled)") ?? null;
    const rest = () => place(null);
    const onOver = (e: Event) => {
      const button = target(e.target);
      // Direct children only: a nested control (like a combobox) measures from another box.
      if (button?.parentElement === bar) place(button);
      else rest();
    };
    bar.addEventListener("pointerover", onOver);
    bar.addEventListener("focusin", onOver);
    bar.addEventListener("pointerleave", rest);
    bar.addEventListener("focusout", rest);
    return () => {
      bar.removeEventListener("pointerover", onOver);
      bar.removeEventListener("focusin", onOver);
      bar.removeEventListener("pointerleave", rest);
      bar.removeEventListener("focusout", rest);
    };
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={styles.slidingPill}
      style={{
        ...box,
        opacity: shown && box ? 1 : 0
      }}
    />
  );
}
