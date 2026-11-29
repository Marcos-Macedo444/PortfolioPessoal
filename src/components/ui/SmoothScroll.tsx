"use client";

import { useEffect } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// Inertial scrolling for mouse/trackpad users only. Touch keeps the native feel,
// and the global pause or reduced motion restore native scrolling entirely.
export function SmoothScroll() {
  const motion = useMotionPreference();
  useEffect(() => {
    if (!motion || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let destroyed = false;
    let cleanup = () => {};
    import("lenis").then(({ default: Lenis }) => {
      if (destroyed) return;
      const html = document.documentElement;
      const previous = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      const lenis = new Lenis({
        duration: 1.15,
        easing: (t: number) => 1 - Math.pow(1 - t, 4),
        anchors: { offset: -100 },
        allowNestedScroll: true,
        prevent: (node: HTMLElement) =>
          Boolean(node.closest?.("dialog, .command-dialog, textarea")),
      });
      let frame = 0;
      const raf = (time: number) => {
        lenis.raf(time);
        frame = requestAnimationFrame(raf);
      };
      frame = requestAnimationFrame(raf);
      cleanup = () => {
        cancelAnimationFrame(frame);
        lenis.destroy();
        html.style.scrollBehavior = previous;
      };
    });
    return () => {
      destroyed = true;
      cleanup();
    };
  }, [motion]);
  return null;
}
