import * as THREE from "three";
import {
  ACTS,
  TRANSITIONS,
  actAt,
  clamp,
  globe,
  localProgress,
  network,
  seeds,
  signalField,
  signature,
  smooth,
  trajectory,
  DESTINATIONS,
} from "./shapes";

const FOV = 40;
const DISTANCE = 4;
const HALF_HEIGHT = Math.tan(((FOV / 2) * Math.PI) / 180) * DISTANCE;

const vertexShader = /* glsl */ `
  attribute vec3 aSignature;
  attribute vec3 aNetwork;
  attribute vec3 aGlobe;
  attribute vec3 aTrail;
  attribute vec4 aFlow;
  attribute vec4 aSeed;
  uniform float uProgress;
  uniform float uTime;
  uniform float uSigFit;
  uniform float uNetFit;
  uniform float uGlobeFit;
  uniform float uPortrait;
  uniform float uNetAngle;
  uniform float uGlobeAngle;
  uniform float uSize;
  uniform float uAspect;
  uniform vec2 uPointer;
  uniform float uPointerActive;
  uniform vec3 uPing;
  varying float vAlpha;
  varying float vGreen;

  vec3 rotY(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  }
  vec3 rotX(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  }
  // A short bright head travelling along a path parameter t in [0, 1].
  float packet(float t, float speed, float count) {
    if (t < 0.0) return 0.0;
    float d = fract(t * count - uTime * speed);
    return pow(d, 18.0);
  }

  void main() {
    float s = aSeed.x * ${0.05.toFixed(3)};
    float w1 = smoothstep(${TRANSITIONS[0][0]} + s, ${TRANSITIONS[0][1]} + s, uProgress);
    float w2 = smoothstep(${TRANSITIONS[1][0]} + s, ${TRANSITIONS[1][1]} + s, uProgress);
    float w3 = smoothstep(${TRANSITIONS[2][0]} + s, ${TRANSITIONS[2][1]} + s, uProgress);
    float w4 = smoothstep(${TRANSITIONS[3][0]} + s, ${TRANSITIONS[3][1]} + s, uProgress);

    float phase = aSeed.y * 6.2832;
    vec3 noise = position + vec3(
      sin(uTime * 0.21 + phase) * 0.07,
      cos(uTime * 0.17 + aSeed.z * 6.2832) * 0.06,
      sin(uTime * 0.13 + aSeed.w * 6.2832) * 0.1
    );
    vec3 sig = aSignature * uSigFit;
    sig.z += sin(sig.x * 2.6 - uTime * 1.3) * 0.035;
    vec3 net = rotY(aNetwork, uNetAngle);
    net = mix(net, vec3(-net.y, net.x, net.z), uPortrait) * uNetFit;
    vec3 glo = rotX(rotY(aGlobe, uGlobeAngle), 0.38) * uGlobeFit;

    vec3 p = mix(noise, sig, w1);
    p = mix(p, net, w2);
    p = mix(p, glo, w3);
    p = mix(p, aTrail, w4);

    // Each transition throws particles outward before they settle.
    float burst = sin(3.14159 * w1) + sin(3.14159 * w2) + sin(3.14159 * w3)
      + 0.55 * sin(3.14159 * w4);
    vec3 dir = normalize(aSeed.yzw - 0.5 + 0.0001);
    p += dir * burst * 0.2 * (0.35 + aSeed.x);

    float g = 0.0;
    g += w1 * (1.0 - w2) * packet(aFlow.x, 0.22, 3.0);
    g += w2 * (1.0 - w3) * packet(aFlow.y, 0.55, 1.0);
    g += w3 * (1.0 - w4) * (aFlow.z > 1.5 ? 0.75 + 0.25 * sin(uTime * 5.0)
      : packet(aFlow.z, 0.42, 1.0));
    g += w4 * packet(aFlow.w, 0.45, 5.0);
    g += (1.0 - w1) * pow(0.5 + 0.5 * sin(uTime * 1.7 + aSeed.y * 40.0), 22.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    // Pointer probe and click ping work in screen space, on top of any act.
    vec2 ndc = gl_Position.xy / gl_Position.w;
    vec2 delta = (ndc - uPointer) * vec2(uAspect, 1.0);
    float dist = length(delta);
    vec2 away = delta / max(dist, 0.0001);
    float probe = uPointerActive * smoothstep(0.32, 0.0, dist);
    float age = uPing.z;
    vec2 pingDelta = (ndc - uPing.xy) * vec2(uAspect, 1.0);
    float pingDist = length(pingDelta);
    float ring = smoothstep(0.1, 0.0, abs(pingDist - age * 1.25))
      * smoothstep(1.7, 0.0, age);
    vec2 pingAway = pingDelta / max(pingDist, 0.0001);
    ndc += (away * probe * 0.075 + pingAway * ring * 0.05) / vec2(uAspect, 1.0);
    gl_Position.xy = ndc * gl_Position.w;

    float lit = clamp(g + probe * 0.8 + ring, 0.0, 1.0);
    vGreen = lit;
    vAlpha = (0.34 + aSeed.z * 0.46) * (0.55 + 0.45 * w1) + lit * 0.7;
    gl_PointSize = uSize * (0.55 + aSeed.z * 0.9) * (1.0 + lit * 1.4)
      / max(0.6, -mv.z);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uBlue;
  uniform vec3 uGreen;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vGreen;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float soft = smoothstep(0.5, 0.08, r);
    gl_FragColor = vec4(mix(uBlue, uGreen, vGreen), soft * clamp(vAlpha, 0.0, 1.0) * uOpacity);
  }
`;

export function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function mountConstellation(root: HTMLElement, moving: () => boolean) {
  const stage = root.querySelector<HTMLElement>(".cable-stage")!;
  const canvas = root.querySelector<HTMLCanvasElement>(".constellation-canvas")!;
  const latency = root.querySelector<HTMLElement>("[data-hud-latency]");
  const route = root.querySelector<HTMLElement>("[data-hud-route]");
  if (!supportsWebGL()) return () => {};

  const compact = matchMedia("(max-width: 700px)").matches;
  const modest =
    compact || (navigator.hardwareConcurrency || 8) <= 4 ? 0.55 : 1;
  const count = Math.round((compact ? 9000 : 17000) * modest);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    return () => {};
  }
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  camera.position.set(0, 0, DISTANCE);

  const signal = signalField(count);
  const sig = signature(count);
  const net = network(count);
  const world = globe(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(signal.positions, 3));
  geometry.setAttribute("aSignature", new THREE.BufferAttribute(sig.positions, 3));
  geometry.setAttribute("aNetwork", new THREE.BufferAttribute(net.positions, 3));
  geometry.setAttribute("aGlobe", new THREE.BufferAttribute(world.positions, 3));
  const trailAttribute = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("aTrail", trailAttribute);
  const flow = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    flow[i * 4] = sig.flow[i];
    flow[i * 4 + 1] = net.flow[i];
    flow[i * 4 + 2] = world.flow[i];
  }
  const flowAttribute = new THREE.BufferAttribute(flow, 4);
  geometry.setAttribute("aFlow", flowAttribute);
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds(count), 4));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);

  const uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uSigFit: { value: 1 },
    uNetFit: { value: 1 },
    uGlobeFit: { value: 1 },
    uPortrait: { value: 0 },
    uNetAngle: { value: 0 },
    uGlobeAngle: { value: 0 },
    uSize: { value: 10 },
    uAspect: { value: 1 },
    uPointer: { value: new THREE.Vector2(9, 9) },
    uPointerActive: { value: 0 },
    uPing: { value: new THREE.Vector3(9, 9, 9) },
    uBlue: { value: new THREE.Color() },
    uGreen: { value: new THREE.Color() },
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
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  // Network links drawn once as thin segments; only their opacity animates.
  const linkPositions = new Float32Array(net.edges.length * 6);
  net.edges.forEach(([a, b], i) => {
    linkPositions.set(net.nodes[a], i * 6);
    linkPositions.set(net.nodes[b], i * 6 + 3);
  });
  const linkGeometry = new THREE.BufferGeometry();
  linkGeometry.setAttribute("position", new THREE.BufferAttribute(linkPositions, 3));
  const linkMaterial = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const linkPivot = new THREE.Group();
  const links = new THREE.LineSegments(linkGeometry, linkMaterial);
  linkPivot.add(links);
  scene.add(linkPivot);

  let width = 1,
    height = 1,
    extent = 1,
    inset = 0,
    visible = false,
    frame = 0,
    last = 0,
    time = 0,
    shown = 0,
    target = 0,
    pointerX = 0,
    pointerY = 0,
    pointerActive = 0,
    pointerGoal = 0,
    pingStart = -10,
    hudClock = 0,
    disposed = false,
    rendered = false;
  let currentAct = "";

  const theme = () => {
    const styles = getComputedStyle(root);
    const blue = styles.getPropertyValue("--blue").trim() || "#4c8dff";
    const green = styles.getPropertyValue("--green").trim() || "#65f5a2";
    uniforms.uBlue.value.set(blue);
    uniforms.uGreen.value.set(green);
    linkMaterial.color.set(blue);
    const light = document.documentElement.dataset.theme === "light";
    material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    uniforms.uOpacity.value = light ? 0.9 : 0.85;
    material.needsUpdate = true;
  };

  const metrics = () => {
    const bounds = stage.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    extent = root.getBoundingClientRect().height;
    inset = parseFloat(getComputedStyle(stage).top) || 0;
    const dpr = Math.min(devicePixelRatio || 1, compact ? 1.25 : 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const halfW = HALF_HEIGHT * aspect;
    const portrait = aspect < 0.9;
    uniforms.uAspect.value = aspect;
    uniforms.uPortrait.value = portrait ? 1 : 0;
    uniforms.uSigFit.value = Math.min(1, (halfW * 0.9) / 1.65);
    uniforms.uNetFit.value = portrait
      ? Math.min(1, (halfW * 0.9) / 0.9, (HALF_HEIGHT * 0.86) / 1.7)
      : Math.min(1, (halfW * 0.9) / 1.75, (HALF_HEIGHT * 0.86) / 0.85);
    uniforms.uGlobeFit.value = Math.min(
      1,
      (halfW * 0.86) / 1.15,
      (HALF_HEIGHT * 0.8) / 1.15,
    );
    uniforms.uSize.value = (compact ? 15 : 13) * dpr * Math.min(1.3, height / 760);
    linkPivot.scale.setScalar(uniforms.uNetFit.value);
    linkPivot.rotation.z = portrait ? Math.PI / 2 : 0;

    // The final cable lands exactly on the timeline rail measured in the DOM.
    const rail = document.querySelector<HTMLElement>(".experience-list");
    const railX = rail
      ? rail.getBoundingClientRect().left - bounds.left + (compact ? 9 : 27)
      : width * 0.08;
    const endX = (railX / width) * 2 * halfW - halfW;
    const trail = trajectory(
      count,
      endX,
      -HALF_HEIGHT - 0.02,
      halfW + 0.35,
      HALF_HEIGHT * (compact ? 0.32 : 0.12),
    );
    trailAttribute.array.set(trail.positions);
    trailAttribute.needsUpdate = true;
    for (let i = 0; i < count; i++) flow[i * 4 + 3] = trail.flow[i];
    flowAttribute.needsUpdate = true;
    root.dataset.railX = railX.toFixed(1);
    request();
  };

  const readProgress = () =>
    localProgress(root.getBoundingClientRect().top, extent, stage.offsetHeight, inset);

  function render(now: number) {
    frame = 0;
    if (disposed || !visible || document.hidden || !moving()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    target = readProgress();
    shown += (target - shown) * Math.min(1, dt * 7);
    if (Math.abs(target - shown) < 0.0004) shown = target;
    pointerActive += (pointerGoal - pointerActive) * Math.min(1, dt * 6);

    const p = shown;
    const toNetwork = smooth(TRANSITIONS[1][0], TRANSITIONS[1][1] + 0.05, p);
    const toGlobe = smooth(TRANSITIONS[2][0], TRANSITIONS[2][1] + 0.05, p);
    const toTrail = smooth(TRANSITIONS[3][0], TRANSITIONS[3][1], p);
    uniforms.uProgress.value = p;
    uniforms.uTime.value = time;
    uniforms.uNetAngle.value = time * 0.16 + p * 2.2;
    uniforms.uGlobeAngle.value = Math.sin(time * 0.22) * 0.32 + (p - 0.7) * 1.6;
    linkPivot.rotation.y = uniforms.uNetAngle.value;
    linkMaterial.opacity = toNetwork * (1 - toGlobe) * 0.28;
    uniforms.uPointer.value.set(pointerX, pointerY);
    uniforms.uPointerActive.value = pointerActive * (1 - toTrail);
    uniforms.uPing.value.set(
      uniforms.uPing.value.x,
      uniforms.uPing.value.y,
      time - pingStart,
    );

    // Gentle orbit in the middle acts; the camera is frontal again for the handoff.
    const sway = Math.sin(Math.PI * clamp((p - 0.3) / 0.6)) * (1 - toTrail);
    camera.position.set(
      Math.sin(time * 0.12) * 0.25 * sway + pointerX * 0.18 * sway,
      Math.cos(time * 0.1) * 0.12 * sway + pointerY * 0.12 * sway,
      DISTANCE,
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    const act = actAt(p);
    if (act !== currentAct) {
      currentAct = act;
      root.dataset.act = act;
    }
    hudClock += dt;
    if (hudClock > 0.6) {
      hudClock = 0;
      if (latency)
        latency.textContent = `${(11 + Math.sin(time * 1.3) * 2.2 + Math.random() * 1.4).toFixed(1)} ms`;
      if (route) {
        const d = DESTINATIONS[Math.floor(time / 1.8) % DESTINATIONS.length];
        route.textContent = d.name;
      }
    }
    if (!rendered) {
      rendered = true;
      root.dataset.animated = "true";
    }
    root.dataset.progress = p.toFixed(3);
    request();
  }

  function request() {
    if (!frame && visible && !document.hidden && moving())
      frame = requestAnimationFrame(render);
  }
  function suspend() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  const toNdc = (event: PointerEvent) => {
    const bounds = stage.getBoundingClientRect();
    return [
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -(((event.clientY - bounds.top) / bounds.height) * 2 - 1),
    ];
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    [pointerX, pointerY] = toNdc(event);
    pointerGoal = 1;
    request();
  };
  const onLeave = () => {
    pointerGoal = 0;
  };
  const onDown = (event: PointerEvent) => {
    const [x, y] = toNdc(event);
    uniforms.uPing.value.set(x, y, 0);
    pingStart = time;
    root.dataset.pinged = String((Number(root.dataset.pinged) || 0) + 1);
    request();
  };
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("pointerdown", onDown);

  const observer = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) request();
    else suspend();
  });
  observer.observe(stage);
  const resize = new ResizeObserver(metrics);
  resize.observe(root);
  resize.observe(stage);
  const themeObserver = new MutationObserver(theme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const onVisibility = () => (document.hidden ? suspend() : request());
  window.addEventListener("scroll", request, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    suspend();
    delete root.dataset.animated;
  });

  theme();
  metrics();
  shown = target = readProgress();
  root.dataset.acts = ACTS.join(" ");

  return () => {
    disposed = true;
    suspend();
    observer.disconnect();
    resize.disconnect();
    themeObserver.disconnect();
    window.removeEventListener("scroll", request);
    document.removeEventListener("visibilitychange", onVisibility);
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerleave", onLeave);
    stage.removeEventListener("pointerdown", onDown);
    geometry.dispose();
    material.dispose();
    linkGeometry.dispose();
    linkMaterial.dispose();
    renderer.dispose();
    delete root.dataset.animated;
    delete root.dataset.act;
  };
}
