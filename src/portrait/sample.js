// Amostragem do retrato e pareamento espacial das formas (tudo uma vez só, no carregamento).
export function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const pixels = (img, w, h) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; c.width = c.height = 0; return d;
};

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// devolve position (u, v de cima, profundidade) e color RGBA8 (a = contorno)
export const GRID = [724, 543];
export function samplePortrait(p, d, n, rnd, grid = GRID, foc = [0.53, 0.33]) { // p e d: pixels RGBA da foto e da profundidade, no tamanho grid
  const [W, H] = grid;
  const lum = new Float32Array(W * H), cdf = new Float32Array(W * H), rim = new Uint8Array(W * H);
  for (let i = 0; i < lum.length; i++) lum[i] = p[i * 4 + 3] > 100 ? (p[i * 4] * 0.35 + p[i * 4 + 1] * 0.5 + p[i * 4 + 2] * 0.15) / 255 : 0;
  let sum = 0;
  const R = 5;
  const a = (X, Y) => p[(Math.min(H - 1, Math.max(0, Y)) * W + Math.min(W - 1, Math.max(0, X))) * 4 + 3] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let w = 0;
    if (p[i * 4 + 3] > 200) {
      const l = Math.max(0, x - 1), r = Math.min(W - 1, x + 1), t = Math.max(0, y - 1), b = Math.min(H - 1, y + 1);
      const det = Math.abs(lum[y * W + r] - lum[y * W + l]) + Math.abs(lum[b * W + x] - lum[t * W + x]);
      const e = 1 - (a(x - R, y) + a(x + R, y) + a(x, y - R) + a(x, y + R)) / 4; // contorno
      rim[i] = Math.min(255, e * 2.2 * 255);
      const skin = ss(1.12, 1.5, p[i * 4] / (p[i * 4 + 1] + 6)) * ss(0.05, 0.16, lum[i]);
      const u = x / W, v = y / H, face = ss(0.36, 0.1, Math.hypot((u - foc[0]) * 1.2, v - foc[1]));
      w = 0.055 + lum[i] * 1.1 + det * 2.2 + skin * 0.3 + skin * face * 0.55 + Math.min(1, e * 2) * 0.4;
      w *= 1 - 0.75 * ss(0.78, 1, v); // o corpo se desfaz em baixo
      w *= 1 - 0.9 * ss(0.86, 1, u);
    }
    cdf[i] = sum += w;
  }
  const pos = new Float32Array(n * 3), col = new Uint8Array(n * 4);
  let c = 0; const k = sum / n;
  for (let i = 0; i < n; i++) {
    const target = (i + rnd()) * k;
    while (c < cdf.length - 1 && cdf[c] < target) c++;
    while (c > 0 && cdf[c - 1] > target) c--;
    const y = (c / W) | 0, x = c - y * W;
    pos[i * 3] = (x + rnd()) / W; pos[i * 3 + 1] = (y + rnd()) / H; pos[i * 3 + 2] = d[c * 4] / 255;
    col[i * 4] = p[c * 4]; col[i * 4 + 1] = p[c * 4 + 1]; col[i * 4 + 2] = p[c * 4 + 2]; col[i * 4 + 3] = rim[c];
  }
  return { position: pos, color: col };
}

// índices ordenados por chave 0..1 (12 bits de chave + 20 de índice)
export function order(n, key) {
  const k = new Uint32Array(n);
  for (let i = 0; i < n; i++) k[i] = ((Math.min(4095, Math.max(0, key(i) * 4095)) << 20) | i) >>> 0;
  k.sort();
  for (let i = 0; i < n; i++) k[i] &= 0xfffff;
  return k;
}
// src reordenado para que o elemento de posto r caia na partícula de posto r
export function match(src, size, srcOrder, dstOrder) {
  const out = new src.constructor(src.length);
  for (let r = 0; r < dstOrder.length; r++) { const a = srcOrder[r] * size, b = dstOrder[r] * size; for (let j = 0; j < size; j++) out[b + j] = src[a + j]; }
  return out;
}
const srgb = (c) => 255 * (c <= 0.0031308 ? Math.max(0, c) * 12.92 : 1.055 * Math.pow(Math.min(1, c), 1 / 2.4) - 0.055);
// Posição + um número com tipo da peça e cor (5-6-5 bits): cabe tudo em um atributo só por forma
export function pack({ position: p, color: c, part }) {
  const n = p.length / 3, o = new Float32Array(n * 4);
  for (let i = 0, a = 0, b = 0; i < n; i++, a += 3, b += 4) {
    o[b] = p[a]; o[b + 1] = p[a + 1]; o[b + 2] = p[a + 2];
    o[b + 3] = (part ? part[i] : 0) * 65536 + (Math.round(srgb(c[a]) / 255 * 31) << 11 | Math.round(srgb(c[a + 1]) / 255 * 63) << 5 | Math.round(srgb(c[a + 2]) / 255 * 31));
  }
  return o;
}

// O olhar: mais pontos nos olhos, nas sobrancelhas e onde há detalhe
export const EYES = [650, 276];
export function sampleEyes(p, n, rnd) {
  const [W, H] = EYES, cdf = new Float32Array(W * H), lum = (i) => (p[i * 4] * 0.35 + p[i * 4 + 1] * 0.5 + p[i * 4 + 2] * 0.15) / 255;
  let sum = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, r = Math.min(W - 1, x + 2), l = Math.max(0, x - 2), a = Math.max(0, y - 2), b = Math.min(H - 1, y + 2);
    const det = Math.abs(lum(y * W + r) - lum(y * W + l)) + Math.abs(lum(b * W + x) - lum(a * W + x));
    const eye = ss(1.25, 0.6, Math.hypot((x - (x < 332 ? 187 : 475)) / 72, (y - 138) / 30));
    cdf[i] = sum += 0.2 + lum(i) * 0.6 + det * 2.2 + eye * 0.9;
  }
  const pos = new Float32Array(n * 3), q = sum / n; let c = 0;
  for (let i = 0; i < n; i++) {
    const target = (i + rnd()) * q; while (c < cdf.length - 1 && cdf[c] < target) c++;
    while (c > 0 && cdf[c - 1] > target) c--;
    const y = (c / W) | 0; pos[i * 3] = (c - y * W + rnd()) / W; pos[i * 3 + 1] = (y + rnd()) / H;
  }
  return { position: pos };
}
