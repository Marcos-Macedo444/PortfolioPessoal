"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionPreference } from "@/components/ui/Preferences";

// Silent background loop: nothing is downloaded until the element nears the
// viewport, playback pauses off-screen, and with motion off only the poster shows.
export function AmbientVideo({
  sources,
  poster,
  className = "",
}: {
  sources: { src: string; type: string }[];
  poster: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotionPreference();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || !motion) return;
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
  }, [motion]);

  return (
    <video
      ref={ref}
      className={className}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      data-armed={armed || undefined}
    >
      {armed && sources.map((s) => <source key={s.src} src={s.src} type={s.type} />)}
    </video>
  );
}
