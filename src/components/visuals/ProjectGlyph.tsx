// Animated SVG covers for projects without a screenshot. Pure SVG + CSS: no JS,
// paused by the global motion preference, a single static pose when reduced.

function Finance() {
  const bars = [42, 64, 38, 78, 56, 92, 70];
  return (
    <g>
      {[30, 60, 90].map((y) => (
        <line key={y} className="glyph-grid" x1="24" x2="296" y1={y} y2={y} />
      ))}
      {bars.map((h, i) => (
        <rect
          key={i}
          className="glyph-bar"
          style={{ animationDelay: `${i * 0.18}s` }}
          x={34 + i * 38}
          y={118 - h}
          width="18"
          height={h}
          rx="2"
        />
      ))}
      <path
        className="glyph-trace"
        d="M43 82 L81 60 L119 86 L157 48 L195 66 L233 30 L271 44"
      />
      <circle className="glyph-dot" cx="271" cy="44" r="4" />
    </g>
  );
}

function Pixels() {
  const cells = [];
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 16; x++) {
      const v = (Math.sin(x * 0.7 + y * 1.3) + Math.cos(x * 0.3 - y)) / 4 + 0.5;
      cells.push(
        <rect
          key={`${x}-${y}`}
          className="glyph-pixel"
          x={24 + x * 17}
          y={14 + y * 17}
          width="15"
          height="15"
          style={{ opacity: 0.15 + v * 0.6 }}
        />,
      );
    }
  return (
    <g>
      {cells}
      <g className="glyph-kernel">
        <rect x="24" y="14" width="49" height="49" rx="2" />
        <path d="M40.3 14 V63 M56.7 14 V63 M24 30.3 H73 M24 46.7 H73" />
      </g>
      <path className="glyph-edge" d="M24 104 C80 70 120 120 170 84 S260 40 296 70" />
    </g>
  );
}

function Calendar() {
  return (
    <g>
      {Array.from({ length: 14 }, (_, i) => (
        <g key={i}>
          <rect
            className="glyph-tile"
            x={24 + (i % 7) * 30}
            y={22 + Math.floor(i / 7) * 34}
            width="24"
            height="26"
            rx="3"
          />
          <path
            className="glyph-check"
            style={{ animationDelay: `${i * 0.22}s` }}
            d={`M${30 + (i % 7) * 30} ${36 + Math.floor(i / 7) * 34} l4 4 l8 -9`}
          />
        </g>
      ))}
      <g className="glyph-hourglass">
        <path d="M250 22 h36 M250 112 h36 M254 22 C254 52 282 52 282 67 C282 82 254 82 254 112 M282 22 C282 52 254 52 254 67 C254 82 282 82 282 112" />
        <circle className="glyph-sand" cx="268" cy="70" r="2.4" />
      </g>
    </g>
  );
}

function Film() {
  return (
    <g>
      <g className="glyph-strip">
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={`translate(${i * 54} 0)`}>
            <rect className="glyph-frame" x="0" y="24" width="46" height="34" rx="2" />
            <rect className="glyph-hole" x="6" y="14" width="6" height="5" />
            <rect className="glyph-hole" x="30" y="14" width="6" height="5" />
            <rect className="glyph-hole" x="6" y="63" width="6" height="5" />
            <rect className="glyph-hole" x="30" y="63" width="6" height="5" />
          </g>
        ))}
      </g>
      <path className="glyph-route" d="M40 104 H120 M120 104 V92 H200 M120 104 V116 H200 M200 92 H280" />
      {[
        [40, 104],
        [120, 104],
        [200, 92],
        [200, 116],
        [280, 92],
      ].map(([x, y], i) => (
        <circle
          key={i}
          className="glyph-node"
          style={{ animationDelay: `${i * 0.35}s` }}
          cx={x}
          cy={y}
          r="4"
        />
      ))}
    </g>
  );
}

const GLYPHS: Record<string, () => React.ReactElement> = {
  "finance-system": Finance,
  "image-processing": Pixels,
  "horas-academy": Calendar,
  "crazy-cine": Film,
};

export function hasProjectGlyph(id: string) {
  return id in GLYPHS;
}

export function ProjectGlyph({ id }: { id: string }) {
  const Glyph = GLYPHS[id];
  if (!Glyph) return null;
  return (
    <div className="project-glyph">
      <svg viewBox="0 0 320 130" preserveAspectRatio="xMidYMid meet">
        <Glyph />
      </svg>
    </div>
  );
}
