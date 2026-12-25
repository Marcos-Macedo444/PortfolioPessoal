// Gera public/scene/abertura.bin: as letras do nome já em 3D, para o site não calcular nada na chegada.
// Rode com `node ferramentas/abertura.mjs` se mudar o nome. glifos.json traz o contorno das letras (Familjen Grotesk, peso 600).
import fs from 'node:fs';
import * as THREE from 'three';
const aqui = new URL('.', import.meta.url), glifos = JSON.parse(fs.readFileSync(new URL('glifos.json', aqui), 'utf8'));
const pecas = [];

// Solda os vértices e suaviza só onde a quina é aberta: curvas lisas, cantos vivos
function guardar(nome, geos, quina = 38) {
  const lim = Math.cos((quina * Math.PI) / 180), P = [], F = [];
  for (const g of [].concat(geos)) { const a = (g.index ? g.toNonIndexed() : g).attributes.position; for (let i = 0; i < a.count; i++) P.push(new THREE.Vector3().fromBufferAttribute(a, i)); }
  const chave = (p) => `${Math.round(p.x * 5e3)},${Math.round(p.y * 5e3)},${Math.round(p.z * 5e3)}`, em = new Map();
  for (let i = 0; i < P.length; i += 3) {
    const n = P[i + 1].clone().sub(P[i]).cross(P[i + 2].clone().sub(P[i])); if (n.length() < 1e-10) continue;
    const f = { n, u: n.clone().normalize(), i }; F.push(f);
    for (let k = 0; k < 3; k++) { const c = chave(P[i + k]); em.has(c) ? em.get(c).push(f) : em.set(c, [f]); }
  }
  let max = 0; P.forEach((p) => { max = Math.max(max, Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)); });
  const pos = [], nor = [], idx = [], visto = new Map();
  for (const f of F) for (let k = 0; k < 3; k++) {
    const p = P[f.i + k], n = new THREE.Vector3(); if (Math.abs(f.u.z) > 0.999) n.copy(f.u); else for (const o of em.get(chave(p))) if (o.u.dot(f.u) > lim) n.add(o.n); n.normalize(); // a face da frente fica plana de verdade
    const q = [p.x, p.y, p.z].map((x) => Math.round((x / max) * 32767)), m = [n.x, n.y, n.z].map((x) => Math.round(x * 127)), id = [...q, ...m].join();
    if (!visto.has(id)) { visto.set(id, pos.length / 3); pos.push(...q); nor.push(...m); }
    idx.push(visto.get(id));
  }
  if (pos.length / 3 > 65535) throw new Error(nome);
  pecas.push({ nome, max, pos: Int16Array.from(pos), nor: Int8Array.from(nor), idx: Uint16Array.from(idx) });
  console.log(nome, pos.length / 3, 'vértices', idx.length / 3, 'faces');
}

const extrudar = (formas, depth, chanfro, curvas = 10, passos = 3) => new THREE.ExtrudeGeometry(formas, { depth: depth - chanfro * 2, bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelOffset: -chanfro, bevelSegments: passos, curveSegments: curvas }).translate(0, 0, chanfro);

// ---------- letras (1 = tamanho da fonte; frente em z = 0)
for (const [ch, cmds] of Object.entries(glifos)) {
  const sp = new THREE.ShapePath();
  for (const [op, a] of cmds) {
    if (op === 'moveTo') sp.moveTo(...a[0]); else if (op === 'lineTo') sp.lineTo(...a[0]); else if (op === 'curveTo') sp.bezierCurveTo(...a[0], ...a[1], ...a[2]);
    else if (op === 'qCurveTo') { // TrueType: pontos de controle seguidos têm um ponto implícito no meio
      for (let i = 0; i < a.length - 1; i++) { const c = a[i], n = i === a.length - 2 ? a[i + 1] : [(c[0] + a[i + 1][0]) / 2, (c[1] + a[i + 1][1]) / 2]; sp.quadraticCurveTo(...c, ...n); }
    }
  }
  const D = 0.3; guardar(ch, extrudar(sp.toShapes(false), D, 0.016, 9, 3).translate(0, 0, -D), 32);
}

// ---------- arquivo: tamanho do cabeçalho, cabeçalho em JSON, dados alinhados em 4 bytes
let fim = 0; const partes = [], info = {};
const por = (a) => { const o = fim; partes.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); fim += a.byteLength; const s = (4 - (fim % 4)) % 4; if (s) { partes.push(Buffer.alloc(s)); fim += s; } return [o, a.length]; };
for (const p of pecas) info[p.nome] = { max: +p.max.toFixed(5), pos: por(p.pos), nor: por(p.nor), idx: por(p.idx) };
let cab = Buffer.from(JSON.stringify(info)); cab = Buffer.concat([cab, Buffer.alloc((4 - (cab.length % 4)) % 4, 32)]);
const n = Buffer.alloc(4); n.writeUInt32LE(cab.length);
fs.writeFileSync(new URL('../public/scene/abertura.bin', aqui), Buffer.concat([n, cab, ...partes])); console.log((fim / 1024) | 0, 'KB');
