import { smooth, SEQ, HOME, STOPS } from './timeline.js';
import { buildText } from './portrait/text.js';
import { pixels, EYES, GRID } from './portrait/sample.js';
import { DUST, buildCloud, shapeMasks } from './portrait/cloud.js';
import * as sh from './portrait/shaders.js';

const TURN = [STOPS.chave, STOPS.estagio, STOPS.trofeu, STOPS.terminal, STOPS.tecnico]; // ponto da rolagem em que cada forma está de frente
const FACE = { u: 0.5715, v: 0.27, z: 0.32 }; // centro do rosto na foto (z = profundidade 0..1)

const loadImage = (src) => new Promise((ok, err) => { const i = new Image(); i.onload = () => i.decode().catch(() => {}).then(() => ok(i)); i.onerror = err; i.src = src; });

// Entrega cada lote de atributos por onPart. O trabalho pesado fica no Worker; se ele não existir ou falhar, segue em fatias na página.
function makeCloud(input, onPart) {
  const slices = async () => {
    for (const part of buildCloud(input, () => input.masks)) { if (part) onPart(part); await new Promise((ok) => setTimeout(ok, 8)); }
  };
  let worker, parts = 0;
  try { worker = new Worker(new URL('./portrait/cloud.worker.js', import.meta.url), { type: 'module' }); } catch { slices(); return; }
  worker.onmessage = (e) => { onPart(e.data); if (++parts === (input?.hero ? 2 : 6)) input = null; }; // tudo entregue: solta os pixels
  worker.onerror = (e) => { e.preventDefault(); worker.terminate(); if (!parts) slices(); };
  worker.postMessage(input); // copia: a página guarda o original para o plano B
}

export async function createPortrait(ctx) {
  const { THREE, scene, camera, renderer, quality, view } = ctx;
  const base = `${import.meta.env.BASE_URL}scene/`;
  const [personImg, bgImg, depthImg, text] = await Promise.all([
    loadImage(`${base}person.webp`), loadImage(`${base}bg.webp`), loadImage(`${base}depth.png`),
    buildText(THREE, quality.mobile, renderer.capabilities.getMaxAnisotropy()),
  ]);

  const texture = (img, mip, premult) => {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = !!premult; t.generateMipmaps = mip;
    t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true; return t;
  };
  const personTex = texture(personImg, true, true), bgTex = texture(bgImg, true), depthTex = texture(depthImg, false);
  bgTex.wrapS = bgTex.wrapT = THREE.MirroredRepeatWrapping; // a parede corre junto com a câmera

  // uniforms compartilhados por referência entre os materiais
  const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, M4 = THREE.Matrix4;
  const U = {
    uImg: { value: new V4() }, uDepth: { value: 1.5 }, uRes: { value: new V2() }, uDpr: { value: 1 }, uGrainT: { value: 0 },
    uReveal: { value: 0 }, uFoc: { value: new V2(0.55, 0.3) }, uRig: { value: new M4() }, uMat: { value: new M4() }, uPS: { value: new V3(0, 0, 1) },
    uWord: { value: [new V4(), new V4()] }, uBlur: { value: 0 }, uPerson: { value: personTex },
  };
  const material = (vertexShader, fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { ...U, ...uniforms }, depthTest: false, depthWrite: false,
    transparent: true, premultipliedAlpha: true, ...extra,
  });
  const add = (obj, renderOrder) => { obj.frustumCulled = false; obj.matrixAutoUpdate = false; obj.renderOrder = renderOrder; scene.add(obj); return obj; };

  // ---------- parede
  const W = {
    uBg: { value: bgTex }, uWall: { value: new V4() }, uHero: { value: 1 }, uFade: { value: 0 }, uGlowA: { value: 1 }, uPlum: { value: 0 },
    uLight: { value: new V4() }, uGlow: { value: new V3(0.7, 0.5, 0.5) }, uPan: { value: new V2() },
  };
  add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(sh.wallVert, sh.wallFrag, W, { blending: THREE.NoBlending })), 0);

  // ---------- nome
  const nameGeo = new THREE.BufferGeometry();
  {
    const p = [], uv = [], w = [], ix = [];
    text.words.forEach(({ rect: r, uv: t }, i) => {
      p.push(r[0], r[1], 0, r[2], r[1], 0, r[2], r[3], 0, r[0], r[3], 0);
      uv.push(t[0], t[1], t[2], t[1], t[2], t[3], t[0], t[3]); w.push(i, i, i, i);
      ix.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    });
    nameGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    nameGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    nameGeo.setAttribute('aWord', new THREE.Float32BufferAttribute(w, 1));
    nameGeo.setIndex(ix);
  }
  const N = { uText: { value: text.tex }, uAlpha: { value: 0 }, uShade: { value: 1 }, uSplit: { value: 0 } };
  const name = add(new THREE.Mesh(nameGeo, material(sh.nameVert, sh.nameFrag, N)), 1);

  ctx.nome = { onde: U.uWord.value, rig: U.uRig.value, palavras: text.words.map((w) => ({ largura: w.width, letras: w.letras })) }; // a abertura pousa as letras aqui

  // ---------- pessoa: malha em (u, v), com o ombro prolongado até u = 1.4
  const personGeo = new THREE.PlaneGeometry(1.4, 1, quality.mobile ? 154 : 238, quality.mobile ? 110 : 170);
  { const a = personGeo.attributes.position; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) + 0.7, 0.5 - a.getY(i)); }
  personGeo.deleteAttribute('normal'); personGeo.deleteAttribute('uv');
  const P = { uDepthTex: { value: depthTex }, uDark: { value: 1 }, uFloor: { value: 0.3 }, uLamp: { value: new V2(0.45, 0.6) } };
  const person = add(new THREE.Mesh(personGeo, material(sh.personVert, sh.personFrag(quality.mobile ? 5 : 10), P, { side: THREE.DoubleSide })), 2);

  // ---------- segunda foto (camisa roxa): baixa depois que a abertura já está na tela
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
  const cutout = (depth, foc, floor) => {
    const u = {
      uImg: { value: new V4() }, uDepth: { value: depth }, uMat: { value: new M4() }, uReveal: { value: 0 }, uFoc: { value: foc },
      uBlur: { value: 0 }, uPerson: { value: blank }, uDepthTex: { value: blank }, uDark: { value: 1 }, uFloor: { value: floor }, uLamp: P.uLamp,
    };
    const g = new THREE.PlaneGeometry(1, 1, quality.mobile ? 96 : 150, quality.mobile ? 128 : 200), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) + 0.5, 0.5 - a.getY(i));
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    return [u, add(new THREE.Mesh(g, material(sh.personVert, sh.personFrag(quality.mobile ? 5 : 10), u, { side: THREE.DoubleSide })), 2)];
  };
  const [R, roxa] = cutout(1.15, new V2(0.44, 0.22), 0.3), [K, fala] = cutout(0.8, new V2(0.55, 0.2), 0.45);
  let falaOk = 0, falaIn = 0;
  let roxaOk = 0, roxaIn = 0, olharOk = 0;
  // Fotos que chegam com o site já rolando: decodifica fora da página, para o envio à placa não travar a rolagem
  const old = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && +(navigator.userAgent.match(/Version\/(\d+)/)?.[1] || 0) < 17;
  const late = async (img, mip) => {
    const t = texture(img, mip, mip);
    if ('createImageBitmap' in window && !old) try {
      t.image = await createImageBitmap(img, { imageOrientation: 'flipY', premultiplyAlpha: mip ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
      t.flipY = false; t.premultiplyAlpha = false;
    } catch { /* fica com a própria imagem */ }
    await pause(); renderer.initTexture(t); await pause(); return t;
  };
  const loadRoxa = async () => {
    await ctx.started;
    const [img, dep, eye] = await Promise.all(['person2.webp', 'depth2.png', 'olhar.webp'].map((n) => loadImage(base + n)));
    O.uOlho.value = await late(eye, true); olharOk = 1;
    R.uDepthTex.value = await late(dep, false); R.uPerson.value = await late(img, true);
    const grid = [543, 724], job = { n, grid, hero: geo.attributes.position.array.slice() };
    job.person = pixels(img, ...grid); await pause(); job.depth = pixels(dep, ...grid); await pause(); job.eyes = pixels(eye, ...EYES); await pause();
    makeCloud(job, (part) => { queue.push(part); ctx.wake?.(); });
    const [img3, dep3] = await Promise.all([loadImage(`${base}person3.webp`), loadImage(`${base}depth3.png`)]); // a foto do pitch
    K.uDepthTex.value = await late(dep3, false); K.uPerson.value = await late(img3, true); falaOk = 1; ctx.wake?.();
  };

  // ---------- o olhar do contato: a imagem nasce das partículas, da íris para fora
  const O = { uOlho: { value: blank }, uGaze: { value: new V3() }, uOlhar: { value: new V4(0, 0, 0.5, 0.4) }, uOlhoM: { value: new M4() }, uTime: { value: 0 } };
  const eyeGeo = new THREE.PlaneGeometry(1, 1, 64, 28);
  { const a = eyeGeo.attributes.position; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) + 0.5, 0.5 - a.getY(i)); }
  eyeGeo.deleteAttribute('normal'); eyeGeo.deleteAttribute('uv');
  const olhos = add(new THREE.Mesh(eyeGeo, material(sh.olhoVert, sh.olhoFrag, O, { side: THREE.DoubleSide })), 2.5);

  // ---------- partículas
  const n = quality.particles, geo = new THREE.BufferGeometry();
  geo.boundingSphere = new THREE.Sphere(new V3(), 100);
  const queue = []; // formas prontas esperando a vez de subir para a placa de vídeo, uma por quadro
  let shapes = 0, shapesIn = 0;
  const setPart = (part) => {
    for (const k in part) { const a = part[k]; geo.setAttribute(k, new THREE.BufferAttribute(a, a.length / n, a instanceof Uint8Array)); }
  };
  // tarefas curtas com respiro entre elas: a página responde ao toque enquanto carrega
  const pause = () => new Promise((ok) => setTimeout(ok));
  const input = { n, text: text.data }; text.data = null;
  input.person = pixels(personImg, ...GRID); await pause();
  input.depth = pixels(depthImg, ...GRID); await pause();
  input.masks = shapeMasks(); await pause();
  const heroCloud = new Promise((ok) => makeCloud(input,
    (part) => { if (part.position) { setPart(part); ok(); } else { queue.push(part); ctx.wake?.(); } },
  ));
  const Q = {
    uNo: { value: Array.from({ length: 11 }, () => new V4()) }, uNoC: { value: Array.from({ length: 11 }, () => new V4()) }, uZoom: { value: new V4(0, 0, 1, 0) }, uOla: { value: 0 }, uHot: { value: -9 }, uEyeS: { value: 0.01 }, uRaio: { value: 0.2 }, uRotulo: { value: 0.1 }, uTomba: { value: new V2() },
    uShape: { value: [new M4(), new M4(), new M4(), new M4(), new M4()] }, uA: { value: 5 }, uB: { value: 0 },
    uP: { value: 0 }, uStag: { value: 0.45 }, uAmp: { value: 1 }, uPx: { value: 1 }, uAlpha: { value: 1 },
    uDustA: { value: 0 }, uFill: { value: 1 }, uRad: { value: 1.6 }, uView: { value: new V2() }, uPtr: { value: new V3() },
    uImg2: R.uImg, uMat2: R.uMat, uReveal2: R.uReveal, uDepth2: R.uDepth, uFoc2: R.uFoc,
    uCab: { value: new V4() }, uCabR: { value: 0.3 }, uFlow: { value: 0 }, uStrand: { value: 0 }, uStreamA: { value: 1 }, uFace: R.uPerson,
    uOffA: { value: new V2() }, uOffB: { value: new V2() }, uCam: { value: new V2() }, uLock: { value: new V2() },
    uHel: { value: new V4() }, uHelP: { value: 0 }, uHelY: { value: 0 }, uPlat: { value: new V4() }, uCord: { value: new V4() }, uCordC: { value: new V2() }, ...O,
  };
  add(new THREE.Points(geo, material(sh.pointVert, sh.pointFrag, Q)), 3);

  // ---------- enquadramento
  const L = { stacked: false, shapeX: 0, shapeY: 0, shapeS: 1, cx: 0, cy: 0, cs: 1, faceY: 0, rx: 0, ry: 0, at: {} };
  function resize() {
    const { w, h } = view, stacked = (L.stacked = view.aspect < 1.2), img = U.uImg.value, [a, b] = U.uWord.value, [wa, wb] = text.words;
    const wide = Math.max(1, view.aspect / 2.0), widest = Math.max(wa.width, wb.width);
    if (stacked) {
      // o rosto inteiro (até o queixo, v = 0.5) fica acima do nome
      const size = Math.min((w * (view.portrait ? 0.86 : 0.62)) / widest, h * 0.155);
      const yb = -h / 2 + h * 0.272, x = -w / 2 + w * 0.051, top = yb + size * 1.5, room = h * 0.922 - (top + h / 2);
      const H = Math.min((w * 0.9) / 0.35 / 1.3333, room / 0.5), WW = H * 1.3333;
      img.set(-0.583 * WW, top + H * 0.5 + (room - H * 0.5) * 0.3, WW, H);
      P.uFloor.value = 0.5 + (top + 0.28 * size) / h;
      a.set(x, yb + size * 0.80, size, 0.8); b.set(x, yb, size, 0.8);
    } else {
      const H = h * 1.12 * wide, WW = H * 1.3333;
      img.set(-FACE.u * WW, h / 2 - h * 0.05, WW, H);
      const m = w * 0.034, half = ((0.725 - 0.418) / 2) * WW, overL = 0.09, over = 0.04; // quanto a cabeça cobre de cada palavra
      const size = Math.min((w / 2 - m - half + (overL + over) / 2) / widest, h * 0.235);
      const y = img.y - 0.505 * H;
      a.set(-half + overL - wa.width * size, y, size, -0.45); b.set(half - over, y, size, -0.45);
    }
    name.renderOrder = stacked ? 3.5 : 1; N.uShade.value = stacked ? 0 : 1;
    L.faceY = img.y - FACE.v * img.w;
    const k = Math.max(w, h * 1.3333) * 1.22; // cobre com folga para a rotação
    W.uWall.value.set(k, k / 1.3333, -2, 1);
    W.uLight.value.set(stacked ? 0.62 : 0.6, stacked ? 0.66 : 0.6, stacked ? 1.9 : 1.35, 0.8);
    if (!stacked) P.uFloor.value = 0.36;
    // trajetória: a peça passa no meio da tela, em cima do texto. Meia largura e meia altura de cada forma, para caber sempre
    const roomW = w * (stacked ? 0.455 : 0.3), roomH = h * (stacked ? 0.185 : 0.235), py = h * (stacked ? 0.13 : 0.035);
    const fit = (hw, hh) => Math.min(roomW / hw, roomH / hh);
    L.fit = [
      [0, py - 0.3 * fit(1.8, 1.0), fit(1.8, 1.0)], [0, py, fit(1.5, 1.42)],
      stacked ? [0, h * 0.2, Math.min((w * 0.43) / 1.6, (h * 0.205) / 1.6)] : [w * 0.215, h * 0.01, Math.min((w * 0.255) / 1.6, (h * 0.4) / 1.6)],
      [0, py, fit(1.7, 1.22)], [0, py, fit(1.75, 1.3)],
    ];
    // camisa roxa: à esquerda no computador, em cima no celular
    const RH = stacked ? Math.min(h * 0.68, (w * 1.3) / 0.75) : h * 1.2 * Math.min(1, view.aspect / 1.5), RW = RH * 0.75;
    R.uImg.value.set((stacked ? 0 : -w * 0.235) - 0.53 * RW, h / 2 - h * (stacked ? 0.075 : 0.045), RW, RH);
    R.uFloor.value = stacked ? 0.6 : 0.34;
    L.rx = R.uImg.value.x + 0.45 * RW; L.ry = R.uImg.value.y - 0.3 * RH;
    // cabo: desce na vertical ao lado do texto, ou atravessa a tela em pé
    if (stacked) Q.uCab.value.set(0, h * 0.2, 0.22, w * 1.7); else Q.uCab.value.set(w * 0.235, 0, 1.28, h * 1.5);
    Q.uCabR.value = stacked ? w * 0.105 : h * 0.105; Q.uStreamA.value = stacked ? 0.42 : 0.9;
    // a parede dos projetos (a galeria usa as mesmas medidas) e o túnel de luz atrás dela
    const pw = stacked ? Math.min(w * 0.94, h * 0.62) : Math.min(w * 0.52, h * 0.76 * 16 / 9), g = (ctx.tela = stacked ? { x: 0, y: h * 0.18, W: pw, H: Math.min(pw * 0.86, h * 0.4), yaw: 0 } : { x: w * 0.212, y: h * 0.015, W: pw, H: (pw * 9) / 16, yaw: -0.21 });
    Q.uHel.value.set(g.x, g.y, g.W, g.H); Q.uHelY.value = g.yaw;
    // pitch: ele de pé atrás da plateia
    const KH = stacked ? Math.min(h * 0.6, (w * 1.12) / 0.75) : h * 1.0 * Math.min(1, view.aspect / 1.5), KW = KH * 0.75;
    K.uImg.value.set((stacked ? w * 0.02 : w * 0.21) - 0.51 * KW, h / 2 - h * (stacked ? 0.085 : 0.075), KW, KH);
    K.uFloor.value = stacked ? 0.62 : 0.4; L.kx = K.uImg.value.x + 0.51 * KW; L.ky = K.uImg.value.y - 0.3 * KH;
    Q.uPlat.value.set(stacked ? -h * 0.27 : -h * 0.44, stacked ? h * 0.017 : h * 0.012, stacked ? w * 0.088 : w * 0.078, stacked ? 0.62 : 0.98);
    // centro de cada forma, para o brilho da parede acompanhar
    const F = L.fit;
    L.at = { 0: F[0], 1: F[0], 2: F[1], 3: F[2], 9: F[3], 12: F[4], 10: [L.rx, L.ry], 7: [Q.uCab.value.x, Q.uCab.value.y], 8: [g.x, g.y], 13: [L.kx, L.ky], 14: [w * 0.1, 0], 11: [0, h * 0.24] };
    // o olhar atravessa a largura toda, no alto
    const ew = stacked ? w * 1.2 : Math.min(w * 0.94, h * 0.5 / 0.4246);
    L.ew = ew; L.ey = h * (stacked ? 0.265 : 0.245); Q.uEyeS.value = Math.sqrt((ew * ew * 0.4246) / n) * 1.15;
    // o mapa da história: as cenas nos lugares em que o site passou por elas. [cena, forma, coluna, linha]
    const cw = w * (stacked ? 0.158 : 0.15), ch = h * (stacked ? 0.182 : 0.213), rr = Math.min(cw * 0.46, ch * 0.31), cy0 = h * (stacked ? 0 : -0.012), [, , tro] = L.fit;
    const S = (i) => rr / (1.32 * L.fit[i][2]);
    const NO = [
      [0, 0, 0, rr / (0.56 * img.w)], [1, 0, -2, S(0) * 0.8], [9, 1, -2, S(3) * 0.8], [2, 2, -2, S(1)], [12, 3, -2, S(4) * 0.82], [10, 4, -2, rr / (0.46 * RH)],
      [7, 4, -1, rr * (stacked ? 0.95 : 1) / (Q.uCab.value.w * 0.5)], [8, 4, 0, (rr * 1.7) / g.W], [13, 4, 1, Math.min(cw * 0.86, rr * 2.3) / (6.2 * Q.uPlat.value.z)], [3, 5, 1, rr / (1.5 * tro[2])], [11, 5, -1, (cw * 1.02) / ew],
    ];
    NO.forEach(([kind, cx, cy, sc], i) => {
      Q.uNo.value[i].set((cx - 2.5) * cw, (cy + 0.5) * ch + cy0, kind, sc);
      Q.uNoC.value[i].w = [1.5, 1, 1, 1, 1, 1.5, 1.1, 1.3, 1.5, 1, 1.9][i] * (stacked ? 1.2 : 1);
    });
    ctx.mapa = { pontos: Q.uNo.value.map((v) => [v.x / w + 0.5, 0.5 - v.y / h]), cw: cw / w, ch: ch / h, r: rr / h };
    Q.uRaio.value = rr; Q.uRotulo.value = (26 / (renderer.domElement.clientHeight || innerHeight)) * h;
    Q.uView.value.set(w, h);
    renderer.getDrawingBufferSize(U.uRes.value);
    U.uDpr.value = renderer.getPixelRatio(); Q.uPx.value = U.uRes.value.y / h;
  }

  // ---------- quadro
  let warm = 2; // desenha tudo (invisível) no começo: a primeira pintura real não espera a placa preparar os shaders
  const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new V3(), sc = new V3(), one = new V3(1, 1, 1), t1 = new M4(), t2 = new M4();
  const orbit = (m, rx, ry) => { // gira o conjunto em torno do rosto
    const z = FACE.z * U.uDepth.value;
    m.compose(v.set(0, L.faceY, z), q.setFromEuler(e.set(rx, ry, 0)), one).multiply(t1.makeTranslation(0, -L.faceY, -z));
  };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  // Olhar: segue o ponteiro ou o dedo; sozinho, passeia de leve. Quem escreve no formulário é observado de cima.
  let gx0 = 0, gy0 = 0, nextBlink = 2.2, blink = 1;
  function look(s, t, still) {
    const g = O.uGaze.value, writing = document.activeElement?.closest?.('form'), k = 1 - Math.exp(-s.dt * 9);
    const idle = quality.mobile ? 1 - s.touch : 0.25;
    let x = s.pointer.x + Math.round(Math.sin(t * 0.55) * 1.4) * 0.45 * idle, y = s.pointer.y * 0.9;
    if (writing) { x = Math.sin(t * 1.3) * 0.35; y = -1.15; }
    gx0 += (Math.max(-1, Math.min(1, x * 1.25)) * still - gx0) * k; gy0 += (Math.max(-1.2, Math.min(1, y)) * still - gy0) * k;
    if (ctx.wink) { ctx.wink = 0; blink = 0; }
    nextBlink -= s.dt; if (nextBlink < 0 && still) { blink = 0; nextBlink = 2.4 + Math.abs(Math.sin(t * 7.3)) * 3.2; }
    if (blink < 1) blink = Math.min(1, blink + s.dt / 0.3);
    g.set(gx0, gy0, blink < 1 ? Math.sin(Math.PI * Math.pow(blink, 0.7)) : 0);
  }

  // Onde cada cena está em relação à câmera. De lado, o mundo é um tambor: o que sai gira e recua; na vertical, corre reto.
  const lim = (x) => Math.max(-1.25, Math.min(1.25, x));
  const off = (o, s, home) => {
    if ((home === 'trofeu' && s.u > STOPS.trofeu) || home === 'mapa' || home === 'contato' || s.morph > 9) return Object.assign(o, { x: 0, y: 0, z: 0, ry: 0 }); // daqui em diante quem anda é o mapa
    if (home === 'manifesto' && s.u < STOPS.manifesto) return Object.assign(o, { x: 0, y: 0, z: 0, ry: 0 }); // o retrato só parte depois da frase
    const { dx, dy } = s.at(home), m = ctx.reduced ? 0 : 1, th = lim(dx) * 0.95 * m, R = view.w * (L.stacked ? 1.15 : 0.95);
    o.x = Math.sin(th) * R; o.z = (Math.cos(th) - 1) * R; o.ry = th; o.y = lim(dy) * view.h * m;
    return o;
  };
  let visita = null; // visita: alguém escolheu um ponto do mapa e a câmera mergulha nele
  // O mapa: o centro atual de cada forma e o ponto para onde a câmera olha enquanto se afasta ou mergulha
  function mapear(s, rx, ry, t, still) {
    const C = Q.uNoC.value, no = Q.uNo.value, F = L.fit, cab = Q.uCab.value, hel = Q.uHel.value, plat = Q.uPlat.value, dy = -0.02 * view.h * U.uBlur.value;
    const put = (i, x, y, z = 0) => { C[i].x = x; C[i].y = y; C[i].z = z; };
    put(0, 0, L.faceY + dy - 0.1 * U.uImg.value.w); put(1, F[0][0], F[0][1] + 0.1 * F[0][2]); put(2, F[3][0], F[3][1]); put(3, F[1][0], F[1][1]); put(4, F[4][0], F[4][1]);
    put(5, L.rx, L.ry - 0.12 * view.h, 0.3); put(6, cab.x, cab.y); put(7, hel.x, hel.y, -1.6); put(8, 0, plat.x + 1.5 * plat.y + 0.42 * plat.w, 2.4); put(9, F[2][0], F[2][1]);
    // olhar
    const chega = still ? 1 + (1 - smooth(STOPS.contato - 0.5, STOPS.contato, s.u)) * 0.05 : 1;
    e.set(rx * 1.5 - s.pointer.y * 0.05 * still, ry * 1.7, 0); O.uOlhoM.value.compose(v.set(0, L.ey, 0), q.setFromEuler(e), sc.setScalar(L.ew * chega));
    put(10, 0, L.ey);
    O.uOlhar.value.set(olharOk ? s.olhar * roxaIn : 0, Math.max(0, Math.log2(1300 / ((L.ew / view.w) * U.uRes.value.x))), 0.5 + s.pointer.x * 0.3 * still, 0.42 - s.pointer.y * 0.25 * still);
    // aproximação: o ponto em foco vai do lugar dele no mapa até o lugar em que a cena cheia fica
    const ir = s.mergulho > 0, i = visita ? visita.i : ir ? 10 : 9, N = no[i], S = 1 / N.w, z = Math.pow(S, visita ? visita.e : ir ? s.mergulho : 1 - s.recuo), k = (z - 1) / (S - 1), alvo = C[i];
    Q.uZoom.value.set(N.x + (alvo.x - N.x) * k, N.y + (alvo.y - N.y) * k, z, i);
    Q.uHot.value = ctx.pontoQuente ?? -9;
    const plano = s.recuo * (1 - s.mergulho) * (visita ? 1 - visita.e : 1) * still; Q.uTomba.value.set(s.pointer.x * 0.28 + Math.sin(t * 0.3) * 0.06, s.pointer.y * 0.2 - 0.1).multiplyScalar(plano);
    look(s, t, still);
  }
  const oS = {}, oA = {}, oB = {}, oP = {};
  const FORMS = ['chave', 'estagio', 'trofeu', 'terminal', 'tecnico'];

  function update(s) {
    if (ctx.visitar) { visita = { ...ctx.visitar, t: 0, e: 0 }; ctx.visitar = null; }
    if (visita) {
      visita.t = Math.min(1, visita.t + s.dt / 1.15); visita.e = smooth(0, 1, visita.t); s.mapa *= 1 - smooth(0, 0.13, visita.t);
      if (visita.i === 1) s.giro = 1 - visita.e; if (visita.i === 7) s.galleryPos *= 1 - visita.e; if (visita.i === 6) s.frente *= 1 - visita.e;
      if (visita.i === 5) s.roxa = smooth(0.72, 1, visita.t); if (visita.i === 8) s.palestra = smooth(0.72, 1, visita.t);
    }
    const agora = visita ? visita.u : s.u;
    const still = ctx.reduced ? 0 : 1, t = s.t * still, touch = quality.mobile ? 1 : 0.35;
    const swayY = Math.sin(t * 0.42) * 0.075 * touch, swayX = Math.sin(t * 0.31 + 1.1) * 0.03 * touch;
    const ry = s.pointer.x * 0.105 * still + swayY, rx = -s.pointer.y * 0.055 * still + swayX;
    const inn = s.intro, hero = s.morph <= 0;

    // foto: nasce no fim da abertura; ao sair, volta ao foco enquanto se dissolve
    const born = smooth(0.8, 1, inn), rec = s.recede * smooth(0.1, 1, s.photo);
    const reveal = (U.uReveal.value = born * s.photo);
    U.uGrainT.value = still * Math.floor((s.t * 18) % 97) * 17.3;
    U.uBlur.value = rec;
    P.uDark.value = (1 - 0.62 * rec) * (1 - 0.5 * s.open);
    const roxaV = (R.uReveal.value = roxaOk ? s.roxa : 0);
    P.uLamp.value.set(0.46 + s.pointer.x * 0.22, 0.62 + s.pointer.y * 0.18);

    orbit(U.uRig.value, rx, ry);
    const k = 1 - 0.14 * rec, dy = -0.02 * view.h * rec;
    off(oP, s, 'manifesto'); const py = dy + oP.y;
    U.uPS.value.set(0, dy, k);
    U.uMat.value.copy(U.uRig.value).multiply(t2.makeScale(k, k, k).setPosition(0, py, 0));
    person.visible = reveal > 0.002 || warm > 0;

    if ((s.morph > 3.9 && s.morph < 6.1) || s.morph > 9) { // gira em torno do próprio rosto e avança um pouco enquanto a pessoa rola
      const z = 0.4 * R.uDepth.value, su = s.morph > 9 ? 0 : s.u - STOPS.sobre, k2 = 1 + su * 0.035;
      off(oS, s, 'sobre'); v.set(L.rx + oS.x, L.ry + oS.y, z + oS.z); sc.setScalar(k2); e.set(rx, ry * 1.1 + oS.ry + su * -0.07 * still, 0);
      R.uMat.value.compose(v, q.setFromEuler(e), sc).multiply(t1.makeTranslation(-L.rx, -L.ry, -z));
    }
    roxa.visible = roxaV > 0.002 || warm > 0;
    if (falaOk && falaIn < 1) falaIn = Math.min(1, falaIn + s.dt * 2.5);
    const falaV = (K.uReveal.value = falaIn * s.palestra);
    if (falaV > 0) {
      const z = 0.4 * K.uDepth.value; if (visita) Object.assign(oS, { x: 0, y: 0, z: 0, ry: 0 }); else off(oS, s, 'pitch');
      v.set(L.kx + oS.x, L.ky + oS.y, z + oS.z); sc.setScalar(1 + (agora - STOPS.pitch) * 0.05); e.set(rx, ry * 1.2 + oS.ry, 0);
      K.uMat.value.compose(v, q.setFromEuler(e), sc).multiply(t1.makeTranslation(-L.kx, -L.ky, -z));
    }
    fala.visible = falaV > 0.002 || warm > 0;

    // nome
    let ink = smooth(0.3, 0.46, inn) * s.heroText;
    if (ctx.letras) ink = 0; // as letras sólidas da abertura ainda estão no palco
    N.uAlpha.value = ink; name.visible = ink > 0.004 || warm > 0;
    if (warm) warm--;
    N.uSplit.value = L.stacked ? 0 : (1 - s.heroText) * view.w * 0.1;

    // parede e brilho das cenas
    W.uFade.value = 0.35 + 0.65 * smooth(0.1, 0.75, inn);
    W.uHero.value = s.photo * (1 - 0.45 * rec);
    const inShape = smooth(0.4, 1, s.morph), last = SEQ.length - 1;
    const seg = Math.min(last - 1, Math.floor(s.morph)), f = s.morph - seg, ea = smooth(0, 1, f), ka = SEQ[seg], kb = SEQ[seg + 1];
    const ga = L.at[ka], gb = L.at[kb], gx = ga[0] + (gb[0] - ga[0]) * ea, gy = ga[1] + (gb[1] - ga[1]) * ea;
    W.uPlum.value = smooth(4.2, 5, s.morph) * (1 - smooth(5.4, 6.6, s.morph));
    W.uPan.value.set(s.cam.x * 0.11, s.cam.y * 0.11).multiplyScalar(still);
    W.uGlow.value.set(0.5 + gx / view.w, 0.5 + gy / view.h, L.stacked ? 0.27 : 0.5);
    W.uGlowA.value = inShape * (0.85 + 0.15 * Math.sin(t * 0.5));

    // partículas
    const flowing = ka === 7 || ka === 8 || kb === 7 || ka === 13;
    if (hero && s.photo >= 1) {
      if (inn < 0.32) { const g = clamp01(inn / 0.3); Q.uA.value = 6; Q.uB.value = 5; Q.uP.value = smooth(0, 1, g) * 0.35 + g * 0.65; Q.uAmp.value = 0.55; }
      else { Q.uA.value = ctx.daLuz ? 6 : 5; Q.uB.value = 0; Q.uP.value = clamp01((inn - 0.35) / 0.47); Q.uAmp.value = 1; }
    } else {
      Q.uA.value = f >= 1 ? kb : ka; Q.uB.value = kb; Q.uP.value = f >= 1 ? 0 : f; Q.uAmp.value = L.stacked ? 0.65 : 0.95;
    }
    Q.uAmp.value *= still ? 1 : 0.25;
    if (queue.length && !ctx.segura) { const part = queue.shift(); setPart(part); ctx.novo = true; if (part.aS5) roxaOk = 1; else if (!part.aS6 && !part.position) shapes++; }
    if (roxaOk && roxaIn < 1) roxaIn = Math.min(1, roxaIn + s.dt * 2.5);
    if (shapes === 5 && shapesIn < 1) shapesIn = s.morph > 0 ? Math.min(1, shapesIn + s.dt * 2.5) : 1;
    Q.uAlpha.value = (s.photo < 1 ? inn : 1) * (s.morph > 0 ? shapesIn : 1) * (s.morph > 0 && (ka === 10 || (kb === 10 && f > 0)) ? roxaIn : 1); // rolou antes de as formas chegarem: entram em fusão
    Q.uDustA.value = smooth(0.7, 1, inn) * (1 - 0.6 * s.gallery) * 0.55 * still;
    O.uTime.value = t; Q.uCam.value.set(s.cam.x, s.cam.y).multiplyScalar(still);
    Q.uPtr.value.set(s.pointer.x * view.w / 2, s.pointer.y * view.h / 2, hero || flowing || s.morph > 9 ? 0 : still * (quality.mobile ? s.touch : s.mouse));
    // qualquer prefixo da nuvem é a imagem inteira, só mais rala; os pontos crescem um pouco para compensar
    geo.setDrawRange(0, reveal < 0.999 && roxaV < 0.999 ? Math.max(DUST, (n * quality.fill) | 0) : DUST);
    Q.uFill.value = Math.min(1.3, 1 / Math.sqrt(quality.fill));

    if (s.morph > 0) {
      const free = (c) => c === 7 || c === 8 || c === 13, A = off(oA, s, HOME[seg]), B = off(oB, s, HOME[seg + 1]);
      const ca = f >= 1 ? kb : ka, offA = f >= 1 ? B : A;
      Q.uOffA.value.set(free(ca) ? offA.x : 0, free(ca) ? offA.y : 0); Q.uOffB.value.set(free(kb) ? B.x : 0, free(kb) ? B.y : 0);
      // cordão entre uma cena e outra: forte na trajetória, discreto no resto
      const [cx, cy] = s.dir, side = cx !== 0, mapa = seg >= last - 2;
      Q.uCord.value.set(cx, side ? 0 : cy, mapa ? 0 : still * (side ? (seg > 7 ? 0.5 : 1) : seg === 0 ? 0.55 : 0.4), view.h * (L.stacked ? 0.03 : 0.045));
      Q.uCordC.value.set(side ? 0 : gx, side ? gy : 0);
      Q.uLock.value.set(s.trava, s.giro); Q.uHelP.value = s.galleryPos;
      // As formas giram com a rolagem: quem comanda a animação é o dedo, o tempo só dá um respiro
      Q.uRad.value = 1.6 * (L.fit[{ 1: 0, 2: 1, 3: 2, 9: 3, 12: 4 }[f > 0.5 ? kb : ka] ?? 0][2]);
      Q.uFlow.value = (s.u - STOPS.frentes) * 1.9 + t * 0.12; Q.uStrand.value = s.frente;
      for (let i = 0; i < 5; i++) {
        const rel = s.morph > 9 ? 0 : Math.max(-1.2, Math.min(1.2, s.u - TURN[i])) * still, [fx, fy, fs] = L.fit[i], o = off(oS, s, FORMS[i]);
        const spin = i === 1 ? t * 0.1 + rel * 0.9 + s.pointer.x * 0.35 : rel * [0.42, 0, 0.5, 0.55, 0.6][i] + Math.sin(t * 0.45 + i) * 0.13 * still + s.pointer.x * 0.2;
        e.set(-s.pointer.y * 0.16 + [0.2, 0.18, 0.05, 0.1, 0][i], spin + o.ry + (i === 0 ? -0.34 : 0), i === 1 ? 0 : Math.sin(t * 0.37) * 0.03);
        Q.uShape.value[i].compose(v.set(fx + o.x, fy + o.y + Math.sin(t * 0.6) * 0.04, o.z), q.setFromEuler(e), sc.setScalar(fs));
      }
      if (mapa) Q.uAmp.value *= 0.35;
      Q.uOla.value += (s.festa * still - Q.uOla.value) * (1 - Math.exp(-s.dt * 8));
      if (mapa) mapear(s, rx, ry, t, still);
      if (visita) { // as partículas voltam todas para a cena escolhida enquanto a câmera chega
        Q.uA.value = 14; Q.uB.value = Q.uNo.value[visita.i].z; Q.uP.value = smooth(0.12, 1, visita.t); Q.uAmp.value = 0.3 * still;
        if (visita.t >= 1) { ctx.pousar(visita.u); visita = null; }
      }
    }
    olhos.visible = O.uOlhar.value.x > 0.002 || warm > 0;
  }

  resize(); ctx.nomeOk?.();
  ctx.started.then(() => heroCloud).then(loadRoxa).catch((err) => console.warn('segunda foto não carregou', err));
  const compiled = renderer.compileAsync(scene, camera);
  for (const t of [bgTex, personTex, depthTex, text.tex]) { await pause(); renderer.initTexture(t); }
  await Promise.all([heroCloud, compiled]);
  return { resize, update };
}
