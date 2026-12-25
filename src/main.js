import {rastro} from './rastro.js'
import { WebGLRenderer, Scene, PerspectiveCamera } from 'three';
import '@fontsource-variable/familjen-grotesk';
import './style.css';
import * as THREE from './three.js';
import { TOTAL, SCROLL, RESTS, projectStop, stateAt } from './timeline.js';
import { createPortrait } from './portrait.js';
import { createGallery } from './gallery.js';
import { createGovernor } from './quality.js';
import { createUI, aquecer } from './ui.js';
import { createAbertura, FURO, SURGE, TEXTOS } from './nome/abertura.js';

const q = new URLSearchParams(location.search), raiz = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if(!reduced)rastro()
const canvas = document.getElementById('palco');
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
// A checagem de erros obriga a placa a terminar cada shader na hora e trava a abertura: só em desenvolvimento
renderer.debug.checkShaderErrors = import.meta.env.DEV;
renderer.setClearColor(0x120306, 1);
const scene = new Scene();
const camera = new PerspectiveCamera(30, 1, 0.1, 60);
camera.position.z = 10;

const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const modest = mobile && (navigator.deviceMemory || 8) <= 3; // Android de entrada (o iOS não informa)
const maxDpr = () => Math.min(devicePixelRatio, mobile ? 2 : 1.75);
let started;
const ctx = {
  THREE, renderer, scene, camera, reduced,
  // dpr, fill e level mudam em execução (quality.js); fill = fração das partículas desenhadas
  quality: { mobile, maxDpr: maxDpr(), dpr: 1, particles: modest ? 46000 : mobile ? 70000 : 190000, fill: 1, fillTarget: 1, level: 0, start: modest ? 1 : 0 },
  view: { w: 1, h: 1, aspect: 1, portrait: false }, // tamanho visível em z=0, em unidades de mundo
  started: new Promise((ok) => { started = ok; }), // primeiro quadro já na tela
  wake: () => { still = 0; }, // algo novo para desenhar (com movimento reduzido a cena parada não é redesenhada)
  scrollToUnit, openProject, closeProject,
  pousar: (to) => { // fim do mergulho no mapa: a cena de destino já está desenhada no lugar
    scrollTo({ top: to * unit, behavior: 'instant' }); first = true; armed = false;
    raiz.classList.add('pousou'); setTimeout(() => raiz.classList.remove('pousou'), 700);
  },
};
const quality = ctx.quality;
const governor = createGovernor(quality, mobile ? 1.1 : 0.75, () => resize());

const modules = [];
let u = 0, last = 0, t = 0, intro = 0.08, vel = 0, first = true, frames = 0, still = 0;

// Uma unidade da linha do tempo = SCROLL x 100lvh (a altura do canvas). Não depende de innerHeight: no celular ele muda
// quando a barra de endereço some, e a cena daria um salto no meio da rolagem.
let W = 0, H = 0, unit = innerHeight * SCROLL, target = 0;
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, layout = w !== W || h !== H;
  const cap = maxDpr(); if (cap !== quality.maxDpr) { quality.maxDpr = cap; governor.apply(); }
  if (!layout && renderer.getPixelRatio() === quality.dpr) return; // barra de endereço: nada mudou para a cena
  const turned = W > 0 && layout; W = w; H = h; unit = h * SCROLL; still = 0;
  renderer.setPixelRatio(quality.dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const vh = 2 * 10 * Math.tan(Math.PI / 12);
  Object.assign(ctx.view, { w: vh * w / h, h: vh, aspect: w / h, portrait: w / h < 0.85 });
  modules.forEach((m) => m.resize?.()); abre?.resize();
  if (turned && raiz.classList.contains('palco')) { // girou a tela: continua na mesma cena
    governor.pause(); scrollTo({ top: target * unit, behavior: 'instant' });
  }
}
function scrollToUnit(to, instant) {
  if (!instant && !reduced && Math.abs(to - u) > 1.7 && raiz.classList.contains('pronto')) { // longe: apaga, troca de cena e acende, sem atropelar tudo no caminho
    raiz.classList.add('salto');
    setTimeout(() => { scrollTo({ top: to * unit, behavior: 'instant' }); first = true; setTimeout(() => raiz.classList.remove('salto'), 90); }, 300);
    return;
  }
  scrollTo({ top: to * unit, behavior: instant || reduced ? 'instant' : 'smooth' });
}

const live = { open: 0, openTarget: 0, openIndex: 0 };
function openProject(i) {
  live.openIndex = i; live.openTarget = 1; scrollToUnit(projectStop(i), true);
  raiz.classList.add('aberto');
}
function closeProject() { live.openTarget = 0; raiz.classList.remove('aberto'); }

let mouse = 0; // só depois que o mouse aparece ele empurra as partículas
const pointer = { x: 0, y: 0, tx: 0, ty: 0 }; // -1..1, y para cima
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mouse = 1; pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });

// No celular a cena responde ao dedo enquanto ele rola: inclina e abre caminho nas partículas
let touching = 0, touch = 0;
const finger = (e) => { const p = e.touches[0]; if (!p) return; touching = 1; pointer.tx = p.clientX / innerWidth * 2 - 1; pointer.ty = 1 - p.clientY / innerHeight * 2; };
// Soltou o dedo entre duas cenas: a rolagem termina sozinha na mais próxima, no sentido em que ia
const nearest = (u) => RESTS.reduce((m, [a, b], i) => { const d = Math.max(a - u, u - b, 0); return d < m[0] ? [d, i] : m; }, [99, 0])[1];
let from = 0, armed = false, quiet = 0, lastY = 0, way = 1;
function settle(dt) {
  const y = scrollY; if (Math.abs(y - lastY) > 0.5) { way = Math.sign(y - lastY); quiet = 0; } else quiet += dt;
  lastY = y;
  if (!armed || touching || quiet < 0.12 || live.openTarget || document.activeElement?.closest?.('form')) return;
  armed = false;
  const i = RESTS.findIndex(([, b]) => b >= target - 0.03); if (i < 1 || target > RESTS[i][0] - 0.03) return;
  const k = (target - RESTS[i - 1][1]) / (RESTS[i][0] - RESTS[i - 1][1]);
  let n = (way > 0 ? k > 0.16 : k > 0.84) ? i : i - 1;
  if (n === from + 2 && k < 0.7) n--; else if (n === from - 2 && k > 0.3) n++; // um arrasto comum anda uma cena, sem pular projeto
  scrollTo({ top: RESTS[n][n < from ? 1 : 0] * unit, behavior: 'smooth' });
}
const lift = () => { touching = 0; armed = mobile && !reduced; quiet = 0; pointer.tx = pointer.ty = 0; };
addEventListener('touchstart', (e) => { from = nearest(target); finger(e); }, { passive: true }); addEventListener('touchmove', finger, { passive: true });
addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', lift, { passive: true });

const INTRO = 3.1; // segundos: nome em partículas -> retrato
const info = (window.__palco = { u: 0, intro: 0, frames: 0, abertura: 0, open: 0, calls: 0, level: 0, dpr: 0, fill: 1 });
function frame(now) {
  if (!raiz.classList.contains('palco')) { renderer.setAnimationLoop(null); return; } // virou versão em texto
  const ms = Math.max(0, now - last), dt = Math.min(0.05, ms / 1000 || 0.016); last = now; t += dt; frames++;
  settle(dt);
  target = Math.min(TOTAL, Math.max(0, scrollY / unit || 0)); // sem o elástico do iOS nas pontas
  const k = first || reduced ? 1 : 1 - Math.exp(-dt * (mobile ? 6 : 5));
  const pu = u; u += (target - u) * k; first = false;
  vel += ((u - pu) / dt - vel) * 0.15;
  const skip = reduced || q.has('semintro') || target > 0.05;
  if (abre?.viva) {
    if (target > 0.05) abre.pular(true);
    if (abre.t >= FURO - 0.10 || abre.pulou) noPreto();
    const antes = abre.cobre; abre.passo(dt, congela, prontas); ctx.letras = abre.letras;
    if (antes && !abre.cobre) intro = 0.97; // atrás do nome gigante, o retrato já está inteiro, esperando a luz
    if (abre.t >= TEXTOS) raiz.classList.remove('abrindo'); // os textos entram enquanto as letras se abrem
  }
  if (!abre?.cobre) intro = Math.min(1, intro + (skip ? dt * 3 : dt / INTRO));
  if (congela !== undefined && abre) intro = abre.cobre ? 0 : 1; // só para fotografar um instante nos testes
  pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 4));
  pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 4));
  touch += (touching - touch) * (1 - Math.exp(-dt * 5));
  live.open += (live.openTarget - live.open) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
  if (Math.abs(live.openTarget - live.open) < 0.001) live.open = live.openTarget;
  if (ctx.segura && (target > 0.05 || (intro >= 1 && !abre))) { ctx.segura = false; setTimeout(started, target > 0.05 ? 0 : 250); }
  const s = stateAt(u);
  s.t = t; s.dt = dt; s.intro = intro; s.vel = vel; s.pointer = pointer; s.touch = touch; s.mouse = mouse; s.open = live.open; s.openIndex = live.openIndex;
  for (const m of modules) m.update(s);
  // Com movimento reduzido a cena parada não muda: não gasta bateria redesenhando a mesma imagem
  still = reduced && Math.abs(u - pu) < 1e-5 && intro >= 1 && live.open === live.openTarget && Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) < 0.002 ? still + 1 : 0;
  // enquanto a abertura cobre a tela, a primeira cena só é desenhada quando chega algo novo para a placa de vídeo
  if (still < 90 && prontas && (!abre?.cobre || esquenta > 0 || ctx.novo)) { renderer.render(scene, camera); ctx.novo = false; esquenta--; }
  if (abre) { if (abre.viva) abre.desenhar(); if (!abre.viva) { const a = abre; abre = null; setTimeout(() => a.fim(), 1500); } }
  governor.frame(ms, now, dt);
  info.u = u; info.intro = intro; info.abertura = abre ? abre.t : -1; info.frames = frames; info.open = live.open; info.calls = renderer.info.render.calls;
  info.level = quality.level; info.dpr = quality.dpr; info.fill = quality.fill;
}

if (/localhost/.test(location.host) && q.has('passagem')) ctx.passagem = +q.get('passagem');
let abre = null, prontas = false, esquenta = 4, noPreto; // a abertura em 3D (some depois de tocar); a primeira cena já pode ser desenhada
const preto = new Promise((ok) => { noPreto = ok; });
const congela = import.meta.env.DEV || /localhost/.test(location.host) ? (q.has('abertura') ? +q.get('abertura') : undefined) : undefined;

function play() {
  const on = !document.hidden && raiz.classList.contains('palco');
  last = performance.now(); governor.pause();
  renderer.setAnimationLoop(on ? frame : null);
}

// Intervalo da tela enquanto o 3D ainda não desenha (ver quality.js)
const beats = []; let beat = 0;
(function tick(now) { if (beat && now) beats.push(now - beat); beat = now || 0; if (!frames) requestAnimationFrame(tick); })();

resize();
// Observa desde já: a janela pode mudar de tamanho enquanto as imagens ainda carregam
addEventListener('resize', resize);
new ResizeObserver(resize).observe(canvas);
const vez = { espera: null, chega: () => live.open > 0 || target > 0.05 }; // os textos se aquecem enquanto a cena carrega e, se faltar algum, depois da abertura
const tocar = raiz.classList.contains('abrindo') && !reduced && scrollY < 20;
if (tocar) vez.espera = ctx.started; // chegar rápido na abertura vale mais: o resto se aquece depois dela
const warmUI = aquecer(vez);
ctx.tela = { x: 0, y: 0, W: 1, H: 1, yaw: 0 };
if (!tocar) raiz.classList.remove('abrindo');
const pecas = tocar && fetch(`${import.meta.env.BASE_URL}scene/abertura.bin`).then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }); pecas && pecas.catch(() => {}); // começa a baixar junto com as fotos
const pular = () => abre?.pular();
document.addEventListener('visibilitychange', () => { if (frames) play(); });
canvas.addEventListener('webglcontextrestored', () => { still = 0; governor.pause(60); });
function partir() {
  governor.setRefresh(beats); frame(performance.now()); play();
  raiz.classList.add('pronto'); performance.mark('pronto');
}
// A abertura entra em cartaz assim que ela mesma está pronta; o retrato e o resto do site terminam de se preparar por trás dela
let nomeOk; ctx.nomePronto = new Promise((ok) => { nomeOk = ok; }); ctx.nomeOk = nomeOk;
const cena = Promise.all([createPortrait(ctx), createGallery(ctx)]);
if (tocar) try {
  const [dados] = await Promise.all([pecas, Promise.race([ctx.nomePronto, cena])]);
  abre = await createAbertura(ctx, dados); await abre.aquecer(); ctx.daLuz = ctx.segura = true; partir();
} catch (e) { console.warn('sem abertura', e); abre = null; raiz.classList.remove('abrindo'); }
addEventListener('keydown', (e) => { if (e.key === 'Escape') pular(); });
const pecasDaCena = await cena;
if (abre) await preto; // o primeiro quadro do site é pesado: acontece escondido, com o refletor apagado
else if (tocar) started(); else await warmUI;
modules.push(...pecasDaCena, createUI(ctx));
modules.forEach((m) => m.resize?.());
prontas = true;
if (q.has('u')) scrollToUnit(+q.get('u'), true);
window.__abrir = (i = 0) => openProject(i);
// O resto do site (outras fotos, formas, telas dos projetos) só começa a ser preparado quando a abertura termina: nada disputa a placa com ela
if (!abre) { partir(); requestAnimationFrame(() => setTimeout(started)); }
