"use client";

import { useEffect, useRef } from "react";
import { useMotionPreference, usePreferencesReady } from "@/components/ui/Preferences";

type Status = "preparing" | "ready" | "fallback";

// Light hero backdrop: the Higgsfield liquid-light art drifting slowly, with a
// pointer parallax written as two CSS variables. Transform/opacity only — no
// WebGL, no video, no per-frame work while the pointer is still.
export function HeroScene({
  onStatus,
}: {
  onStatus: (status: Status) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const motion = useMotionPreference();
  const ready = usePreferencesReady();

  useEffect(() => {
    if (!ready) return;
    onStatus(motion ? "ready" : "fallback");
  }, [ready, motion, onStatus]);

  useEffect(() => {
    const el = host.current;
    if (!el || !motion || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0,
      x = 0,
      y = 0;
    const apply = () => {
      frame = 0;
      el.style.setProperty("--px", x.toFixed(3));
      el.style.setProperty("--py", y.toFixed(3));
    };
    const move = (event: PointerEvent) => {
      x = event.clientX / innerWidth - 0.5;
      y = event.clientY / innerHeight - 0.5;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, [motion]);

  return (
    <div className="hero-scene" data-scene-status="ready" ref={host} aria-hidden="true">
      <div className="hero-light">
        <span className="hero-light-layer" />
      </div>
      <div className="hero-scene-vignette" />
    </div>
  );
}
