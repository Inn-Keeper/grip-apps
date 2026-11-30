import { useEffect, useRef, useState, type RefObject } from "react";

// A refused request may reject or simply never resolve, so check whether it took after this long.
const CHECK_MS = 1500;
const NOTICE_MS = 6000;

// Fullscreen for one element, kept in sync when the user leaves with Escape.
// `blocked` is true for a few seconds after the browser refuses, so the UI can say so.
export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement === target.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      timers.current.forEach((id) => window.clearTimeout(id));
    };
  }, [target]);

  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled;
  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    const refused = () => {
      if (document.fullscreenElement === target.current) return;
      setIsFullscreen(false);
      setBlocked(true);
      timers.current.push(window.setTimeout(() => setBlocked(false), NOTICE_MS));
    };
    setBlocked(false);
    void target.current?.requestFullscreen().catch(refused);
    timers.current.push(window.setTimeout(refused, CHECK_MS));
  };
  return { isFullscreen, canFullscreen, toggleFullscreen, fullscreenBlocked: blocked };
}
