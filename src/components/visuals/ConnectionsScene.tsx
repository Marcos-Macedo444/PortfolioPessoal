"use client";

import { useEffect, useRef } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// Server-rendered MM cable: the first paint, the no-JS frame and the reduced-motion pose.
function Signature() {
  return (
    <svg
      className="cable-static-signature"
      viewBox="0 0 1000 500"
      aria-hidden="true"
    >
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          transform={`translate(0 ${i * 1.7 - 11})`}
          opacity={0.25 + (i % 4) * 0.18}
          d="M-20 350 H115 Q120 350 120 345 V135 Q120 125 125 134 L267 315 L410 134 Q415 125 415 135 V345 Q415 350 425 350 H575 Q585 350 585 345 V135 Q585 125 590 134 L733 315 L875 134 Q880 125 880 135 V345 Q880 350 890 350 H1020"
        />
      ))}
    </svg>
  );
}

const HUD = [
  { act: "signal", label: "01 · sinal", text: "buscando portadora" },
  { act: "signature", label: "02 · handshake", text: "MM conectado" },
  { act: "network", label: "03 · topologia", text: "44 nós · 0% de perda" },
  { act: "globe", label: "04 · rota", text: "Vitória/ES →" },
  { act: "trajectory", label: "05 · destino", text: "trajetória" },
];

export function ConnectionsScene() {
  const ref = useRef<HTMLElement>(null);
  const motion = useMotionPreference();
  useEffect(() => {
    const root = ref.current;
    if (!root || !motion) return;
    let intersecting = false,
      requested = false,
      cancelled = false;
    let cleanup: (() => void) | undefined;
    const load = () => {
      if (!intersecting || requested || window.scrollY < 32) return;
      requested = true;
      import("./constellation/renderer")
        .then(({ mountConstellation }) => {
          if (!cancelled) cleanup = mountConstellation(root, () => !cancelled);
        })
        .catch(() => {
          /* The server-rendered signature remains visible. */
        });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        intersecting = entries.some((entry) => entry.isIntersecting);
        load();
      },
      { rootMargin: "200px 0px", threshold: 0 },
    );
    observer.observe(root);
    window.addEventListener("scroll", load, { passive: true });
    return () => {
      cancelled = true;
      observer.disconnect();
      window.removeEventListener("scroll", load);
      cleanup?.();
    };
  }, [motion]);

  return (
    <section
      id="conexoes"
      className="cable-story"
      ref={ref}
      aria-labelledby="connections-title"
    >
      <div className="cable-stage">
        <h2 id="connections-title" className="cable-title container-shell">
          Conexões em movimento<span className="accent">.</span>
        </h2>
        <canvas className="constellation-canvas" aria-hidden="true" />
        <Signature />
        <svg
          className="cable-static-handoff"
          viewBox="0 0 1000 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M1000 5 H100 Q0 5 0 95 V200" />
        </svg>
        <div className="cable-hud container-shell" aria-hidden="true">
          <div className="hud-acts">
            {HUD.map(({ act, label, text }) => (
              <p key={act} data-hud-act={act}>
                <span>{label}</span>
                {text}
                {act === "globe" ? <b data-hud-route>São Paulo</b> : null}
              </p>
            ))}
          </div>
          <p className="hud-meter">
            <span className="status-dot" /> latência{" "}
            <b data-hud-latency>12.0 ms</b>
          </p>
          <p className="hud-hint">mova o cursor · clique para enviar um ping</p>
        </div>
      </div>
    </section>
  );
}
