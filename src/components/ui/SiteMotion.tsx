"use client";

import { useEffect } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// Site-wide micro-interactions. Everything is progressive: without JavaScript,
// with the global pause or with reduced motion, content is simply shown.
const REVEAL =
  ".section-heading, .project-entry, .experience, .about-copy, .portrait-composition, .achievement-heading, .achievement-photo, .achievement-thumbs, .achievement-copy, .skill-row, .contact-copy, .contact-form, .project-filters";
const GLYPHS = "01<>/#{}[]=+*-_";

function decode(element: HTMLElement) {
  const text = element.dataset.decodeText ?? element.textContent ?? "";
  element.dataset.decodeText = text;
  if (!element.getAttribute("aria-label")) element.setAttribute("aria-label", text);
  const nodes = Array.from(element.childNodes).filter(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
  ) as Text[];
  const originals = nodes.map((node) => node.textContent ?? "");
  const start = performance.now();
  const duration = 900;
  let frame = 0;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    nodes.forEach((node, n) => {
      const original = originals[n];
      const settled = Math.floor(original.length * t);
      node.textContent =
        original.slice(0, settled) +
        original
          .slice(settled)
          .replace(/\S/g, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]);
    });
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    nodes.forEach((node, n) => (node.textContent = originals[n]));
  };
}

export function SiteMotion() {
  const motion = useMotionPreference();

  useEffect(() => {
    const html = document.documentElement;
    const rails = Array.from(document.querySelectorAll<HTMLElement>(".experience-list"));
    const quotes = Array.from(document.querySelectorAll<HTMLElement>(".philosophy"));
    if (!motion) {
      html.classList.remove("reveal-ready");
      rails.forEach((el) => el.style.setProperty("--rail", "1"));
      quotes.forEach((el) => el.style.setProperty("--read", "1.2"));
      return;
    }
    // Scroll-linked progress for the timeline rail and the philosophy reading.
    let scrollFrame = 0;
    const progress = () => {
      scrollFrame = 0;
      const vh = innerHeight;
      rails.forEach((el) => {
        const r = el.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (vh * 0.62 - r.top) / Math.max(1, r.height)));
        el.style.setProperty("--rail", p.toFixed(4));
        el.querySelectorAll<HTMLElement>(".experience").forEach((item) => {
          const ir = item.getBoundingClientRect();
          item.toggleAttribute("data-reached", ir.top < vh * 0.62);
        });
      });
      quotes.forEach((el) => {
        const r = el.getBoundingClientRect();
        const p = (vh * 0.8 - r.top) / Math.max(1, r.height + vh * 0.2);
        el.style.setProperty("--read", Math.max(0, Math.min(1.2, p)).toFixed(4));
      });
    };
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(progress);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    progress();
    const targets = Array.from(document.querySelectorAll<HTMLElement>(REVEAL));
    const eyebrows = Array.from(
      document.querySelectorAll<HTMLElement>("main .eyebrow"),
    ).filter((el) => !el.closest(".hero"));
    const viewport = innerHeight;
    // Anything already on screen stays visible: no flash, no layout shift.
    targets.forEach((el) => {
      if (el.getBoundingClientRect().top < viewport * 0.92) el.classList.add("is-revealed");
    });
    html.classList.add("reveal-ready");
    const stops: (() => void)[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          if (el.classList.contains("eyebrow")) {
            stops.push(decode(el));
            continue;
          }
          const siblings = el.parentElement
            ? Array.from(el.parentElement.children).filter((child) =>
                child.matches(REVEAL),
              )
            : [];
          el.style.setProperty(
            "--reveal-delay",
            `${Math.min(4, Math.max(0, siblings.indexOf(el))) * 70}ms`,
          );
          el.classList.add("is-revealed");
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    targets
      .filter((el) => !el.classList.contains("is-revealed"))
      .forEach((el) => observer.observe(el));
    eyebrows.forEach((el) => observer.observe(el));

    // Cursor spotlight and a light 3D tilt on project entries (fine pointers only).
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cards = fine
      ? Array.from(document.querySelectorAll<HTMLElement>(".project-entry"))
      : [];
    const move = (event: PointerEvent) => {
      const card = event.currentTarget as HTMLElement;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      card.style.setProperty("--tilt-x", `${((0.5 - y) * 3).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${((x - 0.5) * 4).toFixed(2)}deg`);
      card.dataset.lit = "true";
    };
    const leave = (event: PointerEvent) => {
      const card = event.currentTarget as HTMLElement;
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
      delete card.dataset.lit;
    };
    cards.forEach((card) => {
      card.addEventListener("pointermove", move);
      card.addEventListener("pointerleave", leave);
    });

    return () => {
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer.disconnect();
      stops.forEach((stop) => stop());
      cards.forEach((card) => {
        card.removeEventListener("pointermove", move);
        card.removeEventListener("pointerleave", leave);
        delete card.dataset.lit;
      });
      html.classList.remove("reveal-ready");
      targets.forEach((el) => el.classList.remove("is-revealed"));
    };
  }, [motion]);

  return null;
}
