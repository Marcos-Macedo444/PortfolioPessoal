// Monta os atributos das partículas em etapas. Roda no Worker; sem Worker, roda aqui mesmo em fatias.
import { lockShape, networkShape, trophyShape, terminalShape, rackShape } from '../shapes.js';
import { mulberry, samplePortrait, sampleEyes, order, match, pack } from './sample.js';
import { sampleText } from './text.js';

export const DUST = 420;

// Cada yield devolve atributos prontos ({ nome: vetor }) ou nada, só uma pausa.
export function* buildCloud({ n, person, depth, text, grid, hero, eyes }, getMasks) {
  const rnd = mulberry(7), near = (key) => order(n, (i) => key(i) + (rnd() - 0.5) * 0.22);
  if (hero) { // segunda foto: chega depois, pareada com o primeiro retrato
    const f = samplePortrait(person, depth, n, rnd, grid, [0.43, 0.2]);
    yield;
    const o = near((i) => f.position[i * 3 + 1]), d = near((i) => hero[i * 3 + 1]);
    const q = new Float32Array(n * 4); // posição e, no quarto valor, o contorno
    for (let i = 0; i < n; i++) { q[i * 4] = f.position[i * 3]; q[i * 4 + 1] = f.position[i * 3 + 1]; q[i * 4 + 2] = f.position[i * 3 + 2]; q[i * 4 + 3] = f.color[i * 4 + 3] / 255; }
    const aS5 = match(q, 4, o, d);
    yield { aS5 };
    // olhos: cada ponto vem da parte do rosto que está na mesma altura e no mesmo lado
    const y = sampleEyes(eyes, n, rnd);
    yield;
    const ox = near((i) => y.position[i * 3] * 0.6 + y.position[i * 3 + 1] * 0.4), dx = near((i) => aS5[i * 4] * 0.6 + aS5[i * 4 + 1] * 0.4);
    yield { aS6: match(y.position, 3, ox, dx) };
    return;
  }
  const f = samplePortrait(person, depth, n, rnd);
  yield;
  // embaralha para o corte da poeira (primeiros DUST) não abrir um buraco no cabelo
  const sf = order(n, () => rnd()), id = Uint32Array.from({ length: n }, (_, i) => i);
  const pos = match(f.position, 3, sf, id), col = match(f.color, 4, sf, id);
  yield;
  // pareamento coerente: vizinhos viajam juntos em fitas, sem cruzar a tela inteira
  const byX = near((i) => pos[i * 3]), byY = near((i) => pos[i * 3 + 1]);
  yield;
  const nm = sampleText(text, n, rnd), w0 = text.words[0].width, wsum = w0 + text.words[1].width;
  const aName = match(nm, 3, near((i) => (nm[i * 3] + nm[i * 3 + 2] * w0) / wsum), byX);
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { seed[i * 4] = rnd(); seed[i * 4 + 1] = rnd(); seed[i * 4 + 2] = rnd(); seed[i * 4 + 3] = i < DUST ? 1 : 0; }
  yield { position: pos, aCol: col, aName, aSeed: seed };
  const masks = getMasks();
  for (const [k, fn] of Object.entries({ 1: lockShape, 2: networkShape, 3: trophyShape, 4: terminalShape, 7: rackShape })) {
    const s = fn(n, masks[k - 1]), q = pack(s);
    yield;
    yield { [`aS${k}`]: match(q, 4, near((i) => 0.5 - s.position[i * 3 + 1] / 3.4), byY) };
  }
}
// Desenhos que precisam de canvas e das fontes do sistema: sempre na página, nunca no Worker
export const shapeMasks = () => [null, null, trophyShape(0)];
