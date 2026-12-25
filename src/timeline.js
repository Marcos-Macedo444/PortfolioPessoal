// Linha do tempo única do site. Função pura: posição do scroll -> estado de todas as cenas.
// O site é um mapa: cada cena mora num ponto dele e a câmera viaja entre elas. Desce, anda para a direita, sobe e volta a descer.
export const PROJECT_COUNT = 5;

// Quantas alturas de tela a pessoa rola por unidade: no celular o mesmo percurso pede bem menos dedo
const TOQUE = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
export const SCROLL = TOQUE ? 0.62 : 1;
// No toque os projetos ficam mais espaçados, para um arrasto trocar um de cada vez; D empurra tudo que vem depois deles
const PSTEP = TOQUE ? 0.7 : 0.5, FSTEP = 0.5, D = TOQUE ? 0.8 : 0;
export const TOTAL = 17.8 + D;

// [cena, chega, termina, x, y do mapa (em telas; y para cima)]
const MAPA = [
  ['inicio', 0, 0.1, 0, 0], ['manifesto', 1.2, 1.35, 0, -1],
  ['chave', 2.7, 3, 0, -2], ['terminal', 3.9, 4.05, 1, -2], ['estagio', 4.9, 5.05, 2, -2], ['tecnico', 5.9, 6.05, 3, -2],
  ['sobre', 7, 7.15, 4, -2], ['frentes', 8.1, 8.1 + 3 * FSTEP, 4, -1], ['projetos', 10.7, 10.7 + 4 * PSTEP, 4, 0],
  ['pitch', 13.8 + D, 13.95 + D, 4, 1], ['trofeu', 14.9 + D, 15.05 + D, 5, 1], ['mapa', 16.2 + D, 16.45 + D, 5, 0], ['contato', 17.8 + D, 17.8 + D, 5, -1],
];
export const STOPS = Object.fromEntries(MAPA.map((c) => [c[0], c[1]]));
export const projectStop = (i) => STOPS.projetos + i * PSTEP;
// Tudo em que vale a pena parar: usado para assentar a rolagem no celular
export const RESTS = MAPA.flatMap(([id, a, b]) => id === 'projetos' ? [0, 1, 2, 3, 4].map((i) => [projectStop(i), projectStop(i)]) : id === 'frentes' ? [0, 1, 2, 3].map((i) => [a + i * FSTEP, a + i * FSTEP]) : [[a, b]]);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
// Posição em degraus: cada item "encaixa" e descansa antes de o próximo chegar
const steps = (first, step, count, rest, u) => {
  const g = clamp((u - first) / step, 0, count - 1), i = Math.min(count - 2, Math.floor(g));
  return i + smooth(rest, 1 - rest, g - i);
};

// Ordem em que as partículas mudam de forma (códigos de portrait/shaders.js) e a cena onde cada forma mora
export const SEQ = [0, 1, 9, 2, 12, 10, 7, 8, 13, 3, 14, 11];
export const HOME = ['manifesto', 'chave', 'terminal', 'estagio', 'tecnico', 'sobre', 'frentes', 'projetos', 'pitch', 'trofeu', 'mapa', 'contato'];

const MORPH = MAPA.slice(1, -3).map((c, i) => [c[2] + 0.04, MAPA[i + 2][1] - 0.06]).concat([[15.1 + D, 15.75 + D], [16.95 + D, 17.5 + D]]);
const IDX = Object.fromEntries(MAPA.map((c, i) => [c[0], i]));

export function stateAt(u) {
  let x = 0, y = 0, k = 0, t = 0;
  for (let i = 0; i < MAPA.length - 1; i++) {
    const a = MAPA[i], b = MAPA[i + 1];
    if (u > a[2]) { k = i; t = smoother(a[2], b[0] === 'contato' ? 17.4 + D : b[1] - 0.08, u); x = a[3] + (b[3] - a[3]) * t; y = a[4] + (b[4] - a[4]) * t; }
  }
  const at = (id) => { const c = MAPA[IDX[id]]; return { dx: c[3] - x, dy: c[4] - y }; };
  const scenes = {};
  MAPA.forEach((c, i) => {
    const d = i === k ? t : i === k + 1 ? 1 - t : 1;
    scenes[c[0]] = { p: 1 - smooth(0.1, 0.62, d), saindo: u > c[2], ...at(c[0]) };
  });
  const A = MAPA[k], B = MAPA[k + 1], frente = steps(STOPS.frentes, FSTEP, 4, 0.2, u), galleryPos = steps(STOPS.projetos, PSTEP, PROJECT_COUNT, 0.16, u);
  return {
    u, scenes, at,
    cam: { x, y: y + frente * 0.22 + galleryPos * 0.4 },
    dir: [Math.sign(B[3] - A[3]), Math.sign(B[4] - A[4])],
    heroText: 1 - smooth(0.1, 0.55, u),            // 1 = nome do hero visível
    recede: smooth(0.12, 0.95, u),                 // retrato recua e desfoca
    photo: 1 - smooth(1.4, 1.9, u),                // foto contínua -> só partículas
    morph: MORPH.reduce((s, [a, b]) => s + smooth(a, b, u), 0),
    trava: smooth(2.0, 2.62, u), giro: smooth(2.7, 3.06, u), // a chave entra na fechadura; o tambor gira
    leitura: clamp((u - 0.62) / 0.55),             // palavras do manifesto que já acenderam
    trilho: smooth(2.1, 2.6, u) * (1 - smooth(6.1, 6.6, u)),
    roxa: smooth(6.45, 6.95, u) * (1 - smooth(7.2, 7.75, u)),
    palestra: smooth(13.2 + D, 13.7 + D, u) * (1 - smooth(14.05 + D, 14.65 + D, u)),
    frente, galleryPos,
    gallery: smooth(9.75, 10.6, u) * (1 - smooth(12.8 + D, 13.55 + D, u)), // presença dos portões dos projetos
    // o mapa: a câmera se afasta do troféu até caber a história inteira e depois mergulha nos olhos
    recuo: smooth(15.15 + D, 16.15 + D, u), mergulho: smooth(16.5 + D, 17.5 + D, u),
    mapa: smooth(15.8 + D, 16.15 + D, u) * (1 - smooth(16.5 + D, 16.7 + D, u)),
    festa: smooth(13.15 + D, 13.55 + D, u) * (1 - smooth(14.6 + D, 14.85 + D, u)), // a plateia já está pulando quando a cena chega
    olhar: smooth(17.32 + D, 17.7 + D, u),                 // partículas -> olhos de verdade
    contato: smooth(17.35 + D, 17.7 + D, u),
  };
}
