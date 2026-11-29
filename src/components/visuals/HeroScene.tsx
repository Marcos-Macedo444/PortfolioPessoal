"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useMotionPreference, usePreferencesReady } from "@/components/ui/Preferences";
import type { TerrainHandle } from "./terrain/renderer";
import { AmbientVideo } from "@/components/ui/AmbientVideo";

type Status = "preparing" | "ready" | "fallback";

// Static perspective grid: first paint, no-JS, reduced motion and WebGL failure.
function TerrainFallback() {
  const rows = [0.52, 0.56, 0.61, 0.67, 0.75, 0.85, 1];
  return (
    <svg
      className="terrain-fallback"
      viewBox="0 0 1200 700"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <g className="terrain-fallback-lines">
        {rows.map((y) => (
          <path key={y} d={`M0 ${y * 700} H1200`} />
        ))}
        {Array.from({ length: 17 }, (_, i) => (
          <path key={i} d={`M600 330 L${-600 + i * 150} 700`} />
        ))}
      </g>
      <path
        className="terrain-fallback-ridge"
        d="M0 470 C120 430 190 455 280 420 S430 380 520 430 S700 460 760 410 S930 350 1020 400 S1150 440 1200 420"
      />
    </svg>
  );
}

export function HeroScene({
  boosting,
  activity,
  onStatus,
}: {
  boosting: boolean;
  activity: React.RefObject<number>;
  onStatus: (status: Status) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<TerrainHandle | null>(null);
  const motion = useMotionPreference();
  const ready = usePreferencesReady();
  const [status, setStatus] = useState<Status>("preparing");

  useEffect(() => {
    if (!ready) return;
    if (!motion) {
      setStatus("fallback");
      return;
    }
    let cancelled = false;
    const live = { current: true };
    import("./terrain/renderer")
      .then(({ mountTerrain }) => {
        if (cancelled || !host.current || !canvas.current) return;
        handle.current = mountTerrain(host.current, canvas.current, () => live.current);
        setStatus(handle.current ? "ready" : "fallback");
      })
      .catch(() => !cancelled && setStatus("fallback"));
    const timeout = window.setTimeout(
      () => setStatus((s) => (s === "preparing" ? "fallback" : s)),
      8000,
    );
    return () => {
      cancelled = true;
      live.current = false;
      window.clearTimeout(timeout);
      handle.current?.dispose();
      handle.current = null;
    };
  }, [motion, ready]);

  useEffect(() => onStatus(status), [status, onStatus]);
  useEffect(() => handle.current?.setBoost(boosting), [boosting]);
  useEffect(() => {
    let frame = 0;
    const sync = () => {
      handle.current?.setActivity(activity.current ?? 1);
      frame = requestAnimationFrame(sync);
    };
    frame = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(frame);
  }, [activity]);

  return (
    <div
      className="hero-scene"
      data-scene-status={status}
      ref={host}
      aria-hidden="true"
    >
      <TerrainFallback />
      <div className="hero-xray">
        <Image
          src="/images/ai/liquid-light.webp"
          alt=""
          fill
          sizes="100vw"
          className="hero-xray-media"
        />
        <AmbientVideo
          className="hero-xray-video"
          poster="/videos/hero-wide-poster.webp"
          compactPoster="/videos/hero-tall-poster.webp"
          sources={[
            { src: "/videos/hero-wide.mp4", type: "video/mp4" },
          ]}
          compactSources={[
            { src: "/videos/hero-tall.mp4", type: "video/mp4" },
          ]}
        />
      </div>
      <canvas className="terrain-canvas" ref={canvas} />
      <div className="hero-scene-vignette" />
      <span className="xray-ring">
        <span className="xray-ring-label">segure para expandir</span>
      </span>
    </div>
  );
}
