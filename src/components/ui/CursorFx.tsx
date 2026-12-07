"use client";

import { useEffect, useRef } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// A precise dot plus a lagging targeting ring for fine pointers. The ring locks
// onto interactive elements; elements marked data-magnetic lean toward the cursor.
const INTERACTIVE = "a, button, select, input, textarea, summary, [role='button']";

export function CursorFx() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const motion = useMotionPreference();

  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const html = document.documentElement;
    if (!fine || !motion || !dot.current || !ring.current) {
      html.classList.remove("has-cursor-fx");
      return;
    }
    html.classList.add("has-cursor-fx");
    let x = innerWidth / 2,
      y = innerHeight / 2,
      rx = x,
      ry = y,
      frame = 0,
      shown = false;
    let magnet: HTMLElement | null = null;
    // Runs only while the ring is catching up; idle cursor = no frames.
    const loop = () => {
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      dot.current!.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ring.current!.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.3 ? requestAnimationFrame(loop) : 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(loop);
      if (!shown) {
        shown = true;
        html.dataset.cursor = "on";
      }
      const target = (event.target as Element | null)?.closest?.(INTERACTIVE);
      html.dataset.cursorHover = target ? "true" : "false";
      const next = (event.target as Element | null)?.closest?.<HTMLElement>(
        "[data-magnetic]",
      );
      if (magnet && magnet !== next) magnet.style.transform = "";
      magnet = next ?? null;
      if (magnet) {
        const b = magnet.getBoundingClientRect();
        const dx = (x - (b.left + b.width / 2)) * 0.22;
        const dy = (y - (b.top + b.height / 2)) * 0.3;
        magnet.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      }
    };
    const down = () => (html.dataset.cursorDown = "true");
    const up = () => (html.dataset.cursorDown = "false");
    const leave = () => {
      shown = false;
      html.dataset.cursor = "off";
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.removeEventListener("pointerleave", leave);
      if (magnet) magnet.style.transform = "";
      html.classList.remove("has-cursor-fx");
      delete html.dataset.cursor;
    };
  }, [motion]);

  return (
    <>
      <div className="cursor-dot" ref={dot} aria-hidden="true" />
      <div className="cursor-ring" ref={ring} aria-hidden="true" />
    </>
  );
}
