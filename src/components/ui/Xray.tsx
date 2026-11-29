"use client";

import { useEffect, useState } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// The "raio-X" lens: every [data-xray] element gets --lx/--ly (lens centre, px)
// and --lr (radius, px). CSS masks a "real" layer to that circle, so the cursor
// reveals what sits under the schematic. Fine pointers steer the lens; on touch
// screens it drifts on its own while the element is on screen; with motion off it
// rests at a fixed pose.
type Lens = {
  el: HTMLElement;
  x: number;
  y: number;
  r: number;
  tx: number;
  ty: number;
  tr: number;
  inside: boolean;
  visible: boolean;
  seed: number;
  expanded: boolean;
};

export function Xray() {
  const motion = useMotionPreference();
  const [version, setVersion] = useState(0);

  // Re-scan when lens elements are added or removed (e.g. project filters).
  useEffect(() => {
    const scan = () => Array.from(document.querySelectorAll<HTMLElement>("[data-xray]"));
    let known = new Set(scan());
    let timer = 0;
    const observer = new MutationObserver((records) => {
      if (!records.some((r) => r.addedNodes.length || r.removedNodes.length)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const now = scan();
        if (now.length !== known.size || now.some((el) => !known.has(el))) {
          known = new Set(now);
          setVersion((v) => v + 1);
        }
      }, 80);
    });
    const list = document.querySelector(".project-list") ?? document.body;
    observer.observe(list, { childList: true, subtree: true });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-xray]"));
    if (!elements.length) return;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const lenses: Lens[] = elements.map((el, i) => {
      const b = el.getBoundingClientRect();
      return {
        el,
        x: b.width * 0.7,
        y: b.height * 0.45,
        r: 0,
        tx: b.width * 0.7,
        ty: b.height * 0.45,
        tr: 0,
        inside: false,
        visible: false,
        seed: i * 1.7,
        expanded: false,
      };
    });
    const write = (lens: Lens) => {
      lens.el.style.setProperty("--lx", `${lens.x.toFixed(1)}px`);
      lens.el.style.setProperty("--ly", `${lens.y.toFixed(1)}px`);
      lens.el.style.setProperty("--lr", `${Math.max(0, lens.r).toFixed(1)}px`);
    };
    const base = (lens: Lens) => {
      const b = lens.el.getBoundingClientRect();
      return Math.min(lens.el.dataset.xray === "hero" ? 230 : 150, Math.max(b.width, b.height) * 0.32);
    };

    if (!motion || !fine) {
      lenses.forEach((lens) => {
        const b = lens.el.getBoundingClientRect();
        lens.x = b.width * 0.72;
        lens.y = b.height * 0.42;
        lens.r = base(lens) * 0.9;
        write(lens);
        lens.el.dataset.xrayState = "static";
      });
      return () => lenses.forEach((lens) => delete lens.el.dataset.xrayState);
    }

    let frame = 0,
      time = 0,
      last = 0;
    const tick = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      time += dt;
      let active = false;
      for (const lens of lenses) {
        if (!lens.visible) continue;
        active = true;
        const b = lens.el.getBoundingClientRect();
        if (lens.expanded) {
          lens.tr = Math.hypot(b.width, b.height);
        } else if (!fine || (!lens.inside && lens.el.dataset.xray === "hero")) {
          // Drift: a slow Lissajous path so the reveal keeps moving by itself.
          const t = time * 0.35 + lens.seed;
          lens.tx = b.width * (0.5 + Math.sin(t) * 0.3);
          lens.ty = b.height * (0.5 + Math.sin(t * 1.3 + 1) * 0.25);
          lens.tr = base(lens) * (fine ? 0.75 : 0.9);
        } else if (!lens.inside) {
          lens.tr = 0;
        }
        const k = Math.min(1, dt * 7);
        lens.x += (lens.tx - lens.x) * k;
        lens.y += (lens.ty - lens.y) * k;
        lens.r += (lens.tr - lens.r) * Math.min(1, dt * (lens.expanded ? 3 : 5));
        write(lens);
      }
      if (active) frame = requestAnimationFrame(tick);
    };
    const request = () => {
      if (!frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const lens = lenses.find((l) => l.el === entry.target);
        if (lens) lens.visible = entry.isIntersecting;
      }
      request();
    });
    lenses.forEach((lens) => observer.observe(lens.el));

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      for (const lens of lenses) {
        if (!lens.visible) continue;
        const b = lens.el.getBoundingClientRect();
        const inside =
          event.clientX >= b.left &&
          event.clientX <= b.right &&
          event.clientY >= b.top &&
          event.clientY <= b.bottom;
        lens.inside = inside;
        if (inside) {
          lens.tx = event.clientX - b.left;
          lens.ty = event.clientY - b.top;
          lens.tr = base(lens);
          lens.el.dataset.xrayState = "active";
        } else {
          delete lens.el.dataset.xrayState;
        }
      }
      request();
    };
    if (fine) window.addEventListener("pointermove", move, { passive: true });
    // Press and hold on the hero: the lens opens up to the whole screen.
    const hero = lenses.find((lens) => lens.el.dataset.xray === "hero");
    const press = (event: PointerEvent) => {
      if (!hero || (event.target as Element).closest("a, button, input, select, textarea")) return;
      const b = hero.el.getBoundingClientRect();
      hero.tx = event.clientX - b.left;
      hero.ty = event.clientY - b.top;
      hero.expanded = true;
      hero.el.dataset.xrayOpen = "true";
      request();
    };
    const release = () => {
      if (!hero || !hero.expanded) return;
      hero.expanded = false;
      delete hero.el.dataset.xrayOpen;
      request();
    };
    hero?.el.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else request();
    };
    document.addEventListener("visibilitychange", onVisibility);
    request();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      hero?.el.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      document.removeEventListener("visibilitychange", onVisibility);
      lenses.forEach((lens) => delete lens.el.dataset.xrayState);
    };
  }, [motion, version]);

  return null;
}
