"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

const THRESHOLD = 64; // pull distance (after resistance) that triggers a refresh
const MAX_PULL = 110;
const HOLD = 52; // where the icon rests while refreshing

/** Phones only: a touch screen up to the width where the desktop menu appears */
const isPhone = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse) and (max-width: 1023px)").matches;

/** True when a scrollable box between the touched element and the page is scrolled down (a pull there must scroll that box, not refresh) */
function insideScrolledBox(el: EventTarget | null): boolean {
  let node = el instanceof Element ? el : null;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    if ((style.overflowY === "auto" || style.overflowY === "scroll") && node.scrollHeight > node.clientHeight && node.scrollTop > 0) return true;
    node = node.parentElement;
  }
  return false;
}

/**
 * Pull-to-refresh for the phone app: with the page scrolled to the very top, pulling down shows a refresh icon,
 * and letting go after enough pull calls `onRefresh`. Renders only the icon (fixed under the top bar); put it anywhere in the page.
 * Not active on desktop, while a window is open, or when the gesture is sideways (cards that scroll sideways keep working).
 */
export default function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> | void }) {
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useRef(onRefresh);
  useEffect(() => { refresh.current = onRefresh; });
  const busy = useRef(false);

  useEffect(() => {
    let startX = 0, startY = 0, pulling = false, tracking = false, current = 0;

    const reset = () => { pulling = false; tracking = false; current = 0; setDistance(0); };

    const onStart = (e: TouchEvent) => {
      tracking = false; pulling = false;
      if (busy.current || e.touches.length !== 1 || !isPhone()) return;
      if (window.scrollY > 0 || document.querySelector('[role="dialog"]') || insideScrolledBox(e.target)) return;
      startX = e.touches[0].clientX; startY = e.touches[0].clientY; tracking = true;
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!pulling) {
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) { tracking = false; return; } // sideways: not ours
        if (dy < -4) { tracking = false; return; } // scrolling down the page
        if (dy < 8) return;
        pulling = true;
      }
      if (window.scrollY > 0) { reset(); return; }
      if (e.cancelable) e.preventDefault(); // no rubber-band of the page while pulling
      current = Math.min(MAX_PULL, dy * 0.5);
      setDistance(current);
    };

    const onEnd = () => {
      if (!pulling) { tracking = false; return; }
      const triggered = current >= THRESHOLD;
      pulling = false; tracking = false;
      if (!triggered) { reset(); return; }
      busy.current = true;
      setRefreshing(true);
      setDistance(HOLD);
      let work: Promise<unknown>;
      try { work = Promise.resolve(refresh.current()); } catch { work = Promise.resolve(); }
      work
        .catch(() => {})
        .finally(() => { busy.current = false; setRefreshing(false); setDistance(0); });
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", reset);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", reset);
    };
  }, []);

  if (distance <= 0 && !refreshing) return null;
  const progress = Math.min(1, distance / THRESHOLD);
  return (
    <div
      role="status"
      aria-label={refreshing ? "Se reîncarcă" : "Trage ca să reîncarci"}
      className="pointer-events-none fixed left-1/2 z-30 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full border border-ui-line bg-ui-surface text-ui-accent-fg shadow-ui"
      style={{ top: `calc(56px + env(safe-area-inset-top, 0px) + ${distance - 40}px)`, opacity: refreshing ? 1 : progress }}
    >
      <RefreshCw className={`h-[18px] w-[18px] ${refreshing ? "animate-spin" : ""}`} style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }} aria-hidden="true" />
    </div>
  );
}
