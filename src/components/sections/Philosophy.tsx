import { profile } from "@/data/profile";

export function Philosophy() {
  const words = profile.philosophy.split(" ");
  return (
    <aside className="philosophy container-shell">
      <span className="quote-mark" aria-hidden="true">
        “
      </span>
      <blockquote aria-label={profile.philosophy}>
        {words.map((word, i) => (
          <span
            key={i}
            className="word"
            aria-hidden="true"
            style={{ "--w": i / words.length } as React.CSSProperties}
          >
            {word}{" "}
          </span>
        ))}
      </blockquote>
      <p>Marcos Macêdo / O que guia meu trabalho</p>
    </aside>
  );
}
