// Fixed atmospheric layers behind the whole site: a perspective grid, two slow
// light fields, film grain and a faint scanline. Pure CSS, no JavaScript.
export function Ambient() {
  return (
    <div className="ambient" aria-hidden="true">
      <div className="ambient-grid" />
      <div className="ambient-glow ambient-glow-a" />
      <div className="ambient-glow ambient-glow-b" />
      <div className="ambient-grain" />
      <div className="ambient-scan" />
    </div>
  );
}
