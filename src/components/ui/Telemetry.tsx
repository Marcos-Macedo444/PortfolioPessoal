"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// Decorative NOC-style telemetry. The clock is real (Vitória, UTC-3); the signal
// trace is an ambient visual, not a measurement, so it is hidden from assistive tech.
const POINTS = 40;

function vixTime() {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}

export function Telemetry() {
  const motion = useMotionPreference();
  const [clock, setClock] = useState("--:--:--");
  const [series, setSeries] = useState<number[]>(() =>
    Array.from({ length: POINTS }, (_, i) => 0.5 + Math.sin(i * 0.6) * 0.18),
  );
  const [uptime, setUptime] = useState(0);
  const started = useRef(0);

  useEffect(() => {
    started.current = performance.now();
    setClock(vixTime());
    const tick = window.setInterval(() => {
      setClock(vixTime());
      setUptime(Math.floor((performance.now() - started.current) / 1000));
    }, 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!motion) return;
    let phase = 0;
    const tick = window.setInterval(() => {
      phase += 0.45;
      setSeries((previous) => [
        ...previous.slice(1),
        Math.min(
          0.95,
          Math.max(
            0.08,
            0.5 +
              Math.sin(phase) * 0.16 +
              Math.sin(phase * 2.7) * 0.08 +
              (Math.random() - 0.5) * 0.18,
          ),
        ),
      ]);
    }, 420);
    return () => window.clearInterval(tick);
  }, [motion]);

  const path = series
    .map((v, i) => `${i ? "L" : "M"}${((i / (POINTS - 1)) * 240).toFixed(1)} ${(60 - v * 56).toFixed(1)}`)
    .join(" ");
  const last = series[series.length - 1];
  const hh = String(Math.floor(uptime / 3600)).padStart(2, "0");
  const mm = String(Math.floor((uptime % 3600) / 60)).padStart(2, "0");
  const ss = String(uptime % 60).padStart(2, "0");

  return (
    <div className="telemetry" aria-hidden="true">
      <div className="telemetry-head">
        <span>
          <i className="status-dot" /> NOC · online
        </span>
        <span>VIX {clock}</span>
      </div>
      <svg className="telemetry-trace" viewBox="0 0 240 60" preserveAspectRatio="none">
        <defs>
          <linearGradient id="trace-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--green)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--green)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[15, 30, 45].map((y) => (
          <line key={y} x1="0" x2="240" y1={y} y2={y} className="trace-grid" />
        ))}
        <path d={`${path} L240 60 L0 60 Z`} fill="url(#trace-fill)" />
        <path d={path} className="trace-line" />
        <circle cx="240" cy={60 - last * 56} r="3" className="trace-head" />
      </svg>
      <div className="telemetry-grid">
        <div>
          <small>sinal</small>
          <b>{(-38 - last * 12).toFixed(1)} dBm</b>
        </div>
        <div>
          <small>sessão</small>
          <b>
            {hh}:{mm}:{ss}
          </b>
        </div>
        <div>
          <small>rota</small>
          <b>20°19′S 40°20′W</b>
        </div>
      </div>
      <div className="telemetry-bars">
        {series.slice(-24).map((v, i) => (
          <span key={i} style={{ transform: `scaleY(${v.toFixed(3)})` }} />
        ))}
      </div>
    </div>
  );
}
