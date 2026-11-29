"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// Silent background loop: nothing is downloaded until the element nears the
// viewport, playback pauses off-screen, and with motion off only the poster shows.
type Source = { src: string; type: string };

export function AmbientVideo({
  sources,
  compactSources,
  poster,
  compactPoster,
  className = "",
}: {
  sources: Source[];
  compactSources?: Source[];
  poster: string;
  compactPoster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotionPreference();
  const [armed, setArmed] = useState(false);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const query = matchMedia("(max-width: 700px)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const active = compact && compactSources ? compactSources : sources;
  const disabled = compact && compactSources !== undefined && compactSources.length === 0;

  useEffect(() => {
    const video = ref.current;
    if (!video || !motion || disabled) return;
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData;
    if (save) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setArmed(true);
          video.play().catch(() => {
            /* Autoplay refused: the poster stays. */
          });
        } else video.pause();
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [motion, compact, disabled]);

  if (disabled) return null;
  return (
    <video
      ref={ref}
      className={className}
      poster={compact && compactPoster ? compactPoster : poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      key={compact ? "compact" : "wide"}
      data-armed={armed || undefined}
    >
      {armed && active.map((s) => <source key={s.src} src={s.src} type={s.type} />)}
    </video>
  );
}
