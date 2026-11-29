"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useScroll } from "framer-motion";
import { ArrowDown, ArrowUpRight, Gauge } from "lucide-react";
import { profile } from "@/data/profile";
import { useMotionPreference } from "@/components/ui/Preferences";
import { HeroScene } from "@/components/visuals/HeroScene";
import { Telemetry } from "@/components/ui/Telemetry";

function Letters({ text, offset = 0 }: { text: string; offset?: number }) {
  return (
    <>
      {Array.from(text).map((char, i) => (
        <span
          className="char"
          key={i}
          aria-hidden="true"
          style={{ "--i": i + offset } as React.CSSProperties}
        >
          {char}
        </span>
      ))}
    </>
  );
}

export function Hero() {
  const [boosting, setBoosting] = useState(false);
  const [sceneStatus, setSceneStatus] = useState<
    "preparing" | "ready" | "fallback"
  >("preparing");
  const ref = useRef<HTMLElement>(null);
  const activity = useRef(1);
  const boostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const motion = useMotionPreference();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const onStatus = useCallback(
    (status: typeof sceneStatus) => setSceneStatus(status),
    [],
  );
  const stopBoost = useCallback(() => {
    if (boostTimer.current) clearTimeout(boostTimer.current);
    setBoosting(false);
  }, []);
  const startBoost = () => {
    if (!motion || sceneStatus !== "ready") return;
    stopBoost();
    setBoosting(true);
    boostTimer.current = setTimeout(stopBoost, 1400);
  };

  useEffect(
    () =>
      scrollYProgress.on("change", (value) => {
        activity.current = Math.max(0.12, 1 - value * 0.95);
        ref.current?.style.setProperty("--hero-exit", value.toFixed(3));
      }),
    [scrollYProgress],
  );
  useEffect(() => {
    const release = () => stopBoost();
    window.addEventListener("blur", release);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("blur", release);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      document.removeEventListener("visibilitychange", release);
      if (boostTimer.current) clearTimeout(boostTimer.current);
    };
  }, [stopBoost]);
  useEffect(() => {
    if (!motion || sceneStatus !== "ready") stopBoost();
  }, [motion, sceneStatus, stopBoost]);

  return (
    <section
      id="inicio"
      className="hero"
      ref={ref}
      data-xray="hero"
      data-boosting={boosting || undefined}
    >
      <HeroScene boosting={boosting} activity={activity} onStatus={onStatus} />
      <div className="container-shell hero-grid">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">
            <span className="status-dot" /> Redes, infraestrutura & pessoas
          </p>
          <h1 tabIndex={-1} aria-label="Marcos Macêdo.">
            <span className="hero-line">
              <Letters text="Marcos" />
            </span>
            <span className="hero-line hero-line-accent">
              <Letters text="Macêdo" offset={6} />
              <span className="name-period" aria-hidden="true">
                .
              </span>
            </span>
          </h1>
          <p className="hero-role">
            <span className="role-bracket" aria-hidden="true">
              [
            </span>
            {profile.title}
            <span className="role-bracket" aria-hidden="true">
              ]
            </span>
          </p>
          <p className="hero-description">{profile.headline}</p>
          <div className="hero-actions">
            <a className="button button-glow" href="#projetos" data-magnetic>
              <span>Explorar projetos</span> <ArrowUpRight size={18} />
            </a>
            <a className="text-link" href="#jornada" data-magnetic>
              Minha trajetória <ArrowDown size={17} />
            </a>
          </div>
        </div>
        <div className="hero-side">
          <Telemetry />
          <button
            className="boost-control"
            type="button"
            title="Acelerar enquanto pressiona"
            aria-pressed={boosting}
            disabled={!motion || sceneStatus !== "ready"}
            onPointerDown={startBoost}
            onPointerUp={stopBoost}
            onPointerCancel={stopBoost}
            onPointerLeave={stopBoost}
            onBlur={stopBoost}
            onKeyDown={(event) => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                if (!event.repeat) startBoost();
              }
            }}
            onKeyUp={(event) => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                stopBoost();
              }
            }}
            onClick={(event) => {
              if (event.detail === 0) startBoost();
            }}
          >
            <span className="boost-ring" aria-hidden="true" />
            <Gauge size={18} aria-hidden="true" /> Acelerar
          </button>
        </div>
      </div>
      <div className="container-shell hero-foot">
        <div className="current-position">
          <Image
            src="/images/profile/profile.png"
            alt="Marcos Macêdo"
            width={44}
            height={44}
            sizes="44px"
            className="mini-portrait"
          />
          <div>
            <span>Atualmente na</span>
            <p>
              {profile.company} <ArrowUpRight size={13} />
            </p>
          </div>
        </div>
        <a
          href="#jornada"
          className="scroll-cue"
          aria-label="Explorar minha trajetória"
        >
          <span className="scroll-cue-track" aria-hidden="true">
            <span />
          </span>
          <ArrowDown size={18} />
        </a>
        <p className="hero-location">
          Vitória / Espírito Santo
          <br />
          <span>Brasil</span>
        </p>
      </div>
    </section>
  );
}
