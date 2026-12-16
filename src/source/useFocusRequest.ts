import { useLayoutEffect, useState } from "react";

/**
 * Explicit focus for a control that a removal takes away: selectors tried in
 * order, the first present, enabled and live one takes focus. Retried each
 * frame while the preferred target is still sliding in or hidden. Call it after
 * the navigation hook, so its layout effect runs later and the navigation's
 * deferred recovery sees focus already placed and stands down.
 */
export function useFocusRequest() {
  const [focusRequest, setFocusRequest] = useState<string[] | null>(null);
  useLayoutEffect(() => {
    if (!focusRequest) return;
    let frame = 0;
    const focusLive = () => {
      for (const selector of focusRequest) {
        const target = document.querySelector<HTMLElement>(selector);
        if (!target || target.matches(':disabled')) continue;
        // An existing preferred target may still be sliding into view. Do not
        // let a wider fallback heading take its focus before the row arrives.
        if (target.closest('[inert], [aria-hidden="true"]')) break;
        const box = target.getBoundingClientRect();
        if (!box.width || !box.height || box.left >= innerWidth || box.right <= 0) break;
        target.focus({ preventScroll: true });
        if (document.activeElement === target) { setFocusRequest(null); return; }
      }
      frame = requestAnimationFrame(focusLive);
    };
    frame = requestAnimationFrame(focusLive);
    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);
  return setFocusRequest;
}
