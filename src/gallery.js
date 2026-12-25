import { projects } from './content.js';
import { projectStop, smooth } from './timeline.js';
import { vertexShader, fragmentShader, luzVert, luzFrag, telaVert, telaFrag } from './gallery/shader.js';

const FALLBACK = ['football', 'finance-system', 'image-processing', 'horas-academy', 'crazy-cine'];
const INTERACTIVE = 'a,button,input,textarea,select,label,summary,dialog,[role="dialog"],[data-ui]';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

export async function createGallery(ctx) {
  const { THREE, renderer, scene, camera, view, quality, reduced } = ctx, V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4;
  const names = (projects?.length ? projects.map((p) => p.img) : FALLBACK).map((n) => n.replace(/\.webp$/, ''));
  const blank = new THREE.DataTexture(new Uint8Array([92, 15, 24, 255]), 1, 1); blank.needsUpdate = true;
  const panels = names.map((name, i) => ({ name, map: blank, tom: 0, ready: 0, loaded: false }));

  // ---------- quatro folhas (duas da tela que sai, duas da que chega) e o reflexo de cada uma no chão
  const caixa = new THREE.BoxGeometry(1, 1, 1), palco = new THREE.Scene(), folhas = [];
  const comum = { uTam: { value: new V3(1, 1, 0.1) }, uCrop: { value: new V2(1, 1) }, uChao: { value: -2 }, uTempo: { value: 0 } };
  const telas = [0, 1].map(() => ({ uMapa: { value: blank }, uCor: { value: new V4(0, 0, 1, 0) }, uAnc: { value: 0 }, uTranca: { value: 0 }, uAbre: { value: 0 }, uLuz: { value: 0 } }));
  telas.forEach((tela, i) => [-1, 1].forEach((lado) => {
    const M = new THREE.Matrix4(), par = [1, 0].map((espelho) => {
      const m = new THREE.Mesh(caixa, new THREE.ShaderMaterial({ vertexShader, fragmentShader, side: THREE.DoubleSide, uniforms: { ...comum, ...tela, uM: { value: M }, uLado: { value: lado }, uEspelho: { value: espelho } },
        transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
      m.frustumCulled = false; m.renderOrder = (espelho ? 0 : 4) + (1 - i); palco.add(m); return m;
    });
    folhas.push({ M, lado, i, par });
  }));
  const brilhoU = { uOnde: { value: new V4(0, 0, -1, 1) }, uForca: { value: 0 } };
  const luz = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: luzVert, fragmentShader: luzFrag, uniforms: brilhoU, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  luz.frustumCulled = false; luz.renderOrder = 3; palco.add(luz);
  // Desenhada à parte com bordas suavizadas e depois colada sobre as partículas
  const alvo = new THREE.WebGLRenderTarget(4, 4, { samples: quality.modest ? 2 : 4, depthBuffer: true, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
  const T = { uMapa: { value: alvo.texture }, uCentro: { value: new V2(0.5, 0.5) }, uAber: { value: 0 }, uAlfa: { value: 1 }, uRaio: { value: 0 } };
  const root = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: T, defines: { TAPS: quality.mobile ? 6 : 12 }, vertexShader: telaVert, fragmentShader: telaFrag, transparent: true, depthTest: false, depthWrite: false,
    premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  root.frustumCulled = false; root.renderOrder = 14; root.visible = false; scene.add(root);

  // No Safari antigo o ImageBitmap ignora o flipY: lá vai a própria imagem.
  const old = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && +(navigator.userAgent.match(/Version\/(\d+)/)?.[1] || 0) < 17;
  const bitmaps = 'createImageBitmap' in window && !old;
  const baixar = (p) => { p.img = new Image(); p.img.fetchPriority = 'low'; p.img.decoding = 'async'; p.img.src = `${import.meta.env.BASE_URL}img/${p.name}.webp`; }; // só depois da abertura: antes, disputaria a rede com ela
  // Texturas entram sem segurar a abertura do site: decodifica fora do quadro e envia uma por vez à GPU
  (async () => {
    await ctx.started; panels.forEach(baixar);
    for (const p of panels) {
      try {
        const img = p.img; await img.decode();
        const bmp = bitmaps && await createImageBitmap(img, { imageOrientation: 'flipY', colorSpaceConversion: 'none' });
        const t = new THREE.Texture(bmp || img); if (bmp) t.flipY = false;
        t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
        t.anisotropy = Math.min(quality.mobile ? 2 : 8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
        renderer.initTexture(t);
        p.map = t; p.loaded = true; ctx.wake?.();
        await new Promise((ok) => setTimeout(ok, 60)); // respiro entre um envio e outro
      } catch (e) { console.warn('galeria: imagem não carregou', p.name, e); }
    }
  })();

  let H = ctx.tela, openW = 1, openX = 0, openY = 0;
  function resize() {
    H = ctx.tela; // o retrato calcula a parede primeiro
    if (view.aspect < 1.2) { openW = Math.min(view.w * 0.92, view.h * 0.4 * 16 / 9); openX = 0; openY = view.h * 0.25; }
    else { openW = Math.min(view.w * 0.56, view.h * 0.86 * 16 / 9); openX = -view.w * 0.19; openY = 0; }
    const f = quality.modest ? 0.8 : 1; alvo.setSize(Math.round(renderer.domElement.width * f), Math.round(renderer.domElement.height * f));
  }

  let hover = -1, state = null;
  const quadro = new THREE.Matrix4(), cantos = new Float32Array(8), v = new V3(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new V3(1, 1, 1);
  function hit(clientX, clientY) {
    if (!root.visible || !state || state.gallery < 0.85 || state.open > 0.05) return -1;
    const h = renderer.domElement.clientHeight || innerHeight, x = clientX / (renderer.domElement.clientWidth || innerWidth) * 2 - 1, y = 1 - clientY / h * 2, r = cantos;
    let side = 0;
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4, c = (r[m * 2] - r[k * 2]) * (y - r[k * 2 + 1]) - (r[m * 2 + 1] - r[k * 2 + 1]) * (x - r[k * 2]);
      if (side === 0) side = Math.sign(c); else if (Math.sign(c) !== side) return -1;
    }
    return show.para >= 0 ? -1 : Math.round(state.galleryPos);
  }
  const blocked = (e) => e.target instanceof Element && !!e.target.closest(INTERACTIVE);

  let downX = 0, downY = 0, downAt = 0, downId = -1;
  addEventListener('pointerdown', (e) => {
    // dedo que só freia a rolagem por inércia não abre projeto
    const braking = e.pointerType === 'touch' && state && Math.abs(state.vel) > 0.35;
    downId = e.isPrimary && !e.button && !braking && !blocked(e) ? e.pointerId : -1;
    downX = e.clientX; downY = e.clientY; downAt = e.timeStamp;
  }, { passive: true });
  addEventListener('pointercancel', () => { downId = -1; }, { passive: true }); // virou rolagem
  addEventListener('pointerup', (e) => {
    const ok = e.pointerId === downId && !blocked(e) && Math.hypot(e.clientX - downX, e.clientY - downY) < 10 && e.timeStamp - downAt < 600;
    downId = -1; if (!ok) return;
    const i = hit(e.clientX, e.clientY); if (i < 0) return;
    // Espera o "click" sintético passar, para ele não cair no painel que acabou de abrir
    setTimeout(() => { Math.abs(i - state.galleryPos) < 0.3 ? ctx.openProject(i) : ctx.scrollToUnit(projectStop(i)); }, 40);
  }, { passive: true });

  let mx = -1, my = -1, over = false;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; over = !blocked(e); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { over = false; }, { passive: true });
  function setHover(i) {
    if (i === hover) return;
    hover = i; document.documentElement.style.cursor = i < 0 ? '' : 'pointer';
  }

  // A rolagem só gira a fechadura. Passou da metade, a passagem acontece sozinha, sempre no mesmo tempo; voltando, as folhas se fecham.
  const DUR = 1.15, FUNDO = 13, show = { cur: 0, a: 0, b: 0, f: 0, para: -1, indo: 1 };
  function escolher(s, o, visto) {
    const n = o > 0.02 && s.openIndex >= 0 ? s.openIndex : clamp(Math.round(s.galleryPos), 0, panels.length - 1);
    if (show.para >= 0) {
      show.f += (s.dt / DUR) * show.indo * (n !== show.para ? 1.6 : 1); // já pediram outra: termina mais depressa
      if (show.f >= 1 || show.f <= 0) { show.cur = show.para; show.para = -1; show.f = 0; tranco = 1; }
    }
    if (show.para < 0 && n !== show.cur) {
      if (reduced || !visto) show.cur = n;
      else if (n > show.cur) Object.assign(show, { a: show.cur, b: n, para: n, f: 0.001, indo: 1 });
      else Object.assign(show, { a: n, b: show.cur, para: n, f: 0.999, indo: -1 });
    }
    if (show.para < 0) show.a = show.b = show.cur;
    if (ctx.passagem !== undefined) Object.assign(show, { a: 0, b: 1, para: 1, f: ctx.passagem, indo: 0 }); // instante parado, só nos testes
  }

  let warm = 2, brilho = 1, ultimo = -1, tranca = 0, tranco = 0, visto = false;
  const cor = new THREE.Color(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4();
  const io = (a, b, x, p) => { const k = clamp((x - a) / (b - a), 0, 1); return k < 0.5 ? 0.5 * Math.pow(2 * k, p) : 1 - 0.5 * Math.pow(2 - 2 * k, p); };
  function update(s) {
    state = s;
    // Dois quadros invisíveis no início: a placa de vídeo prepara o shader antes de a galeria entrar em cena
    const on = s.gallery > 0.001 || warm > 0;
    if (root.visible !== on) root.visible = on;
    if (!on) { visto = false; if (hover >= 0) setHover(-1); return; }
    const o = s.open * s.open * (3 - 2 * s.open), t = reduced ? 0 : s.t, sai = s.scenes.projetos.saindo && s.gallery < 1, g = reduced ? 1 : s.gallery;
    for (const p of panels) if (p.loaded && p.ready < 1) p.ready = Math.min(1, p.ready + s.dt * 3);
    escolher(s, o, visto); visto = s.gallery > 0.5;
    const W = mix(H.W, openW, o), alto = mix(H.H, openW * 9 / 16, o), prop = W / alto, tex = 16 / 9, meio = show.para >= 0;
    comum.uTam.value.set(W / 2, alto, W * 0.022); comum.uCrop.value.set(Math.min(1, prop / tex), Math.min(1, tex / prop)); comum.uTempo.value = t;
    // quanto a fechadura já girou
    const puxa = meio ? 1 : reduced ? 0 : clamp(Math.abs(s.galleryPos - show.cur) * 2.2, 0, 1) * (1 - o);
    tranca += (puxa - tranca) * (1 - Math.exp(-s.dt * (puxa > tranca ? 14 : 7))); tranco = Math.max(0, tranco - s.dt * 2.6);
    const away = reduced ? 0 : clamp(s.scenes.projetos.dy, -1.2, 1.2) * view.h * 0.12, px3 = s.pointer.x * (reduced ? 0 : 1), py3 = s.pointer.y * (reduced ? 0 : 1);
    const f = meio ? show.f : 0, anda = io(0.10, 1, f, 3.2), pancada = tranco * tranco * Math.sin(tranco * 34) * 0.05;
    const cx = mix(H.x, openX, o), cy = mix(H.y, openY, o) + away; comum.uChao.value = cy - alto / 2 - W * 0.012;
    // chegada: a primeira tela vem apagada do fundo do corredor. Saída: a última se abre e a câmera segue para o palco
    const vem = 1 - g, pose = [
      { on: true, z: sai ? 13 * io(0.12, 1, vem, 2.2) : meio ? FUNDO * anda : -FUNDO * 1.3 * vem * vem, abre: sai ? io(0, 0.62, vem, 2) : io(0.04, 0.60, f, 2.6), p: panels[show.a], aceso: sai || meio ? 1 : smooth(0.62, 0.98, g), clarao: 0 },
      { on: meio, z: -FUNDO * (1 - anda), abre: 0, p: panels[show.b], aceso: mix(0.2, 1, smooth(0.24, 0.48, f)), clarao: 1.1 * smooth(0.26, 0.42, f) * (1 - smooth(0.58, 0.92, f)) },
    ];
    const parado = !meio && s.gallery > 0.98; if (parado && ultimo !== show.cur) { ultimo = show.cur; brilho = 0; } if (!parado) ultimo = -1;
    brilho = Math.min(1, brilho + s.dt / 1.1);
    pose.forEach((k, i) => {
      const u = telas[i], perto = smooth(0, 9, k.z), longe = smooth(0, -FUNDO, k.z);
      u.uMapa.value = k.p.map; u.uCor.value.set(k.p.tom, k.p.ready, k.aceso, k.clarao); u.uAnc.value = k.p.name === "football" ? 1 : 0; u.uAbre.value = k.abre; u.uLuz.value = reduced ? 0 : i || !parado ? 0 : brilho;
      u.uTranca.value = i ? 0 : sai ? Math.max(tranca, smooth(0, 0.2, vem)) : tranca;
      e.set(-py3 * 0.045 * (1 - perto) + pancada, mix(H.yaw, 0, o) * (1 - perto) * (1 - longe * 0.5) + px3 * 0.06 * (1 - perto) + Math.sin(t * 0.37) * 0.014 * (1 - o) * (1 - perto), 0);
      M.compose(v.set(mix(cx, 0, perto * 0.55 + longe * 0.35), mix(cy, 0, perto * 0.8), k.z + pancada), q.setFromEuler(e), um); if (i === +meio) quadro.copy(M);
      for (const h of folhas) if (h.i === i) {
        h.par.forEach((m) => { m.visible = k.on; });
        h.M.copy(M).multiply(M2.makeTranslation(h.lado * W / 2 * (1 + 0.10 * k.abre), 0, 0)).multiply(M3.makeRotationY(-h.lado * k.abre * 1.36)).multiply(M2.makeTranslation(-h.lado * W / 4, 0, 0));
      }
    });
    const vao = sai ? Math.sin(Math.PI * clamp(vem * 1.1, 0, 1)) : meio ? Math.sin(Math.PI * clamp(f * 1.15, 0, 1)) : 0;
    brilhoU.uOnde.value.set(mix(cx, 0, 0.3), cy * 0.8, -3.2, alto * 2.4); brilhoU.uForca.value = vao * 0.9 + tranca * 0.12 * !meio; luz.visible = brilhoU.uForca.value > 0.004;
    T.uAlfa.value = reduced ? smooth(0, 1, s.gallery) : sai ? 1 : smooth(0, 0.25, g); T.uAber.value = quality.mobile ? 0 : vao * 0.007; T.uRaio.value = reduced ? 0 : vao;
    camera.updateMatrixWorld();
    v.set(cx, cy, 0).project(camera); T.uCentro.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    for (let k = 0; k < 4; k++) { v.set((k === 1 || k === 2 ? 0.5 : -0.5) * W, (k > 1 ? 0.5 : -0.5) * alto, 0).applyMatrix4(quadro).project(camera); cantos[k * 2] = v.x; cantos[k * 2 + 1] = v.y; }
    const antes = renderer.getRenderTarget(), alfa = renderer.getClearAlpha(); renderer.getClearColor(cor);
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(alvo); renderer.render(palco, camera); renderer.setRenderTarget(antes); renderer.setClearColor(cor, alfa);
    if (warm) { warm--; T.uAlfa.value = 0; }
    setHover(over ? hit(mx, my) : -1);
  }
  resize();
  await Promise.all([renderer.compileAsync(palco, camera), renderer.compileAsync(root, camera, scene)]).catch(() => {});
  return { resize, update };
}
