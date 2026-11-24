"use client";

import { useEffect, useState } from "react";
import type { BandId } from "./scene/config";
import { bandForProgress, clamp01 } from "./scene/timeline";

/**
 * Coarse phase signal for non-WebGL consumers (soundtrack, DOM overlays).
 * The scene itself reads scroll directly every frame; this hook only flips
 * when the active band changes, so it does not re-render on every pixel.
 */
export function useScrollPhase() {
  const [phase, setPhase] = useState<BandId>("abstract");

  useEffect(() => {
    let frame = 0;

    const read = () => {
      frame = 0;
      const scrollable = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const progress = clamp01(window.scrollY / scrollable);
      const next = bandForProgress(progress);
      setPhase((current) => (current === next ? current : next));
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(read);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return phase;
}
