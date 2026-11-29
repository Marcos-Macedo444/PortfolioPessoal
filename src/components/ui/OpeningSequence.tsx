"use client";

import { useEffect } from "react";
import { Monogram } from "./Monogram";
import { useMotionPreference, usePreferencesReady } from "./Preferences";

// "Ignição": a line of light cuts the dark, opens into a cinematic aperture of
// liquid light, the official MM assembles over it, the name writes itself, and the
// screen parts like two doors into the site. Same 3.6s/4s contract as before.
const NAME = "Marcos Macêdo";

export function OpeningSequence() {
  const motion = useMotionPreference();
  const initialized = usePreferencesReady();

  useEffect(() => {
    if (!initialized) return;
    const root = document.documentElement;
    if (!motion) {
      root.dataset.intro = "done";
      return;
    }
    if (root.dataset.intro !== "pending") return;
    const scene = document.querySelector<HTMLElement>(".hero-scene");
    let reveal = 0,
      finish = 0;
    const update = () => {
      if (
        !scene ||
        scene.dataset.sceneStatus === "preparing" ||
        root.dataset.intro !== "pending"
      )
        return;
      window.clearTimeout(reveal);
      window.clearTimeout(finish);
      const elapsed =
        performance.now() - Number(root.dataset.introStarted || 0);
      reveal = window.setTimeout(
        () => {
          if (root.dataset.intro === "pending")
            root.dataset.intro = "revealing";
        },
        Math.max(0, 3600 - elapsed),
      );
      finish = window.setTimeout(
        () => {
          root.dataset.intro = "done";
        },
        Math.max(0, 3600 - elapsed) + 400,
      );
    };
    const observer = new MutationObserver(update);
    if (scene)
      observer.observe(scene, {
        attributes: true,
        attributeFilter: ["data-scene-status"],
      });
    update();
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(finish);
      observer.disconnect();
    };
  }, [motion, initialized]);

  return (
    <div className="brand-intro" aria-label="Abertura de Marcos Macêdo">
      <span className="intro-door intro-door-top" aria-hidden="true" />
      <span className="intro-door intro-door-bottom" aria-hidden="true" />
      <div className="intro-stage" aria-hidden="true">
        <span className="intro-aperture">
          <span className="intro-aperture-light" />
        </span>
        <span className="intro-cut" />
        <span className="intro-flare" />
      </div>
      <div className="intro-identity">
        <Monogram className="intro-mark" assemble />
        <p aria-hidden="true">
          {Array.from(NAME).map((char, i) => (
            <span key={i} style={{ "--c": i } as React.CSSProperties}>
              {char === " " ? " " : char}
            </span>
          ))}
          <span className="accent" style={{ "--c": NAME.length } as React.CSSProperties}>
            .
          </span>
        </p>
      </div>
    </div>
  );
}
