// Peças da abertura montadas no aparelho: o ruído 3D e as letras.
import * as X from 'three';

/** Ruído em volume que se repete sem emenda: três oitavas numa textura só. */
export function ruido(L = 64) {
  const sai = new Uint8Array(L ** 3), soma = new Float32Array(L ** 3); let s = 7; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [n, f] of [[8, 0.55], [16, 0.3], [32, 0.15]]) {
    const g = Float32Array.from({ length: n ** 3 }, sorte), I = [], J = [], W = []; for (let i = 0; i < L; i++) { const x = i * n / L, a = Math.floor(x), t = x - a; I.push(a); J.push((a + 1) % n); W.push(t * t * (3 - 2 * t)); }
    for (let z = 0, o = 0; z < L; z++) for (let y = 0; y < L; y++) { const a = (I[z] * n + I[y]) * n, b = (I[z] * n + J[y]) * n, c = (J[z] * n + I[y]) * n, d = (J[z] * n + J[y]) * n, wy = W[y], wz = W[z]; for (let x = 0; x < L; x++, o++) { const i = I[x], j = J[x], w = W[x], A = g[a + i] + (g[a + j] - g[a + i]) * w, B = g[b + i] + (g[b + j] - g[b + i]) * w, C = g[c + i] + (g[c + j] - g[c + i]) * w, D = g[d + i] + (g[d + j] - g[d + i]) * w, p = A + (B - A) * wy, q = C + (D - C) * wy; soma[o] += (p + (q - p) * wz) * f; } }
  }
  for (let i = 0; i < sai.length; i++) sai[i] = Math.min(255, Math.max(0, ((soma[i] - 0.5) * 1.75 + 0.5) * 255));
  const t = new X.Data3DTexture(sai, L, L, L); t.format = X.RedFormat; t.minFilter = t.magFilter = X.LinearFilter; t.wrapS = t.wrapT = t.wrapR = X.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/** Letras de `abertura.bin` e, para cada uma, a área da frente (é nela que a luz pousa). */
export function letras(dados) {
  const cab = new DataView(dados).getUint32(0, true), pecas = JSON.parse(new TextDecoder().decode(new Uint8Array(dados, 4, cab))), ini = 4 + cab, geos = {}, areas = {};
  for (const k in pecas) {
    const { max, pos, nor, idx } = pecas[k], g = (geos[k] = new X.BufferGeometry()), p = new Float32Array(pos[1]), q = new Int16Array(dados, ini + pos[0], pos[1]), f = (areas[k] = []); let s = 0;
    for (let i = 0; i < p.length; i++) p[i] = (q[i] / 32767) * max;
    const N = new Int8Array(dados, ini + nor[0], nor[1]), I = new Uint16Array(dados, ini + idx[0], idx[1]);
    g.setAttribute('position', new X.BufferAttribute(p, 3)); g.setAttribute('normal', new X.BufferAttribute(N, 3, true)); g.setIndex(new X.BufferAttribute(I, 1));
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; if (N[a + 2] < 100) continue; s += Math.abs((p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1])) / 2; f.push([s, p[a], p[a + 1], p[b], p[b + 1], p[c], p[c + 1]]); }
  }
  return { geos, areas };
}
