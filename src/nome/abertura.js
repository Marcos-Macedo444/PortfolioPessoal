// A abertura: partículas nascem em volta do nome, uma energia verde o envolve, ele se monta e pousa no site.
// Verde só enquanto se monta, que é a passagem de uma coisa para outra; ao virar letra, ela fica vermelha.
import * as X from 'three';
import * as S from './shaders.js';
import { letras as abrirLetras, ruido } from './pecas.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const liso = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const INI = 1.25, VARRE = 0.35, SUME = 0.38; // segundos: a primeira letra acende, o resto do nome acende, a abertura se apaga
export const SURGE = 2.45, FURO = SURGE - 0.75, TEXTOS = SURGE + 0.94, POUSO = SURGE + 1.42;

export async function createAbertura(ctx, dados) {
  const { renderer, quality, view } = ctx, { mobile } = quality, V4 = X.Vector4, V3 = X.Vector3, gl = renderer.getContext(), v = (value) => ({ value });
  const R3 = ruido(), { geos, areas } = abrirLetras(dados), uT = v(0), uRuido = v(R3), plano = new X.PlaneGeometry(1, 1);
  const cena = new X.Scene(), nomeCena = new X.Scene(), tela = new X.Scene(), cam = new X.PerspectiveCamera(30, 1, 0.1, 80); cam.position.z = 10;

  // ---------- letras e partículas
  const palavras = ctx.nome.palavras, letras = palavras.flatMap((w, i) => w.letras.map(([c, x], j) => { const m = new X.ShaderMaterial({ vertexShader: S.letraVert, fragmentShader: S.letraFrag, side: X.DoubleSide, uniforms: { uRuido, uT, uNasce: v(0), uPlano: v(0), uFase: v(((i * 7 + j) * 0.37) % 1) } }), o = new X.Mesh(geos[c], m); o.frustumCulled = false; o.matrixAutoUpdate = false; nomeCena.add(o); return { o, m, x, w: i, c }; }));
  const larg = Math.max(...palavras.map((p) => p.largura)); let ac = 0; const ate = letras.map((l) => (ac += areas[l.c].at(-1)?.[0] || 0)), Q = quality.particles < 60000 ? 8000 : mobile ? 14000 : 42000, alvo = new Float32Array(Q * 3), sem = new Float32Array(Q * 4);
  for (let i = 0; i < Q; i++) {
    const r = Math.random() * ac, l = letras[Math.max(0, ate.findIndex((s) => s >= r))], f = areas[l.c], z = Math.random() * f.at(-1)[0]; let lo = 0, hi = f.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (f[m][0] < z) lo = m + 1; else hi = m; }
    const t = f[lo]; let a = Math.random(), b = Math.random(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    alvo.set([l.x + t[1] + (t[3] - t[1]) * a + (t[5] - t[1]) * b, t[2] + (t[4] - t[2]) * a + (t[6] - t[2]) * b, l.w], i * 3); sem.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const fg = new X.InstancedBufferGeometry(); fg.index = plano.index; fg.setAttribute('position', plano.attributes.position); fg.setAttribute('aAlvo', new X.InstancedBufferAttribute(alvo, 3)); fg.setAttribute('aS', new X.InstancedBufferAttribute(sem, 4)); fg.instanceCount = Q;
  const fU = { uT, uPal: v([new V4(), new V4()]), uIni: v(INI), uVarre: v(VARRE), uPx: v(0.01), uLarg: v(larg), uAlto: v(0), uForca: v(0.34 * Math.min(2.4, Math.sqrt(42000 / Q))), uTela: v(new X.Vector2(1, 1)) };
  const fio = new X.Mesh(fg, new X.ShaderMaterial({ vertexShader: S.fioVert, fragmentShader: S.fioFrag, uniforms: fU, side: X.DoubleSide, blending: X.CustomBlending, blendSrc: X.OneFactor, blendDst: X.OneFactor, transparent: true, depthTest: false, depthWrite: false })); fio.frustumCulled = false; cena.add(fio);

  // ---------- telas de trabalho
  const tipo = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? X.HalfFloatType : X.UnsignedByteType, rt = (e) => new X.WebGLRenderTarget(4, 4, { depthBuffer: false, colorSpace: X.NoColorSpace, type: tipo, ...e });
  const F = rt(), N = rt({ depthBuffer: true, samples: 4 }), B = rt({ generateMipmaps: true, minFilter: X.LinearMipmapLinearFilter }), Z = rt(), quad = new X.Mesh(plano); quad.frustumCulled = false; tela.add(quad);
  const passe = (fragmentShader, uniforms, e) => new X.ShaderMaterial({ vertexShader: S.telaVert, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...e }), tex = { uF: v(F.texture), uN: v(N.texture) };
  const mL = passe(S.luzFrag, tex), mF = passe(S.fimFrag, { ...tex, uB: v(B.texture), uRuido, uT, uAsp: v(1), uAlfa: v(1), uSite: v(0), uVerde: v(0), uCaixa: v(new V3(1, 1, 0)) }, { transparent: true, premultipliedAlpha: true, blending: X.CustomBlending, blendSrc: X.OneFactor, blendDst: X.OneMinusSrcAlphaFactor });

  let t = 0, some = 0; const p3 = new V3(), s3 = new V3(), q = new X.Quaternion(), e = new X.Euler();
  function resize() {
    const w = renderer.domElement.width, h = renderer.domElement.height, f = Math.min(1, (mobile ? 1600 : 2560) / Math.max(w, h)) || 1, a = Math.max(4, w * f | 0), b = Math.max(4, h * f | 0);
    F.setSize(a, b); N.setSize(a, b); B.setSize(Math.max(4, a >> 2), Math.max(4, b >> 2)); cam.aspect = view.aspect; cam.updateProjectionMatrix(); fU.uPx.value = view.h / b;
  }
  function encenar() {
    const { w: VW, h: VH, aspect } = view, alto = aspect < 1.05, { rig, onde } = ctx.nome, junto = palavras[0].largura + palavras[1].largura + 0.34, T = alto ? VW * 0.84 / larg : Math.min(VW * 0.80 / junto, VH * 0.34);
    const vai = clamp((t - SURGE) / (POUSO - SURGE - 0.04)), anda = vai < 0.5 ? 4 * vai ** 3 : 1 - (2 - 2 * vai) ** 3 / 2, chapa = liso(POUSO - 0.5, POUSO - 0.04, t), respira = 1 + 0.03 * liso(INI, SURGE, t); uT.value = t; fU.uAlto.value = alto ? 1 : 0; fU.uTela.value.set(VW / 2, VH / 2);
    palavras.forEach((p, i) => fU.uPal.value[i].set(alto ? -p.largura * T / 2 * respira : (-junto / 2 + (i ? palavras[0].largura + 0.34 : 0)) * T * respira, (alto ? (i ? -0.86 : 0.14) * T : -0.32 * T) * respira, T * respira, 0));
    for (const l of letras) {
      const W = onde[l.w], f = 1 - W.w * 0.1, P = fU.uPal.value[l.w], sz = mix(P.z, W.z * f, anda), k = clamp((t - INI + 0.12 - (alto ? l.x / larg : l.w * 0.5 + l.x / larg * 0.5) * VARRE) / 0.85), U = l.m.uniforms;
      l.o.visible = k > 0; if (!l.o.visible) continue; U.uNasce.value = k; U.uPlano.value = chapa;
      l.o.matrix.compose(p3.set(mix(P.x, W.x * f, anda) + l.x * sz, mix(P.y, W.y * f, anda), mix(0, 10 * (1 - f), anda)), q.setFromEuler(e.set(0, 0.10 * Math.sin(Math.PI * vai) * (l.w ? -1 : 1), 0)), s3.set(sz, sz, sz * mix(0.55, 0.03, chapa))).premultiply(rig);
    }
    fio.visible = t < SURGE + 0.3; const U = mF.uniforms; U.uAsp.value = aspect; U.uAlfa.value = 1 - some * some * (3 - 2 * some); U.uSite.value = liso(SURGE, SURGE + 0.8, t); U.uVerde.value = liso(0.05, 0.9, t) * (1 - liso(INI + 0.55, SURGE + 0.1, t)); U.uCaixa.value.set((alto ? larg : junto) * T / 2 / VH, (alto ? 0.86 : 0.36) * T / VH, 0);
  }
  const cor = new X.Color(), pintar = (m, d, c = tela) => { if (m) quad.material = m; renderer.setRenderTarget(d); renderer.render(c, cam); };
  function tudo(d) { renderer.getClearColor(cor); renderer.setClearColor(0x000000, 0); pintar(null, F, cena); pintar(null, N, nomeCena); pintar(mL, B); const a = renderer.autoClear; renderer.autoClear = false; pintar(mF, d); renderer.autoClear = a; renderer.setRenderTarget(null); renderer.setClearColor(cor, 1); }
  const abertura = {
    viva: true, cobre: true, letras: 1, resize, get t() { return t; }, pular() { abertura.pulou = true; },
    passo(dt, congela, pronto) { t = congela ?? (abertura.pulou && pronto ? Math.max(t + dt, POUSO) : t + dt); if (!pronto) t = Math.min(t, SURGE - 0.03); abertura.cobre = t < SURGE; abertura.letras = t < POUSO ? 1 : 0; if (t >= POUSO) { some = clamp((t - POUSO) / SUME); if (some >= 1) abertura.viva = false; } },
    desenhar() { if (abertura.pulou && t >= POUSO) return; encenar(); tudo(null); },
    async aquecer() { resize(); t = INI + 0.5; encenar(); letras.forEach((l) => { l.o.visible = true; }); await Promise.all([renderer.compileAsync(cena, cam), renderer.compileAsync(nomeCena, cam)]); for (const m of [mL, mF]) { quad.material = m; await renderer.compileAsync(tela, cam); } tudo(Z); t = 0; },
    fim() { [plano, fg, R3, fio.material, mL, mF, F, N, B, Z, ...letras.map((l) => l.m), ...Object.values(geos)].forEach((x) => x.dispose()); },
  };
  return abertura;
}
