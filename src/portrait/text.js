// Nome em textura nítida (duas linhas num atlas) + pontos amostrados do mesmo desenho.
// Medidas em "em": x a partir do início da palavra, y a partir da linha de base.
export const WORDS = ['Marcos', 'Macêdo'];
const FONT = (px) => `600 ${px}px "Familjen Grotesk Variable"`;

export async function buildText(THREE, mobile, maxAniso) {
  await document.fonts.load(FONT(200), WORDS.join('')).catch(() => {});
  const W = mobile ? 1024 : 2048, pad = W * 0.02;
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d', { willReadFrequently: true });
  const track = -0.035;
  g.font = FONT(200);
  g.letterSpacing = `${200 * track}px`;
  const em200 = Math.max(...WORDS.map((w) => g.measureText(w).width)) / 200;
  const px = (W - pad * 2) / em200;
  const up = 0.86, down = 0.12, row = Math.ceil(px * (up + down) + pad * 2);
  cv.width = W; cv.height = row * 2;
  g.font = FONT(px); g.letterSpacing = `${px * track}px`; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const words = WORDS.map((w, i) => {
    const base = row * i + pad + px * up;
    const m = g.measureText(w), left = m.actualBoundingBoxLeft;
    g.fillText(w, pad + left, base);
    const width = left + m.actualBoundingBoxRight;
    return {
      width: width / px, base, // largura óptica em em
      letras: [...w].map((c, k) => [c, (left + g.measureText(w.slice(0, k + 1)).width - g.measureText(c).width) / px]), // onde cada letra começa, para a abertura em 3D
      // retângulo em em: x0,y0,x1,y1 e uv correspondentes
      rect: [-pad / px, -(row * (i + 1) - base) / px, (width + pad) / px, (base - row * i) / px],
      uv: [0, 1 - (row * (i + 1)) / cv.height, (width + pad * 2) / W, 1 - (row * i) / cv.height],
    };
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(4, maxAniso);
  const img = g.getImageData(0, 0, W, cv.height).data;

  return { tex, words, data: { img, W, H: cv.height, row, pad, px, step: mobile ? 1 : 2, words: words.map(({ width, base }) => ({ width, base })) } };
}

// n pontos dentro das letras: x, y em em; z = qual palavra
export function sampleText({ img, W, H, row, pad, px, step, words }, n, rnd) {
  const list = [];
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (img[(y * W + x) * 4 + 3] > 140) list.push(y * W + x);
  const out = new Float32Array(n * 3), k = list.length / n;
  for (let i = 0; i < n; i++) {
    const p = list[Math.min(list.length - 1, ((i + rnd()) * k) | 0)] ?? 0;
    const y = (p / W) | 0, x = p - y * W, w = y >= row ? 1 : 0;
    out[i * 3] = (x + rnd() * step - pad) / px;
    out[i * 3 + 1] = (words[w].base - y - rnd() * step) / px;
    out[i * 3 + 2] = w;
  }
  return out;
}
