// Nuvens de pontos paramétricas: fechadura, terminal, rede, equipamentos e troféu.
// Cada função devolve { position: Float32Array(n*3), color: Float32Array(n*3), part?: Uint8Array(n) } (cor linear 0..1).
// As máscaras (canvas) podem vir prontas: fn(0) só desenha e devolve as máscaras, fn(n, mascaras) as usa. Assim o resto cabe num Worker.
// Cada ponto sorteia a peça a que pertence, então a ordem já sai embaralhada: qualquer prefixo da nuvem é a forma inteira.

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h) => [16, 8, 0].map((s) => lin(((h >> s) & 255) / 255));

function rng(seed) { // xorshift32
  let x = seed | 0;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
}
function cdf(weights) {
  let sum = 0; for (const w of weights) sum += w;
  let acc = 0; const c = weights.map((w) => (acc += w / sum)); c[c.length - 1] = 1;
  return (r) => { let a = 0, b = c.length - 1; while (a < b) { const m = (a + b) >> 1; if (c[m] < r) a = m + 1; else b = m; } return a; };
}
function board(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  return cv.getContext('2d', { willReadFrequently: true });
}
function cloud(n) {
  const position = new Float32Array(n * 3), color = new Float32Array(n * 3);
  return {
    position, color,
    put(i, x, y, z, c, k) {
      i *= 3;
      position[i] = x; position[i + 1] = y; position[i + 2] = z;
      color[i] = c[0] * k; color[i + 1] = c[1] * k; color[i + 2] = c[2] * k;
    },
    scale(k) { for (let i = 0; i < position.length; i++) position[i] *= k; },
    rotate(rx, ry, rz) { // Z, depois Y, depois X
      const [sx, cx, sy, cy, sz, cz] = [Math.sin(rx), Math.cos(rx), Math.sin(ry), Math.cos(ry), Math.sin(rz), Math.cos(rz)];
      for (let i = 0; i < position.length; i += 3) {
        const x = position[i], y = position[i + 1], z = position[i + 2];
        const x1 = x * cz - y * sz, y1 = x * sz + y * cz;
        const x2 = x1 * cy + z * sy, z2 = z * cy - x1 * sy;
        position[i] = x2; position[i + 1] = y1 * cx - z2 * sx; position[i + 2] = y1 * sx + z2 * cx;
      }
    },
  };
}
// Reamostra um contorno fechado em segmentos com comprimento e normal
function walls(loops) {
  const seg = [], len = [];
  for (const l of loops) for (let i = 0; i < l.length; i++) {
    const a = l[i], b = l[(i + 1) % l.length], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    if (d > 1e-5) { seg.push([a[0], a[1], dx, dy, dy / d, -dx / d]); len.push(d); }
  }
  return { seg, pick: cdf(len) };
}
const ring = (x, y, r, a0 = 0, a1 = Math.PI * 2, k = 64) => Array.from({ length: k }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/* ───────────── Fechadura em corte ─────────────
   A chave entra, os pinos sobem até a linha de corte e o tambor gira. Aqui fica a pose "chave dentro";
   `part` diz ao shader o que cada ponto é: 0 corpo, 1 chave, 2 tambor, 10+ pino de baixo, 20+ pino de cima, 30+ mola. */
export const PINS = [0.05, 0.39, 0.73, 1.07, 1.41], CUTS = [0.12, 0.27, 0.08, 0.22, 0.15];
export function lockShape(n) {
  const c = cloud(n), r = rng(71993), part = new Uint8Array(n), TAU = Math.PI * 2;
  const pale = hex(0xf7cdb9), brass = hex(0xe8b98f), deep = hex(0x9c6238), hot = hex(0xfff0de), red = hex(0xff5a34), leaf = hex(0xc9d3cb), wine = hex(0xa8344a);
  const top = (x) => { // perfil de cima da lâmina
    if (x > 1.55) return 0.06 - Math.min(1, (x - 1.55) / 0.17) * 0.18;
    const k = (x - PINS[0]) / 0.34; if (k < -0.5) return 0.2;
    const i = Math.min(4, Math.floor(k + 0.5)), t = Math.min(1, Math.max(0, (Math.abs(k - i) * 2 - 0.2) / 0.8)), a = 0.21 - CUTS[i];
    return a + (0.18 - a) * t * t * (3 - 2 * t);
  };
  const X0 = -0.3, X1 = 1.72, RP = 0.42, RB = 0.6, TOP = 1.2, T = 0.06, BX = -1.12, BR = 0.6;
  const sheen = (x, y) => { const q = Math.sin(x * 2.3 + y * 3.1 + 0.6) * 0.5 + 0.5; return 0.35 + 0.75 * q * q * q; };
  for (let i = 0; i < n; i++) {
    const k = r();
    if (k < 0.34) { // chave
      part[i] = 1; const q = r(), f = r() < 0.6 ? 1 : -1;
      if (q < 0.42) { // cabeça: disco vazado
        let a, d; do { a = r() * TAU; d = Math.sqrt(r()) * BR; } while (Math.hypot(Math.cos(a) * d + 0.27, Math.sin(a) * d) < 0.17);
        const x = BX + Math.cos(a) * d, y = Math.sin(a) * d, rim = d > BR - 0.08; c.put(i, x, y, f * (rim ? T : T - 0.02), rim ? pale : brass, sheen(x, y) * (rim ? 1.2 : 0.8));
      } else if (q < 0.55) { // bordas da cabeça e do furo
        const a = r() * TAU, h = r() < 0.3, d = h ? 0.17 : BR; c.put(i, BX - (h ? 0.27 : 0) + Math.cos(a) * d, Math.sin(a) * d, (r() * 2 - 1) * T, hot, 0.95);
      } else if (q < 0.82) { // lâmina
        const x = -0.58 + r() * 2.3, y = -0.2 + r() * (top(x) + 0.2), g = y > -0.13 && y < -0.06; c.put(i, x, y, f * (g ? T - 0.035 : T), g ? deep : brass, sheen(x, y) * (g ? 0.7 : 1));
      } else { const x = -0.58 + r() * 2.3; r() < 0.72 ? c.put(i, x, top(x), (r() * 2 - 1) * T, hot, 1.15) : c.put(i, x, -0.2, (r() * 2 - 1) * T, pale, 0.8); }
    } else if (k < 0.5) { // tambor: casca rala na frente, anéis nas pontas, linha de corte acesa
      part[i] = 2; const q = r();
      if (q < 0.5) { const a = r() * TAU, e = r() < 0.6 ? X0 : X1, d = RP * (0.93 + r() * 0.07); c.put(i, e, Math.sin(a) * d, Math.cos(a) * d, pale, 0.9); }
      else if (q < 0.8) { const a = Math.PI * (0.6 + r() * 0.8), x = X0 + r() * (X1 - X0); c.put(i, x, Math.sin(a) * RP, Math.cos(a) * RP, deep, 0.6); }
      else { const x = X0 + r() * (X1 - X0); c.put(i, x, RP - r() * r() * 0.02, (r() * 2 - 1) * 0.12, red, 0.9); }
    } else if (k < 0.8) { // pinos e molas
      const p = (r() * 5) | 0, q = r(), a = r() * TAU, x = PINS[p], kt = 0.21 - CUTS[p], R = 0.092;
      if (q < 0.42) { // de baixo, com a ponta cônica apoiada na chave
        part[i] = 10 + p; const y = kt + r() * (RP - kt), w = Math.min(1, (y - kt) / 0.09 + 0.25) * R, end = r() < 0.12;
        const l = 0.45 + 0.65 * Math.max(0, Math.cos(a - 0.7)); end ? c.put(i, x + Math.cos(a) * R * Math.sqrt(r()), RP, Math.sin(a) * R, hot, 1.1) : c.put(i, x + Math.sin(a) * w, y, Math.cos(a) * w, red, l);
      } else if (q < 0.68) { part[i] = 20 + p; const y = RP + 0.015 + r() * 0.24, l = 0.45 + 0.65 * Math.max(0, Math.cos(a - 0.7)); c.put(i, x + Math.sin(a) * R, y, Math.cos(a) * R, leaf, l); }
      else { part[i] = 30 + p; const t = r(), b = t * TAU * 6; c.put(i, x + Math.cos(b) * 0.078 + (r() - 0.5) * 0.012, RP + 0.27 + t * (TOP - RP - 0.32), Math.sin(b) * 0.078, pale, 0.7 + 0.3 * Math.sin(b)); }
    } else { // corpo: só fundo e arestas, para ver o mecanismo por dentro
      const q = r(), x = X0 + r() * (X1 - X0), D = 0.24;
      if (q < 0.3) { const e = r() < 0.5 ? X0 : X1, a = Math.PI * (r() * 1.38 + 0.81); c.put(i, e, Math.sin(a) * RB, Math.cos(a) * RB, wine, 0.9); c.position[i * 3 + 1] = -Math.abs(Math.cos(a)) * RB; c.position[i * 3 + 2] = Math.sin(a) * RB; }
      else if (q < 0.52) { const e = r() < 0.5 ? X0 : X1, s = r() < 0.5 ? -1 : 1; r() < 0.7 ? c.put(i, e, r() * TOP, s * D, pale, 0.75) : c.put(i, e, TOP, (r() * 2 - 1) * D, pale, 0.75); }
      else if (q < 0.7) { const s = r() < 0.5 ? -1 : 1; c.put(i, x, TOP, s * D, pale, 0.75); }
      else if (q < 0.82) c.put(i, x, r() * TOP, -D, wine, 0.35);
      else { const a = Math.PI * (1 + r()); c.put(i, x, Math.sin(a) * RB, -Math.abs(Math.cos(a)) * RB, wine, 0.45); }
    }
  }
  for (let i = 0; i < n * 3; i += 3) c.position[i] -= 0.03;
  return { position: c.position, color: c.color, part };
}

/* ───────────── Rede monitorada ───────────── */
export function networkShape(n) {
  const c = cloud(n), r = rng(20271), R = 1.42;
  const leaf = hex(0xc9d3cb), moss = hex(0x6f9186), dim = hex(0x46635b), light = hex(0xf7cdb9), sage = hex(0xa9c2b4), red = hex(0xff3a24);
  // Nós em espiral de Fibonacci, com leve desordem
  const N = 60, node = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N, a = i * 2.399963 + (r() - 0.5) * 0.35, q = Math.sqrt(1 - y * y);
    node.push({ p: [Math.cos(a) * q, y, Math.sin(a) * q], level: 2, bad: false });
  }
  const dot = (a, b) => a.p[0] * b.p[0] + a.p[1] * b.p[1] + a.p[2] * b.p[2];
  const spread = (count, level, pool) => { // escolhe os mais afastados entre si
    const chosen = node.filter((v) => v.level < level);
    while (count--) {
      let best = null, bd = 9;
      for (const v of pool) { if (v.level < 2) continue; let m = -1; for (const w of chosen) m = Math.max(m, dot(v, w)); if (m < bd) { bd = m; best = v; } }
      best.level = level; chosen.push(best);
    }
  };
  node[33].level = 0;
  { // demais núcleos: afastados entre si
    for (let q = 0; q < 6; q++) {
      const hubs = node.filter((v) => v.level === 0); let best = null, bd = 9;
      for (const v of node) { if (v.level === 0) continue; let m = -1; for (const w of hubs) m = Math.max(m, dot(v, w)); if (m < bd) { bd = m; best = v; } }
      best.level = 0;
    }
  }
  spread(16, 1, node);
  const tier = [node.filter((v) => v.level === 0), node.filter((v) => v.level === 1), node.filter((v) => v.level === 2)];
  const near = (v, list, k) => list.filter((w) => w !== v).sort((a, b) => dot(v, b) - dot(v, a)).slice(0, k);
  const front = tier[2].filter((v) => v.p[2] > 0.35).sort((a, b) => b.p[2] - a.p[2]);
  [front[3], tier[2].find((v) => v.p[2] < -0.5)].forEach((v) => { if (v) v.bad = true; });
  tier[1].filter((v) => v.p[2] > 0.3 && v.p[0] > 0.2).slice(0, 1).forEach((v) => (v.bad = true));

  const link = [], seen = new Set();
  const join = (a, b, w) => { const ia = node.indexOf(a), ib = node.indexOf(b), id = ia < ib ? ia * 99 + ib : ib * 99 + ia; if (seen.has(id)) return; seen.add(id); link.push({ a, b, w, ang: Math.acos(Math.min(1, dot(a, b))), bad: a.bad || b.bad }); };
  tier[0].forEach((v) => near(v, tier[0], 3).forEach((w) => join(v, w, 0)));
  tier[1].forEach((v) => near(v, tier[0], 2).forEach((w) => join(v, w, 1)));
  tier[2].forEach((v) => { near(v, [...tier[0], ...tier[1]], 1).forEach((w) => join(v, w, 2)); near(v, tier[2], 1).forEach((w) => join(v, w, 2)); });

  const size = [0.115, 0.066, 0.036];
  const pickNode = cdf(node.map((v) => size[v.level] ** 1.6 * (v.bad ? 2 : 1)));
  const pickLink = cdf(link.map((l) => l.ang * [2.4, 1.5, 1][l.w] * (l.bad ? 1.5 : 1)));
  const o = [0, 0, 0];
  const along = (l, t) => {              // arco de círculo máximo que se levanta da superfície
    const s = Math.sin(l.ang) || 1, u = Math.sin((1 - t) * l.ang) / s, v = Math.sin(t * l.ang) / s, h = R * (1 + Math.sin(Math.PI * t) * l.ang * [0.085, 0.08, 0.05][l.w]);
    for (let k = 0; k < 3; k++) o[k] = (l.a.p[k] * u + l.b.p[k] * v) * h;
    return o;
  };
  const ball = [0, 0, 0];
  const dir = () => { const z = r() * 2 - 1, a = r() * 6.2831853, q = Math.sqrt(1 - z * z); ball[0] = Math.cos(a) * q; ball[1] = Math.sin(a) * q; ball[2] = z; return ball; };
  const packets = link.filter((l) => l.w < 2 && !l.bad).map((l, i) => ({ l, t: 0.2 + ((i * 0.37) % 0.6) }));

  for (let i = 0; i < n; i++) {
    const k = r();
    if (k < 0.4) {                       // nós: esferas iluminadas por cima
      const v = node[pickNode(r())], s = size[v.level] * (v.bad ? 1.25 : 1), d = dir();
      const lit = 0.27 + 0.72 * Math.max(0, d[1] * 0.62 + d[2] * 0.45 - d[0] * 0.35 + 0.15);
      const col = v.bad ? red : v.level === 0 ? light : v.level === 1 ? leaf : sage;
      c.put(i, v.p[0] * R + d[0] * s, v.p[1] * R + d[1] * s, v.p[2] * R + d[2] * s, col, v.bad ? 0.55 + lit * 0.6 : lit);
    } else if (k < 0.47) {               // auréola: anéis nos núcleos e pulsos de tráfego
      const pool = r() < 0.6 ? tier[0] : node, v = pool[(r() * pool.length) | 0];
      if (!v.bad && v.level) { const q = along(link[pickLink(r())], r()); c.put(i, q[0], q[1], q[2], moss, 0.8); continue; }
      const p = v.p, h = Math.hypot(p[0], p[2]) || 1, a = r() * 6.2831853, s = v.bad ? (r() < 0.5 ? 0.15 : 0.23) : 0.175;
      const e = [p[2] / h, 0, -p[0] / h], f = [p[1] * e[2], p[2] * e[0] - p[0] * e[2], -p[1] * e[0]];
      const u = Math.cos(a) * s, w = Math.sin(a) * s;
      c.put(i, p[0] * R + e[0] * u + f[0] * w, p[1] * R + e[1] * u + f[1] * w, p[2] * R + e[2] * u + f[2] * w, v.bad ? red : leaf, v.bad ? 0.9 : 0.6);
    } else if (k < 0.82) {               // cabos
      const l = link[pickLink(r())], ma = size[l.a.level] / (l.ang * R), mb = size[l.b.level] / (l.ang * R); // o cabo começa na casca do nó
      const t = ma + r() * Math.max(0, 1 - ma - mb), q = along(l, t), d = dir(), s = [0.0105, 0.007, 0.004][l.w];
      const col = l.bad ? red : l.w === 0 ? sage : l.w === 1 ? moss : dim;
      c.put(i, q[0] + d[0] * s, q[1] + d[1] * s, q[2] + d[2] * s, col, l.bad ? 0.65 : l.w === 0 ? 0.6 : 0.9);
    } else if (k < 0.87) {               // pacotes em trânsito, com rastro
      const g = packets[(r() * packets.length) | 0], b = r(), q = along(g.l, g.t - b * b * 0.16), d = dir(), s = 0.024 * (1 - b * 0.85);
      c.put(i, q[0] + d[0] * s, q[1] + d[1] * s, q[2] + d[2] * s, light, 1.2 - b * 0.6);
    } else {                             // globo: meridianos e paralelos discretos
      const a = r() * 6.2831853, S = R * 0.985; let x, y, z;
      if (r() < 0.55) { const m = ((r() * 9) | 0) / 9 * Math.PI; y = Math.sin(a); const q = Math.cos(a); x = q * Math.cos(m); z = q * Math.sin(m); }
      else { y = [-0.75, -0.4, 0, 0.4, 0.75][(r() * 5) | 0]; const q = Math.sqrt(1 - y * y); x = Math.cos(a) * q; z = Math.sin(a) * q; }
      c.put(i, x * S, y * S, z * S, dim, 0.55);
    }
  }
  c.scale(0.93);
  c.rotate(0.3, 0, -0.2);
  return { position: c.position, color: c.color };
}

/* ───────────── Troféu do Hack27 ───────────── */
export function trophyShape(n, masks) {
  const c = cloud(n), r = rng(27271);
  const U = 0.44, PW = U * 5, PH = U * 4, T = 0.075;          // placa: 5 x 4 quadrados
  const BW = 2.84, BH = 0.5, BD = 0.3, Y = -0.98;             // base: Y = topo
  const S = 300;                                              // pixels por unidade
  const FONT = '"Arial Black","Archivo Black","Helvetica Neue",Arial,sans-serif';

  // Placa. Canal vermelho = classe do ponto; verde = relevo.
  const W = Math.round(PW * S), H = Math.round(PH * S), q = U * S, w2 = Math.round(BW * S), h2 = Math.round(BH * S);
  const VAZIO = 0, PRETO = 40, BRANCO = 80, CINZA = 120, FOGO = 160, LETRA = 200, CONTORNO = 240;
  const draw = () => {
    const g = board(W, H);
    const ink = (k, raised) => `rgb(${k},${raised ? 255 : 0},0)`;
    g.fillStyle = ink(VAZIO); g.fillRect(0, 0, W, H);
    ['PVVCF', 'VBVVB', 'FBVFP', 'VPVFC'].forEach((row, j) => [...row].forEach((k, i) => {
      g.fillStyle = ink({ P: PRETO, V: VAZIO, B: BRANCO, C: CINZA, F: FOGO }[k]); g.fillRect(i * q, j * q, q + 1, q + 1);
    }));
    // Logotipo em relevo: contorno grosso e letras por cima
    const word = (txt, x, y, px, k, grow, w = 900, sx = 1) => {
      g.save(); g.translate(x, y); g.scale(sx, 1); g.font = `${w} ${px}px ${FONT}`; g.lineJoin = 'round';
      g.fillStyle = g.strokeStyle = ink(k, true); g.lineWidth = grow;
      if (grow) g.strokeText(txt, 0, 0); g.fillText(txt, 0, 0); g.restore();
    };
    const logo = (outline) => {
      const k = outline ? CONTORNO : LETRA, e = outline ? 46 : 5;
      g.save(); g.translate(W * 0.5, H * 0.46); g.rotate(-0.03); g.textAlign = 'center';
      word('Ha', -8, -18, 226, k, e, 900, 0.92);
      word('Ck', 0, 156, 226, k, e, 900, 0.92);
      word('27', 212, 78, 92, outline ? CONTORNO : FOGO, outline ? 40 : 2);
      g.fillStyle = ink(outline ? CONTORNO : FOGO, true);
      outline ? g.fillRect(140, 84, 146, 48) : g.fillRect(158, 96, 108, 15);
      g.translate(-20, 214); g.rotate(-0.14);
      outline ? g.fillRect(-214, -46, 428, 92) : g.fillRect(-198, -30, 396, 60);
      if (!outline) { g.textBaseline = 'middle'; word('ENSINO SUPERIOR', 0, 2, 39, LETRA, 0, 900, 0.86); }
      g.restore();
    };
    logo(true); logo(false);

    // Base
    const b = board(w2, h2);
    b.fillStyle = ink(PRETO); b.fillRect(0, 0, w2, h2);
    b.fillStyle = ink(LETRA); b.textBaseline = 'middle';
    b.font = `900 84px ${FONT}`; b.textAlign = 'center';
    b.save(); b.translate(w2 / 2, h2 / 2 + 4); b.scale(0.96, 1); b.fillText('1º LUGAR', 0, 0); b.restore();
    return [g.getImageData(0, 0, W, H).data, b.getImageData(0, 0, w2, h2).data];
  };
  masks ??= draw();
  if (!n) return masks;

  // Lista de pixels ponderada pela importância de cada classe
  const weight = { [VAZIO]: 1, [PRETO]: 5, [BRANCO]: 7, [CINZA]: 6, [FOGO]: 9, [LETRA]: 15, [CONTORNO]: 5 };
  const table = (d, w, h) => {
    const list = new Uint32Array(w * h * 4); let m = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const i = y * w + x, v = d[i * 4], cls = Math.round(v / 40) * 40;
      if (Math.abs(v - cls) > 2) continue;                   // borda suavizada: classe ambígua
      let t = weight[cls];
      while (t-- > 0) list[m++] = i;
    }
    return { d, list, m };
  };
  const plate = table(masks[0], W, H), base = table(masks[1], w2, h2);
  const paint = {
    [VAZIO]: [hex(0xc9d3cb), 0.42], [PRETO]: [hex(0x4c4648), 0.95], [BRANCO]: [hex(0xfff6ef), 1], [CINZA]: [hex(0xcfc9c6), 0.72],
    [FOGO]: [hex(0xff4218), 1], [LETRA]: [hex(0xffffff), 1.1], [CONTORNO]: [hex(0x3b3638), 0.85],
  };
  const glass = hex(0xf2fbf6), rim = hex(0xf7cdb9), graphite = hex(0x575052);
  const PY = Y + PH / 2;                                      // centro da placa
  // Arestas de uma caixa, sorteadas por comprimento
  const box = (i, cx, cy, cz, w, h, d, col, k) => {
    let t = r() * (w + h + d); const s = r() < 0.5 ? -0.5 : 0.5, v = r() < 0.5 ? -0.5 : 0.5, j = (r() - 0.5) * 0.008;
    if (t < w) c.put(i, cx + t - w / 2, cy + s * h + j, cz + v * d + j, col, k);
    else if ((t -= w) < h) c.put(i, cx + s * w + j, cy + t - h / 2, cz + v * d + j, col, k);
    else c.put(i, cx + s * w + j, cy + v * h + j, cz + t - h - d / 2, col, k);
  };
  for (let i = 0; i < n; i++) {
    const k = r();
    if (k < 0.66) {                      // impressão da placa
      const p = plate.list[(r() * plate.m) | 0], cls = Math.round(plate.d[p * 4] / 40) * 40, up = plate.d[p * 4 + 1] > 127;
      const x = ((p % W) + r() * 2) / S - PW / 2, y = PY + PH / 2 - (((p / W) | 0) + r() * 2) / S, [col, f] = paint[cls];
      const back = !up && r() < 0.3;
      let z = back ? -T : T; if (up) z = T + (cls === CONTORNO ? r() * 0.05 : 0.062);
      const sheen = 0.86 + 0.24 * Math.sin((x + y) * 2.1 + 0.8);   // reflexo diagonal no acrílico
      c.put(i, x, y, z, col, f * sheen * (0.88 + r() * 0.24));
    } else if (k < 0.75) {               // arestas do acrílico
      box(i, 0, PY, 0, PW, PH, T * 2, glass, 0.95);
    } else if (k < 0.9) {                // frente da base com a inscrição
      const p = base.list[(r() * base.m) | 0], cls = Math.round(base.d[p * 4] / 40) * 40, letter = cls === LETRA;
      const x = ((p % w2) + r() * 2) / S - BW / 2, y = Y - (((p / w2) | 0) + r() * 2) / S;
      c.put(i, x, y, BD + (letter ? 0.012 : 0), letter ? paint[LETRA][0] : graphite, letter ? 1.1 : 0.5 + 0.35 * Math.sin(x * 1.6 + 1));
    } else if (k < 0.95) {               // topo, fundo e lados da base
      const f = r();
      if (f < 0.6) c.put(i, (r() - 0.5) * BW, Y, (r() * 2 - 1) * BD, graphite, 1.05);
      else if (f < 0.8) c.put(i, (r() < 0.5 ? -0.5 : 0.5) * BW, Y - r() * BH, (r() * 2 - 1) * BD, graphite, 0.7);
      else c.put(i, (r() - 0.5) * BW, Y - r() * BH, -BD, graphite, 0.5);
    } else box(i, 0, Y - BH / 2, 0, BW, BH, BD * 2, rim, 0.85);
  }
  for (let i = 1; i < n * 3; i += 3) c.position[i] += 0.35;   // centraliza
  c.scale(0.88);
  c.rotate(0.1, -0.3, 0);
  return { position: c.position, color: c.color };
}

/* ───────────── Caixas iluminadas: terminal e equipamentos ───────────── */
function boxes() {
  const parts = [];
  return {
    // centro, tamanho, giro no plano, cor, brilho, peso, tipo (para o shader)
    box: (x, y, z, w, h, d, a, col, k, m = 1, tag = 0) => parts.push({ x, y, z, w, h, d, ca: Math.cos(a), sa: Math.sin(a), col, k, tag, area: (w * h * 2 + (w + h) * 2 * d) * m }),
    fill(c, r, n, part, from = 0) {
      const pick = cdf(parts.map((p) => p.area));
      for (let i = from; i < n; i++) {
        const p = parts[pick(r())], A = p.w * p.h, B = p.w * p.d, C = p.h * p.d; let f = r() * (A + B + C);
        let x = (r() - 0.5) * p.w, y = (r() - 0.5) * p.h, z = (r() - 0.5) * p.d, lit;
        if (f < A) { const s = r() < 0.72 ? 1 : -1; z = s * p.d / 2; lit = s > 0 ? 1 : 0.45; }
        else if (f < A + B) { const s = r() < 0.7 ? 1 : -1; y = s * p.h / 2; lit = s > 0 ? 1.15 : 0.4; }
        else { const s = r() < 0.5 ? 1 : -1; x = s * p.w / 2; lit = s < 0 ? 0.85 : 0.5; }
        c.put(i, p.x + x * p.ca - y * p.sa, p.y + x * p.sa + y * p.ca, p.z + z, p.col, p.k * lit * (0.88 + r() * 0.24));
        if (part) part[i] = p.tag;
      }
    },
  };
}

/* ───────────── Equipamentos: firewall, roteador e placa ───────────── */
export function rackShape(n) {
  const c = cloud(n), r = rng(9107), part = new Uint8Array(n), { box, fill } = boxes();
  const light = hex(0xf7cdb9), leaf = hex(0xc9d3cb), moss = hex(0x5f8478), red = hex(0xff4a2a), wine = hex(0x7a2233), dim = hex(0x54262c), gold = hex(0xe8b98f);
  const edges = (x, y, z, w, h, d, col) => { const e = 0.022; for (const a of [-1, 1]) for (const b of [-1, 1]) { box(x, y + a * h / 2, z + b * d / 2, w, e, e, 0, col, 1, 5); box(x + a * w / 2, y, z + b * d / 2, e, h, e, 0, col, 0.9, 5); box(x + a * w / 2, y + b * h / 2, z, e, e, d, 0, col, 0.8, 5); } };
  // firewall
  box(0, 0.82, 0, 3, 0.44, 1.2, 0, wine, 0.7, 0.55); edges(0, 0.82, 0, 3, 0.44, 1.2, light);
  for (let i = 0; i < 8; i++) { const x = -0.62 + i * 0.24; box(x, 0.84, 0.61, 0.17, 0.15, 0.04, 0, light, 0.95, 4); box(x, 0.83, 0.64, 0.1, 0.08, 0.01, 0, dim, 0.6, 3); box(x, 0.97, 0.62, 0.045, 0.03, 0.02, 0, leaf, 1.2, 26, 3 + (i % 5)); }
  box(-1.12, 0.84, 0.61, 0.38, 0.2, 0.03, 0, red, 1, 3.4); for (let i = 0; i < 6; i++) box(-0.9 + i * 0.36, 1.045, 0, 0.2, 0.01, 0.8, 0, dim, 0.9, 1);
  // roteador com antenas
  box(-0.38, -0.06, 0, 2, 0.3, 0.9, 0, moss, 0.55, 0.65); edges(-0.38, -0.06, 0, 2, 0.3, 0.9, leaf);
  for (let i = 0; i < 5; i++) { const x = -1.1 + i * 0.27; box(x, -0.07, 0.46, 0.19, 0.15, 0.04, 0, leaf, 0.95, 4); box(x, 0.055, 0.46, 0.05, 0.03, 0.02, 0, red, 1.2, 24, 3 + i); }
  box(0.78, 0.22, -0.3, 0.07, 0.72, 0.07, -0.14, leaf, 0.9, 4); box(0.36, 0.22, -0.3, 0.07, 0.72, 0.07, 0.1, leaf, 0.9, 4);
  // placa
  box(0.55, -0.92, 0.1, 1.7, 0.05, 1.1, 0, moss, 0.75, 1.1); edges(0.55, -0.92, 0.1, 1.7, 0.05, 1.1, leaf);
  box(0.4, -0.85, 0.15, 0.36, 0.09, 0.36, 0, light, 0.95, 4); box(0.85, -0.86, 0.05, 0.22, 0.07, 0.3, 0, dim, 1.2, 3);
  box(1.24, -0.8, 0.35, 0.3, 0.2, 0.3, 0, light, 0.85, 3); box(1.24, -0.8, -0.05, 0.3, 0.2, 0.3, 0, light, 0.85, 3);
  for (let i = 0; i < 14; i++) box(-0.12 + i * 0.09, -0.83, -0.36, 0.035, 0.13, 0.09, 0, gold, 1.1, 5);
  box(-0.16, -0.87, 0.5, 0.05, 0.04, 0.05, 0, red, 1.3, 30, 4);
  // cabos entre os três, com sinal correndo
  const ropes = [[[0.34, 0.8, 0.66], [-0.83, -0.07, 0.5]], [[-0.38, 0.8, 0.66], [-1.1, -0.07, 0.5]], [[1.06, 0.8, 0.66], [1.24, -0.8, 0.54]], [[-0.02, -0.07, 0.5], [0.1, -0.86, 0.68]]], m = (n * 0.2) | 0;
  for (let i = 0; i < m; i++) {
    const k = (r() * 4) | 0, [a, b] = ropes[k], t = r(), q = r() * 6.283, w = 0.026, s = Math.sin(Math.PI * t);
    c.put(i, a[0] + (b[0] - a[0]) * t + Math.cos(q) * w, a[1] + (b[1] - a[1]) * t - s * 0.16 + Math.sin(q) * w, a[2] + (b[2] - a[2]) * t + s * 0.42, [light, red, gold, leaf][k], 0.6 + 0.4 * Math.sin(q)); part[i] = 20 + ((t * 99) | 0);
  }
  fill(c, r, n, part, m);
  c.rotate(0.36, -0.5, 0);
  return { position: c.position, color: c.color, part };
}

/* ───────────── Janela de terminal ───────────── */
export function terminalShape(n) {
  const c = cloud(n), r = rng(5501);
  const light = hex(0xf7cdb9), leaf = hex(0xc9d3cb), red = hex(0xff4a2a), wine = hex(0x8a2433), dim = hex(0x7d5b55);
  const W = 3, H = 2.06, D = 0.16, { box, fill } = boxes();
  const e = 0.05;
  box(0, H / 2, 0, W, e, D, 0, light, 0.9, 2.2); box(0, -H / 2, 0, W, e, D, 0, light, 0.7, 2.2);
  box(-W / 2, 0, 0, e, H, D, 0, light, 0.8, 2.2); box(W / 2, 0, 0, e, H, D, 0, light, 0.8, 2.2);
  box(0, H / 2 - 0.3, 0, W, 0.025, D * 0.6, 0, wine, 1, 2);
  box(0, 0, -D / 2, W, H, 0.01, 0, wine, 0.42, 0.34); // fundo translúcido
  [red, light, leaf].forEach((k, i) => box(-W / 2 + 0.2 + i * 0.19, H / 2 - 0.155, 0.08, 0.1, 0.1, 0.1, Math.PI / 4, k, 1, 5));
  // sinal de pronto e cursor, à frente da janela
  box(-1.1, 0.4, 0.32, 0.42, 0.11, 0.2, -0.62, red, 1.05, 3.2); box(-1.1, 0.165, 0.32, 0.42, 0.11, 0.2, 0.62, red, 1.05, 3.2);
  box(-0.52, 0.09, 0.32, 0.48, 0.1, 0.2, 0, light, 1.1, 3.2);
  // linhas de código em camadas
  [[-0.18, [0.34, 0.62, 0.28], 0], [-0.4, [0.5, 0.24, 0.74], 0.22], [-0.62, [0.26, 0.86], 0.22], [-0.82, [0.6, 0.3], 0]].forEach(([y, ws, tab], j) => {
    let x = -1.28 + tab;
    ws.forEach((w, i) => { box(x + w / 2, y, 0.1 + ((i + j) % 3) * 0.07, w, 0.075, 0.06, 0, (i + j) % 3 === 0 ? leaf : (i + j) % 3 === 1 ? light : dim, 0.85, 2.4); x += w + 0.1; });
  });
  fill(c, r, n);
  c.scale(0.98);
  return { position: c.position, color: c.color };
}
