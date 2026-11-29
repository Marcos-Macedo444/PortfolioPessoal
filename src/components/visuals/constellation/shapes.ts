// Pure, deterministic shape builders for the "Conexões em movimento" constellation.
// Every builder returns N particles as flat xyz arrays (world units, y up) plus a
// per-particle flow parameter in [0, 1] (or -1 when the particle does not carry a
// travelling signal). The renderer blends between them in a vertex shader.

export type Shape = { positions: Float32Array; flow: Float32Array };
export type Edge = [number, number];
export type Network = Shape & { nodes: number[][]; edges: Edge[] };

export const ACTS = [
  "signal",
  "signature",
  "network",
  "globe",
  "trajectory",
] as const;
export type Act = (typeof ACTS)[number];

// Scroll windows (start, end) of each transition; the vertex shader adds a small
// per-particle stagger, so these stay below 1 - MAX_STAGGER.
export const MAX_STAGGER = 0.05;
export const TRANSITIONS = [
  [0.1, 0.24],
  [0.4, 0.53],
  [0.62, 0.74],
  [0.84, 0.95],
] as const;

export const clamp = (n: number, lo = 0, hi = 1) =>
  Math.max(lo, Math.min(hi, n));
export const smooth = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function actAt(progress: number): Act {
  if (progress < 0.17) return "signal";
  if (progress < 0.465) return "signature";
  if (progress < 0.68) return "network";
  if (progress < 0.895) return "globe";
  return "trajectory";
}

export const localProgress = (
  top: number,
  height: number,
  stage: number,
  inset: number,
) => clamp((inset - top) / Math.max(1, height - stage));

// Mulberry32: tiny seeded PRNG so server tests and every visit draw the same scene.
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number) {
  const u = Math.max(1e-9, rand());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

function shape(count: number): Shape {
  return {
    positions: new Float32Array(count * 3),
    flow: new Float32Array(count).fill(-1),
  };
}

function put(s: Shape, i: number, x: number, y: number, z: number) {
  s.positions[i * 3] = x;
  s.positions[i * 3 + 1] = y;
  s.positions[i * 3 + 2] = z;
}

// Arc-length sampler for a polyline: returns point and tangent at fraction t.
export function polyline(vertices: number[][]) {
  const lengths = [0];
  for (let i = 1; i < vertices.length; i++) {
    const a = vertices[i - 1],
      b = vertices[i];
    lengths.push(
      lengths[i - 1] +
        Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] ?? 0) - (a[2] ?? 0)),
    );
  }
  const total = lengths[lengths.length - 1];
  return {
    total,
    at(t: number) {
      const d = clamp(t) * total;
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < d) i++;
      const a = vertices[i - 1],
        b = vertices[i];
      const span = lengths[i] - lengths[i - 1] || 1;
      const k = (d - lengths[i - 1]) / span;
      const az = a[2] ?? 0,
        bz = b[2] ?? 0;
      return {
        x: a[0] + (b[0] - a[0]) * k,
        y: a[1] + (b[1] - a[1]) * k,
        z: az + (bz - az) * k,
        tx: (b[0] - a[0]) / span,
        ty: (b[1] - a[1]) / span,
      };
    },
  };
}

// Act 1 — signal: a deep field of loose particles, like noise before a carrier.
export function signalField(count: number, seed = 1): Shape {
  const rand = random(seed);
  const s = shape(count);
  for (let i = 0; i < count; i++) {
    const z = -2.4 + rand() * 3.2;
    const spread = 1 + (1.2 - z) * 0.28;
    put(
      s,
      i,
      (rand() * 2 - 1) * 2.7 * spread,
      (rand() * 2 - 1) * 1.55 * spread,
      z,
    );
  }
  return s;
}

// The official MM signature as one continuous cable: two separate Ms joined by
// the same base line used in the static SVG fallback.
export const SIGNATURE = [
  [-1.6, -0.46],
  [-1.08, -0.46],
  [-1.08, 0.5],
  [-0.66, -0.16],
  [-0.24, 0.5],
  [-0.24, -0.46],
  [0.24, -0.46],
  [0.24, 0.5],
  [0.66, -0.16],
  [1.08, 0.5],
  [1.08, -0.46],
  [1.6, -0.46],
];

// Act 2 — signature: particles braid into a thick cable that writes MM.
export function signature(count: number, seed = 2): Shape {
  const rand = random(seed);
  const s = shape(count);
  const path = polyline(SIGNATURE);
  for (let i = 0; i < count; i++) {
    const t = rand();
    const p = path.at(t);
    // Braided strands: a fixed set of helical offsets around the path.
    const strand = Math.floor(rand() * 9);
    const angle = strand * 0.698 + t * 46;
    const radius = 0.028 + (strand % 3) * 0.012 + Math.abs(gaussian(rand)) * 0.006;
    const nx = -p.ty,
      ny = p.tx;
    put(
      s,
      i,
      p.x + nx * Math.cos(angle) * radius,
      p.y + ny * Math.cos(angle) * radius,
      p.z + Math.sin(angle) * radius,
    );
    s.flow[i] = t;
  }
  return s;
}

// Act 3 — network: nodes inside a flattened ellipsoid, each joined to its nearest
// neighbours; particles sit on nodes or along links, and links carry packets.
export function network(count: number, nodeCount = 44, seed = 3): Network {
  const rand = random(seed);
  const nodes: number[][] = [];
  let guard = 0;
  while (nodes.length < nodeCount && guard++ < 20000) {
    const u = rand() * 2 - 1,
      v = rand() * 2 - 1,
      w = rand() * 2 - 1;
    if (u * u + v * v + w * w > 1) continue;
    const node = [u * 1.65, v * 0.78, w * 0.85];
    if (
      nodes.every(
        (other) =>
          Math.hypot(
            other[0] - node[0],
            other[1] - node[1],
            other[2] - node[2],
          ) > 0.27,
      )
    )
      nodes.push(node);
  }
  const edges: Edge[] = [];
  const seen = new Set<string>();
  nodes.forEach((node, i) => {
    const nearest = nodes
      .map((other, j) => ({
        j,
        d: Math.hypot(
          other[0] - node[0],
          other[1] - node[1],
          other[2] - node[2],
        ),
      }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    for (const { j } of nearest) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push(i < j ? [i, j] : [j, i]);
    }
  });
  const s = shape(count) as Network;
  s.nodes = nodes;
  s.edges = edges;
  for (let i = 0; i < count; i++) {
    if (rand() < 0.24) {
      const n = nodes[Math.floor(rand() * nodes.length)];
      const r = 0.035;
      put(
        s,
        i,
        n[0] + gaussian(rand) * r,
        n[1] + gaussian(rand) * r,
        n[2] + gaussian(rand) * r,
      );
    } else {
      const [a, b] = edges[Math.floor(rand() * edges.length)].map(
        (k) => nodes[k],
      );
      const t = rand();
      const j = 0.007;
      put(
        s,
        i,
        a[0] + (b[0] - a[0]) * t + gaussian(rand) * j,
        a[1] + (b[1] - a[1]) * t + gaussian(rand) * j,
        a[2] + (b[2] - a[2]) * t + gaussian(rand) * j,
      );
      s.flow[i] = t;
    }
  }
  return s;
}

// Geographic helpers (degrees → unit sphere, y up, longitude 0 facing +z).
export function geo(lat: number, lon: number) {
  const la = (lat * Math.PI) / 180,
    lo = (lon * Math.PI) / 180;
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
}

export const ORIGIN = { name: "Vitória/ES", lat: -20.32, lon: -40.34 };
export const DESTINATIONS = [
  { name: "São Paulo", lat: -23.55, lon: -46.63 },
  { name: "Santiago", lat: -33.45, lon: -70.66 },
  { name: "Miami", lat: 25.76, lon: -80.19 },
  { name: "Nova York", lat: 40.71, lon: -74.0 },
  { name: "Lisboa", lat: 38.72, lon: -9.14 },
  { name: "Londres", lat: 51.5, lon: -0.12 },
  { name: "Lagos", lat: 6.52, lon: 3.37 },
  { name: "Cidade do Cabo", lat: -33.92, lon: 18.42 },
  { name: "Frankfurt", lat: 50.11, lon: 8.68 },
];
export const GLOBE_RADIUS = 0.98;

function slerp(a: number[], b: number[], t: number) {
  const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const omega = Math.acos(dot);
  if (omega < 1e-6) return a.slice();
  const sa = Math.sin((1 - t) * omega) / Math.sin(omega),
    sb = Math.sin(t * omega) / Math.sin(omega);
  return [0, 1, 2].map((k) => a[k] * sa + b[k] * sb);
}

// Act 4 — globe: a dotted sphere and lifted great-circle routes from Vitória.
export function globe(count: number, seed = 4): Shape {
  const rand = random(seed);
  const s = shape(count);
  const origin = geo(ORIGIN.lat, ORIGIN.lon);
  const surface = Math.floor(count * 0.58);
  const beacon = Math.floor(count * 0.02);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    if (i < surface) {
      const y = 1 - (2 * (i + 0.5)) / surface;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      put(
        s,
        i,
        Math.cos(theta) * r * GLOBE_RADIUS,
        y * GLOBE_RADIUS,
        Math.sin(theta) * r * GLOBE_RADIUS,
      );
    } else if (i < surface + beacon) {
      const r = 0.03;
      put(
        s,
        i,
        origin[0] * GLOBE_RADIUS * 1.02 + gaussian(rand) * r,
        origin[1] * GLOBE_RADIUS * 1.02 + gaussian(rand) * r,
        origin[2] * GLOBE_RADIUS * 1.02 + gaussian(rand) * r,
      );
      s.flow[i] = 2; // marks the origin beacon for the shader
    } else {
      const d = DESTINATIONS[Math.floor(rand() * DESTINATIONS.length)];
      const target = geo(d.lat, d.lon);
      const t = rand();
      const p = slerp(origin, target, t);
      const angle = Math.acos(
        clamp(
          origin[0] * target[0] + origin[1] * target[1] + origin[2] * target[2],
          -1,
          1,
        ),
      );
      const lift = 1 + Math.sin(Math.PI * t) * (0.08 + angle * 0.16);
      const j = 0.004;
      put(
        s,
        i,
        p[0] * GLOBE_RADIUS * lift + gaussian(rand) * j,
        p[1] * GLOBE_RADIUS * lift + gaussian(rand) * j,
        p[2] * GLOBE_RADIUS * lift + gaussian(rand) * j,
      );
      s.flow[i] = t;
    }
  }
  return s;
}

// Act 5 — trajectory: every particle tightens into one cable that enters from the
// right, turns once and falls exactly onto the timeline rail at the stage bottom.
export function trajectoryPath(
  endX: number,
  bottom: number,
  right: number,
  level: number,
) {
  const corner = Math.min(0.32, Math.max(0.08, (level - bottom) * 0.45));
  const vertices: number[][] = [[right, level, 0]];
  vertices.push([endX + corner, level, 0]);
  for (let k = 1; k < 8; k++) {
    const a = (k / 8) * (Math.PI / 2);
    vertices.push([
      endX + corner - Math.sin(a) * corner,
      level - (1 - Math.cos(a)) * corner,
      0,
    ]);
  }
  vertices.push([endX, level - corner, 0]);
  vertices.push([endX, bottom, 0]);
  return vertices;
}

export function trajectory(
  count: number,
  endX: number,
  bottom: number,
  right: number,
  level: number,
  seed = 5,
): Shape {
  const rand = random(seed);
  const s = shape(count);
  const path = polyline(trajectoryPath(endX, bottom, right, level));
  for (let i = 0; i < count; i++) {
    const t = Math.pow(rand(), 0.85);
    const p = path.at(t);
    // The bundle is loose on the right and a single thread at the rail.
    const r = 0.05 * Math.pow(1 - t, 1.6) + 0.0015;
    const a = rand() * Math.PI * 2;
    const nx = -p.ty,
      ny = p.tx;
    put(
      s,
      i,
      p.x + nx * Math.cos(a) * r,
      p.y + ny * Math.cos(a) * r,
      Math.sin(a) * r,
    );
    s.flow[i] = t;
  }
  return s;
}

// Per-particle randoms: stagger, phase, size and a unit direction for swirls.
export function seeds(count: number, seed = 6) {
  const rand = random(seed);
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    data[i * 4] = rand();
    data[i * 4 + 1] = rand();
    data[i * 4 + 2] = rand();
    data[i * 4 + 3] = rand();
  }
  return data;
}
