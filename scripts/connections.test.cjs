const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const test = require("node:test");

const source = fs.readFileSync(
  "src/components/visuals/constellation/shapes.ts",
  "utf8",
);
const shapes = {};
vm.runInNewContext(
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { exports: shapes, Math, Float32Array, Set },
);
const {
  ACTS,
  TRANSITIONS,
  MAX_STAGGER,
  actAt,
  localProgress,
  signalField,
  signature,
  network,
  globe,
  trajectory,
  trajectoryPath,
  polyline,
  seeds,
  geo,
  ORIGIN,
  GLOBE_RADIUS,
} = shapes;

const finite = (array) => array.every((n) => Number.isFinite(n));

test("local scroll progress is bounded and reversible", () => {
  assert.equal(localProgress(1000, 2000, 800, 88), 0);
  assert.equal(localProgress(-2000, 2000, 800, 88), 1);
  assert.equal(localProgress(-512, 2000, 800, 88), 0.5);
});

test("five acts in order, every transition completes before the end", () => {
  assert.deepEqual([...ACTS], [
    "signal",
    "signature",
    "network",
    "globe",
    "trajectory",
  ]);
  const seen = [];
  for (let p = 0; p <= 1; p += 0.005) {
    const act = actAt(p);
    if (seen[seen.length - 1] !== act) seen.push(act);
  }
  assert.deepEqual(seen, [...ACTS]);
  let previous = 0;
  for (const [start, end] of TRANSITIONS) {
    assert.ok(start >= previous && end > start);
    assert.ok(end + MAX_STAGGER <= 1);
    previous = end;
  }
});

test("all shapes are deterministic, finite and sized to the particle count", () => {
  const count = 3000;
  for (const build of [signalField, signature, (n) => network(n), globe]) {
    const a = build(count),
      b = build(count);
    assert.equal(a.positions.length, count * 3);
    assert.equal(a.flow.length, count);
    assert.ok(finite([...a.positions]));
    assert.deepEqual([...a.positions], [...b.positions]);
  }
  assert.equal(seeds(count).length, count * 4);
});

test("the signature stays a readable MM inside its box", () => {
  const { positions, flow } = signature(4000);
  for (let i = 0; i < 4000; i++) {
    assert.ok(Math.abs(positions[i * 3]) < 1.7);
    assert.ok(Math.abs(positions[i * 3 + 1]) < 0.6);
    assert.ok(flow[i] >= 0 && flow[i] <= 1);
  }
});

test("the network connects every node and carries packets on links", () => {
  const net = network(5000);
  assert.ok(net.nodes.length >= 30, `only ${net.nodes.length} nodes`);
  const degree = new Array(net.nodes.length).fill(0);
  for (const [a, b] of net.edges) {
    assert.notEqual(a, b);
    degree[a]++;
    degree[b]++;
  }
  assert.ok(degree.every((d) => d > 0));
  const onLinks = [...net.flow].filter((f) => f >= 0).length;
  assert.ok(onLinks > 5000 * 0.6);
});

test("globe routes leave Vitória and the beacon sits on it", () => {
  const world = globe(6000);
  const origin = geo(ORIGIN.lat, ORIGIN.lon).map((n) => n * GLOBE_RADIUS);
  let beacons = 0;
  for (let i = 0; i < 6000; i++) {
    const p = [0, 1, 2].map((k) => world.positions[i * 3 + k]);
    const r = Math.hypot(...p);
    assert.ok(r > GLOBE_RADIUS * 0.9 && r < GLOBE_RADIUS * 1.7);
    if (world.flow[i] === 2) {
      beacons++;
      assert.ok(Math.hypot(...p.map((n, k) => n - origin[k])) < 0.2);
    }
  }
  assert.ok(beacons > 0);
});

test("the final cable lands on the timeline rail at the stage bottom", () => {
  for (const [endX, bottom, right, level] of [
    [-2.1, -1.47, 2.9, 0.18],
    [-0.55, -1.47, 1, 0.47],
  ]) {
    const path = trajectoryPath(endX, bottom, right, level);
    const last = path[path.length - 1];
    assert.equal(last[0], endX);
    assert.equal(last[1], bottom);
    const line = polyline(path);
    const end = line.at(1);
    assert.ok(Math.abs(end.x - endX) < 1e-9 && Math.abs(end.y - bottom) < 1e-9);
    const trail = trajectory(4000, endX, bottom, right, level);
    // Particles near the end of the cable converge onto the rail.
    for (let i = 0; i < 4000; i++) {
      if (trail.flow[i] > 0.995)
        assert.ok(Math.abs(trail.positions[i * 3] - endX) < 0.01);
    }
  }
});
