import * as THREE from "three";

// A signal terrain: a grid of points displaced by flowing noise, seen from a low
// camera. Peaks glow green, packets streak along grid rows, the pointer raises a
// ripple and "Acelerar" warps the flow speed and field of view.

const vertexShader = /* glsl */ `
  attribute vec2 aCell;
  uniform float uTime;
  uniform float uFlow;
  uniform float uSize;
  uniform vec2 uPointer;
  uniform float uPointerActive;
  uniform float uIntro;
  varying float vHeight;
  varying float vFog;
  varying float vPacket;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
      -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vec3 p = position;
    float z = p.z - uFlow;
    // Layered noise: broad ridges plus fine signal chatter.
    float h = snoise(vec2(p.x * 0.11, z * 0.09)) * 1.25
      + snoise(vec2(p.x * 0.32 + 7.0, z * 0.27)) * 0.38
      + snoise(vec2(p.x * 1.1, z * 0.9 + uTime * 0.4)) * 0.05;
    // A calm valley in the middle keeps the name readable on top.
    float valley = smoothstep(0.0, 9.0, abs(p.x));
    h *= 0.35 + valley * 0.9;
    // Pointer ripple, projected on the terrain plane.
    float d = distance(p.xz, uPointer);
    h += uPointerActive * sin(d * 2.4 - uTime * 5.0) * exp(-d * 0.42) * 0.55;
    // Rising intro: the terrain grows out of a flat plane.
    h *= uIntro;
    p.y += h;

    // Packets: bright heads racing along some grid rows towards the camera.
    float row = aCell.x;
    float lane = step(0.93, fract(sin(row * 12.9898) * 43758.5453));
    float head = fract(aCell.y * 0.035 + uTime * (0.22 + fract(row * 0.37) * 0.25));
    vPacket = lane * pow(head, 26.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vHeight = h;
    vFog = smoothstep(48.0, 14.0, -mv.z);
    gl_PointSize = uSize * (1.0 + vPacket * 2.5 + max(0.0, h) * 0.25) / -mv.z;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uBlue;
  uniform vec3 uGreen;
  uniform vec3 uDeep;
  uniform float uOpacity;
  varying float vHeight;
  varying float vFog;
  varying float vPacket;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float soft = smoothstep(0.5, 0.0, r);
    float peak = smoothstep(0.55, 1.5, vHeight);
    vec3 color = mix(uDeep, uBlue, smoothstep(-1.2, 0.4, vHeight));
    color = mix(color, uGreen, max(peak, vPacket));
    float alpha = soft * vFog * (0.42 + peak * 0.5 + vPacket);
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0) * uOpacity);
  }
`;

export type TerrainHandle = {
  setBoost(on: boolean): void;
  setActivity(value: number): void;
  dispose(): void;
};

export function mountTerrain(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  moving: () => boolean,
): TerrainHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  const compact = matchMedia("(max-width: 700px)").matches;
  const modest = compact || (navigator.hardwareConcurrency || 8) <= 4;
  const cols = compact ? 110 : modest ? 150 : 210;
  const rows = compact ? 90 : modest ? 110 : 140;
  const width = 44,
    depth = 60;

  const positions = new Float32Array(cols * rows * 3);
  const cells = new Float32Array(cols * rows * 2);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      positions[i * 3] = (c / (cols - 1) - 0.5) * width;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = -(r / (rows - 1)) * depth + 6;
      cells[i * 2] = c;
      cells[i * 2 + 1] = r;
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aCell", new THREE.BufferAttribute(cells, 2));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -24), 60);

  const uniforms = {
    uTime: { value: 0 },
    uFlow: { value: 0 },
    uSize: { value: 60 },
    uPointer: { value: new THREE.Vector2(0, -999) },
    uPointerActive: { value: 0 },
    uIntro: { value: 0 },
    uBlue: { value: new THREE.Color() },
    uGreen: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uOpacity: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Points(geometry, material));
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 80);
  const baseFov = 58;

  let frame = 0,
    last = 0,
    time = 0,
    flow = 0,
    speed = 1,
    targetSpeed = 1,
    activity = 1,
    visible = true,
    disposed = false,
    pointerGoal = 0,
    pointerActive = 0,
    intro = 0;
  const pointer = new THREE.Vector2(0, -999);
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  const theme = () => {
    const styles = getComputedStyle(host);
    uniforms.uBlue.value.set(styles.getPropertyValue("--blue").trim() || "#4c8dff");
    uniforms.uGreen.value.set(styles.getPropertyValue("--green").trim() || "#65f5a2");
    const light = document.documentElement.dataset.theme === "light";
    uniforms.uDeep.value.set(light ? "#9fb6d8" : "#16305a");
    material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    uniforms.uOpacity.value = light ? 0.85 : 1;
    material.needsUpdate = true;
  };
  const resize = () => {
    const bounds = host.getBoundingClientRect();
    const w = Math.max(1, bounds.width),
      h = Math.max(1, bounds.height);
    const dpr = Math.min(devicePixelRatio || 1, compact ? 1.25 : 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uSize.value = (compact ? 52 : 64) * dpr;
  };

  function render(now: number) {
    frame = 0;
    if (disposed || !visible || document.hidden || !moving()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    speed += (targetSpeed - speed) * Math.min(1, dt * 3);
    flow += dt * 2.2 * speed * activity;
    intro = Math.min(1, intro + dt * 0.55);
    pointerActive += (pointerGoal - pointerActive) * Math.min(1, dt * 4);
    uniforms.uTime.value = time;
    uniforms.uFlow.value = flow;
    uniforms.uIntro.value = 1 - Math.pow(1 - intro, 3);
    uniforms.uPointer.value.copy(pointer);
    uniforms.uPointerActive.value = pointerActive;
    const warp = (speed - 1) / 2.4;
    camera.fov = baseFov + warp * 22;
    camera.position.set(Math.sin(time * 0.15) * 0.6, 2.3 - warp * 0.4, 7.5);
    camera.lookAt(0, 0.6, -14);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    host.dataset.frames = String((Number(host.dataset.frames) || 0) + 1);
    request();
  }
  function request() {
    if (!frame && visible && !document.hidden && moving() && !disposed)
      frame = requestAnimationFrame(render);
  }
  function suspend() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const bounds = host.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -(((event.clientY - bounds.top) / bounds.height) * 2 - 1),
    );
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) {
      pointer.set(hit.x, hit.z);
      pointerGoal = 1;
    } else pointerGoal = 0;
    request();
  };
  const onLeave = () => (pointerGoal = 0);
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerleave", onLeave);

  const observer = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) request();
    else suspend();
  });
  observer.observe(host);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(host);
  const themeObserver = new MutationObserver(theme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const onVisibility = () => (document.hidden ? suspend() : request());
  document.addEventListener("visibilitychange", onVisibility);

  theme();
  resize();
  renderer.render(scene, camera);
  request();

  return {
    setBoost(on) {
      targetSpeed = on ? 3.4 : 1;
      request();
    },
    setActivity(value) {
      activity = value;
    },
    dispose() {
      disposed = true;
      suspend();
      observer.disconnect();
      sizeObserver.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
