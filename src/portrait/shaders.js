// Tudo em espaço de tela sRGB, alfa pré-multiplicado.
const common = /* glsl */`
precision highp float;
uniform vec4 uImg;      // x0, yTopo, largura, altura da foto em z=0
uniform float uDepth;
uniform vec2 uRes;
uniform float uDpr, uGrainT, uReveal;
uniform vec2 uFoc;       // de onde a foto nasce
const vec3 CAM = vec3(0., 0., 10.);
// aproxima pontos ao longo do raio da câmera: em repouso a projeção é idêntica à foto
vec3 onRay(vec2 p, float z) { return CAM + (vec3(p, 0.) - CAM) * (1. - z * .1); }
vec3 photoIn(vec3 uvz, vec4 R, float D) { return onRay(vec2(R.x + uvz.x * R.z, R.y - uvz.y * R.w), uvz.z * D); }
vec3 photo(vec3 uvz) { return photoIn(uvz, uImg, uDepth); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { return sin(p.x * 9. + sin(p.y * 7.)) * sin(p.y * 11. + sin(p.x * 5. + 2.)) * .5 + .5; }
// 0..1: quanto a foto contínua já existe neste ponto (nasce do rosto para fora)
float revealAt(vec2 uv, vec2 foc, float k) {
  float d = length((uv - foc) * vec2(1.25, 1.)) * .62 + soft(uv) * .22;
  return smoothstep(0., .3, k * 1.35 - d);
}
float reveal(vec2 uv) { return revealAt(uv, uFoc, uReveal); }
`;
const grain = /* glsl */`
float grain() { return hash12(floor(gl_FragCoord.xy / max(1., uDpr * .8)) + uGrainT) - .5; }
float vign(vec2 sc) { vec2 d = (sc - .5) * vec2(1.05, 1.); return 1. - smoothstep(.32, .86, length(d)) * .62; }
`;

export const wallVert = common + /* glsl */`
uniform mat4 uRig; uniform vec3 uPS; uniform vec4 uWall; uniform vec2 uPan; // w,h do plano, z
varying vec2 vUv, vP;
void main() {
  vUv = uv + uPan;
  vec3 p = onRay(position.xy * uWall.xy, uWall.z);
  vec2 q = (position.xy * uWall.xy - uPS.xy) / uPS.z;
  vP = vec2((q.x - uImg.x) / uImg.z, (uImg.y - q.y) / uImg.w);
  gl_Position = projectionMatrix * viewMatrix * uRig * vec4(p, 1.);
}`;

export const wallFrag = common + grain + /* glsl */`
uniform sampler2D uBg, uPerson;
uniform float uBlur, uHero, uFade, uGlowA, uPlum; uniform vec4 uLight; uniform vec3 uGlow;
varying vec2 vUv, vP;
void main() {
  vec2 sc = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y;
  vec3 k = vec3(.5, .3, .2);
  // quatro toques em meio-texel suavizam os blocos de compressão da foto original
  float lod = 1.9 + uBlur * 2.6; vec2 o = exp2(lod) * vec2(.55, .73) / 1448.;
  float d = dot(textureLod(uBg, vUv + o, lod).rgb + textureLod(uBg, vUv - o, lod).rgb + textureLod(uBg, vUv + vec2(o.x, -o.y), lod).rgb + textureLod(uBg, vUv + vec2(-o.x, o.y), lod).rgb, k) * .25
    - dot(textureLod(uBg, vUv, 5.5).rgb, k);
  float relief = clamp(d * 30., -.7, .7);
  vec2 ld = (sc - uLight.xy) * vec2(asp, 1.) * uLight.z;
  float li = exp(-dot(ld, ld));
  vec3 hero = mix(vec3(.062, .012, .02), vec3(.36, .062, .085), li * uLight.w);
  hero += vec3(.16, .06, .04) * li * li * uLight.w;
  hero *= 1. + relief * (.5 + .5 * li);
  // sombra que a pessoa projeta na parede
  float sh = textureLod(uPerson, vec2(clamp(vP.x - .035, 0., 1.), 1. - clamp(vP.y - .03, 0., 1.)), 5.5).a;
  sh *= smoothstep(-.05, .06, vP.y) * smoothstep(-.02, .05, vP.x);
  hero *= 1. - .55 * sh * uReveal;
  // cenas das formas: vinho profundo com brilho atrás da figura
  vec2 g = (sc - uGlow.xy) * vec2(asp, 1.) / uGlow.z;
  float gl = exp(-dot(g, g));
  vec3 deep = mix(vec3(.066, .013, .022), vec3(.055, .012, .040), uPlum) + mix(vec3(.21, .036, .055), vec3(.21, .035, .135), uPlum) * gl * uGlowA;
  deep *= 1. + relief * .16;
  vec3 c = mix(deep, hero, uHero) * vign(sc) * uFade;
  c += grain() * .028;
  gl_FragColor = vec4(c, 1.);
}`;

export const nameVert = common + /* glsl */`
uniform mat4 uRig; uniform vec4 uWord[2]; uniform float uSplit;
attribute float aWord;
varying vec2 vUv, vP;
void main() {
  vUv = uv; vec4 W = uWord[int(aWord + .5)];
  vec2 p = W.xy + position.xy * W.z;
  p.x += (aWord * 2. - 1.) * uSplit;
  vP = vec2((p.x - uImg.x) / uImg.z, (uImg.y - p.y) / uImg.w);
  gl_Position = projectionMatrix * viewMatrix * uRig * vec4(onRay(p, W.w), 1.);
}`;

export const nameFrag = common + grain + /* glsl */`
uniform sampler2D uText, uPerson; uniform float uAlpha, uShade;
varying vec2 vUv, vP;
void main() {
  float a = texture2D(uText, vUv).a * uAlpha;
  if (a < .003) discard;
  // a cabeça projeta sombra nas letras: é o que prende o nome atrás dela
  float sh = textureLod(uPerson, vec2(clamp(vP.x, 0., 1.), 1. - clamp(vP.y - .012, 0., 1.)), 4.6).a;
  vec3 c = vec3(.969, .804, .725);
  c *= 1. - vec3(.62, .74, .74) * smoothstep(.08, .95, sh) * uShade * uReveal;
  c += grain() * .03;
  gl_FragColor = vec4(c * a, a);
}`;

export const personVert = common + /* glsl */`
uniform mat4 uMat; uniform sampler2D uDepthTex;
varying vec2 vUv;
void main() {
  vUv = position.xy; // u em 0..1.4, v de cima
  float d = textureLod(uDepthTex, vec2(min(vUv.x, 1.), 1. - vUv.y), 0.).r;
  gl_Position = projectionMatrix * viewMatrix * uMat * vec4(photo(vec3(vUv, d)), 1.);
}`;

export const personFrag = (taps) => common + grain + /* glsl */`
uniform sampler2D uPerson; uniform float uBlur, uDark, uFloor; uniform vec2 uLamp;
varying vec2 vUv;
// além da borda direita o ombro continua: espelho inclinado do próprio tecido
vec2 ext(vec2 uv) { float o = max(0., uv.x - 1.); return vec2(uv.x - 2. * o, clamp(1. - (uv.y - 1.5 * o), 0., 1.)); }
void main() {
  float rv = reveal(vUv);
  if (rv < .003) discard;
  vec4 c;
  if (uBlur < .02) c = textureLod(uPerson, ext(vUv), 0.);
  else {
    float lod = uBlur * 3.8, r = exp2(lod) / 1448. * .85;
    float an = hash12(gl_FragCoord.xy) * .6; c = vec4(0.);
    for (int i = 0; i < ${taps}; i++) {
      float f = float(i) + .5, t = f * 2.39996 + an, q = sqrt(f / ${taps}.) * 1.5;
      c += textureLod(uPerson, ext(vUv + vec2(cos(t), sin(t) * 1.333) * q * r), lod);
    }
    c /= ${taps}.;
  }
  if (c.a < .003) discard;
  vec2 sc = gl_FragCoord.xy / uRes;
  // contraluz vinho: separa cabelo e camiseta da parede
  float ab = textureLod(uPerson, ext(vUv + vec2(.0035, -.005)), 4.2).a;
  float rim = c.a * (1. - smoothstep(.30, .98, ab)) * step(vUv.x, 1.); rim *= rim;
  vec3 col = c.rgb;
  float l = dot(col, vec3(.35, .5, .15));
  col = col * (1.16 - .16 * l) + c.a * vec3(.012, .003, .005);
  col += rim * vec3(.21, .052, .048) * (1. - l);
  // luz quente que acompanha o ponteiro
  vec2 lp = (sc - uLamp) * vec2(uRes.x / uRes.y, 1.);
  col *= .93 + .24 * exp(-dot(lp, lp) * 5.);
  float fl = 1. - smoothstep(uFloor * .12, uFloor, sc.y);
  col = mix(col, vec3(.05, .011, .017) * c.a, fl * .86);
  col *= vign(sc) * uDark;
  col += grain() * .036 * c.a * (.55 + l);
  col = mix(col, col * vec3(1.12, .92, .86), uBlur);
  float edge = (1. - smoothstep(1.22, 1.38, vUv.x)) * mix(1., smoothstep(.55, .63, vUv.y - 1.5 * (vUv.x - 1.)), step(1., vUv.x)) * (1. - smoothstep(.90, .995, vUv.y));
  gl_FragColor = vec4(col, c.a) * rv * edge;
}`;

// ---------- o olhar. Medidas em pixels do recorte (650 x 276); as pálpebras são curvas tiradas da própria foto
export const olho = /* glsl */`
uniform sampler2D uOlho; uniform vec3 uGaze; uniform vec4 uOlhar; // olhar x, y e piscada; aparição, nitidez, luz x, y
vec3 foto(vec2 q) { return textureLod(uOlho, vec2(q.x / 650., 1. - q.y / 276.), uOlhar.y).rgb; }
float fio(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hash12(vec2(i, 3.)), hash12(vec2(i + 1., 3.)), f); }
vec3 olharCor(vec2 uv, float tempo) {
  vec2 q = uv * vec2(650., 276.); bool e = q.x < 332.;
  float c = e ? 187.500 : 476.855, h = e ? 60.500 : 67.745, t0 = (q.x - c) / h, t = clamp(t0, -1., 1.);
  float top = e ? ((((((-11.5019) * t + (-9.9362)) * t + (27.8963)) * t + (40.3611)) * t + (-10.0650)) * t + (120.1931)) : ((((((8.1637) * t + (-3.1748)) * t + (3.6663)) * t + (28.0366)) * t + (-12.1932)) * t + (123.9173));
  float bot = e ? ((((((6.5982) * t + (8.8827)) * t + (-1.4904)) * t + (-19.6755)) * t + (0.8505)) * t + (161.2240)) : ((((((9.0296) * t + (6.7294)) * t + (-15.1446)) * t + (-13.2279)) * t + (4.7852)) * t + (156.7040));
  float dentro = 1. - smoothstep(.97, 1.03, abs(t0));
  float b = clamp(uGaze.z + max(0., -uGaze.y) * .16 * (1. - uGaze.z), 0., 1.), fecha = top + (bot - top) * b;
  vec3 k = foto(q);
  if (b > .002) { // pálpebra fechando: pele lisa da própria pálpebra, sombreada, com a linha dos cílios embaixo
    float v = clamp((q.y - top) / max(1., fecha - top), 0., 1.), w = dentro * smoothstep(top - 8., top - 3., q.y) * smoothstep(0., .07, b) * (1. - smoothstep(fecha, fecha + 1.2, q.y));
    vec3 pal = textureLod(uOlho, vec2((c + (q.x - c) * .3) / 650., 1. - (e ? 113. : 112.) / 276.), 3.5).rgb * (1. - .30 * t * t) * (1.24 - .26 * pow(abs(v - .45) * 2., 2.) * b);
    float cil = exp(-pow(max(0., fecha - q.y - .6) / (2. + .5 * b), 2.));
    k = mix(k, mix(pal, vec3(.13, .05, .045), cil * .9), w);
  }
  float aberto = dentro * smoothstep(-.5, 1.1, q.y - fecha) * smoothstep(-1.4, 1.6, bot - q.y);
  // íris de verdade: desliza por baixo das pálpebras
  float R = e ? 25.6 : 26.6; vec2 ct = (e ? vec2(186.5, 140.) : vec2(473.5, 139.)) + uGaze.xy * vec2(e ? 17. : 18., -5.), d = q - ct;
  d.x *= 1. + abs(uGaze.x) * .09; float r = length(d) / R, a = atan(d.y, d.x), pup = .37 + .018 * sin(tempo * .9);
  float fib = fio(a * 21. + 90.) * .55 + fio(a * 47. + r * 3. + 200.) * .45;
  vec3 ir = mix(vec3(.34, .155, .075), vec3(.17, .066, .036), smoothstep(.45, .95, r)) * (.62 + .75 * fib);
  ir += vec3(.27, .118, .050) * smoothstep(.1, .9, d.y / R + .15) * (1. - smoothstep(.55, .92, r)) * .75; // a luz atravessa e acende embaixo
  ir *= 1. - .5 * (1. - smoothstep(pup, pup + .16, r)); ir = mix(vec3(.022, .008, .010), ir, smoothstep(pup - .03, pup + .045, r));
  ir = mix(ir, vec3(.045, .014, .014), smoothstep(.80, 1., r) * .9);
  vec3 olhoCor = mix(k, ir, 1. - smoothstep(.95, 1.055, r));
  olhoCor *= 1. - .60 * exp(-max(0., q.y - fecha) / 5.2); // sombra da pálpebra
  vec2 g = d - uGaze.xy * vec2(-6., 2.) - vec2(-7.5, -8.); g = abs(vec2(g.x + g.y * .12, g.y)) - vec2(3.4, 4.1);
  float luz = 1. - smoothstep(-.4, 1.3, max(g.x, g.y)); vec2 g2 = d - vec2(9.5, 9.); luz += .32 * exp(-dot(g2, g2) * .09);
  olhoCor = mix(olhoCor, vec3(.96, .95, .94), min(1., luz * .92) * step(r, 1.));
  olhoCor += .07 * exp(-pow(bot - q.y - 1.1, 2.) * .9); // umidade na borda
  float l = dot(k, vec3(.35, .5, .15));
  vec3 m = mix(vec3(.085, .012, .024), vec3(.60, .185, .155), smoothstep(.03, .46, l)); m = mix(m, vec3(1., .79, .675), smoothstep(.40, .86, l));
  m = mix(m, k * vec3(.96, .98, 1.02), .36);
  vec3 cor = mix(m, olhoCor * vec3(1.04, .96, .93), aberto);
  vec2 lp = (uv - uOlhar.zw) * vec2(1., .55); float lum = .62 + .56 * exp(-dot(lp, lp) * 5.5);
  return cor * mix(lum, 1., aberto * .55);
}
float olharAlfa(vec2 uv) {
  float n = soft(uv * vec2(3.2, 1.6)) * .06, x = uv.x + n - .03, y = uv.y + n - .03;
  float borda = smoothstep(.0, .15, x) * (1. - smoothstep(.80, .925, x)) * smoothstep(.0, .24, y) * (1. - smoothstep(.70, .98, y));
  float dist = min(length((uv - vec2(.287, .507)) * vec2(1., .5)), length((uv - vec2(.729, .504)) * vec2(1., .5)));
  return borda * smoothstep(0., .22, uOlhar.x * .75 - dist - n);
}
float relevo(vec2 uv) { vec2 n = uv - vec2(.5, .5); float nariz = exp(-pow((uv.x - .508) * 11., 2.)) * smoothstep(.1, 1., uv.y); return .5 * (1. - n.x * n.x * 4.) + nariz * .9 + .25 * exp(-pow((uv.y - .27) * 7., 2.)); }
`;
export const olhoVert = common + /* glsl */`
uniform mat4 uOlhoM; varying vec2 vUv;
` + olho.replace(/vec3 olharCor[\s\S]*?\n}\n/, '') + /* glsl */`
void main() { vUv = position.xy; gl_Position = projectionMatrix * viewMatrix * uOlhoM * vec4(vUv.x - .5, (.5 - vUv.y) * .4246, relevo(vUv) * .07, 1.); }`;
export const olhoFrag = common + grain + olho + /* glsl */`
uniform float uTime; varying vec2 vUv;
void main() {
  float a = olharAlfa(vUv); if (a < .004) discard;
  vec3 c = olharCor(vUv, uTime); c += grain() * .035;
  gl_FragColor = vec4(c * a, a);
}`;

export const pointVert = common + olho + /* glsl */`
attribute vec4 aCol, aSeed, aS1, aS2, aS3, aS4, aS5, aS7; attribute vec3 aName, aS6; // com os 2 que o three.js declara: 13 de 16
uniform sampler2D uFace;
vec3 face(vec2 uv) { vec4 t = texture2D(uFace, vec2(uv.x, 1. - uv.y)); return t.rgb / max(t.a, .3); }
// (o olhar já declara uOlho, uGaze e uOlhar)
uniform mat4 uMat, uOlhoM, uShape[5], uRig, uMat2;
uniform vec4 uImg2, uCab, uNo[11], uNoC[11], uZoom; // mapa: x, y, forma, escala de cada ponto; centro da forma; foco x, y, aumento, ponto do foco
uniform float uOla, uHot, uEyeS, uRaio, uRotulo; uniform vec2 uTomba;
uniform vec2 uFoc2; uniform float uReveal2, uDepth2, uCabR, uFlow, uStrand, uStreamA;
uniform vec4 uWord[2];
uniform int uA, uB;
uniform float uP, uStag, uAmp, uTime, uPx, uAlpha, uDustA, uRad, uFill;
uniform vec2 uView, uOffA, uOffB, uCam, uLock; uniform vec3 uPtr;
uniform vec4 uHel, uPlat, uCord; uniform vec2 uCordC; uniform float uHelP, uHelY; // parede dos projetos: x, y, largura, altura; plateia: base, degrau, largura, tamanho; cordão: direção, força, raio
varying vec4 vCol; varying float vSize;

// campo sem divergência (cada eixo só depende dos outros dois), duas oitavas com domínio torcido
vec3 curl(vec3 p) {
  vec3 a = vec3(sin(p.y * 1.1 + 1.3) + cos(p.z), sin(p.z * .9) + cos(p.x * 1.2 + .7), sin(p.x) + cos(p.y * 1.3 + 2.1));
  vec3 q = p * 2.3 + a.zxy * .9;
  return a * .5 + vec3(sin(q.y) + cos(q.z), sin(q.z) + cos(q.x), sin(q.x) + cos(q.y)) * .26;
}
vec3 rgb565(float w) { float c = mod(w, 65536.); return vec3(floor(c / 2048.), mod(floor(c / 32.), 64.), mod(c, 32.)) / vec3(31., 63., 31.); }
// altura da lâmina da chave (mesma conta de shapes.js): é ela que empurra os pinos
float blade(float x) {
  if (x > 1.55) return mix(.06, -.12, clamp((x - 1.55) / .17, 0., 1.));
  float k = (x - .05) / .34; if (k < -.5) return .2;
  float i = min(4., floor(k + .5)), c = i < .5 ? .12 : i < 1.5 ? .27 : i < 2.5 ? .08 : i < 3.5 ? .22 : .15;
  return mix(.21 - c, .18, smoothstep(.2, 1., abs(k - i) * 2.));
}
bool mini = false; // dentro do mapa a plateia é um grupo menor, já comemorando
void place(int k, out vec3 p, out vec4 c, out float s) {
  if (k == 0) {
    p = (uMat * vec4(photo(position), 1.)).xyz;
    float l = dot(aCol.rgb, vec3(.35, .5, .15));
    c = vec4(aCol.rgb * (1.32 - .3 * l) + vec3(.05, .013, .016) + aCol.a * vec3(.30, .085, .07) * (1. - l), .92 * (1. - smoothstep(.84, .99, position.y + (aSeed.x - .5) * .12)));
    s = mix(.0145, .0190, aSeed.y);
  } else if (k == 5) {
    vec4 W = uWord[int(aName.z + .5)];
    p = (uRig * vec4(onRay(W.xy + aName.xy * W.z, W.w), 1.)).xyz;
    c = vec4(vec3(.969, .804, .725) * mix(.82, 1.06, aSeed.y), .85); s = mix(.008, .0125, aSeed.x);
  } else if (k == 6) {
    vec3 r = aSeed.xyz * 2. - 1.;
    p = vec3(r.x * uView.x * .62, r.y * uView.y * .6, r.z * 3.4 - .4);
    c = vec4(.80, .36, .31, 0.); s = .012;
  } else if (k == 7) { // cabo de quatro fios trançados; uma ponta se abre
    float st = min(3., floor(aSeed.y * 4.)), t = aSeed.x * 2. - 1., len = uCab.w * .5;
    float an = (floor(aSeed.z * 18.) + fract(aSeed.z * 997.) * .22) / 18. * 6.28318; // fibras ao longo do fio
    float on = 1. - min(1., abs(st - uStrand)), wide = smoothstep(.15, 1., t);
    float R = uCabR * (1. + wide * wide * 1.5 + on * .16), ph = t * len / uCabR * .42 + st * 1.5708 + uFlow;
    vec2 n = vec2(cos(an), sin(an));
    vec3 q = vec3(t * len, vec2(cos(ph), sin(ph)) * R + n * uCabR * (.58 + on * .1));
    q.y += sin(t * 2.2 + uFlow * .35) * uCabR * .9;
    float ca = cos(uCab.z), sa = sin(uCab.z);
    p = vec3(uCab.xy + mat2(ca, sa, -sa, ca) * q.xy, q.z);
    vec3 w = st < 1. ? vec3(.80, .86, .81) : st < 2. ? vec3(.97, .80, .72) : st < 3. ? vec3(.95, .34, .20) : vec3(.80, .30, .58);
    float lit = .30 + .75 * max(0., n.x * .45 + n.y * .75 + .15), z = smoothstep(-2., 1.4, q.z / uCabR);
    float pu = fract(t * .5 - uTime * .16 + st * .25) - .5; pu = exp(-pu * pu * 420.); // sinal correndo no fio
    c = vec4(w * lit * mix(.35, 1.1, z) * mix(.42, 1.25, on) + w * pu * .55, mix(.35, .95, z));
    s = mix(.0105, .0165, fract(aSeed.y * 91.)) * (1. + pu * .5);
  } else if (k == 8) { // corredor de portais de luz por trás das telas dos projetos
    float t = aSeed.x, an = aSeed.z * 6.283, zf, qd = 0., pu; vec2 b; vec3 w;
    if (t < .74) { // molduras
      zf = fract((floor(aSeed.y * 6.) + uTime * .10 + uHelP * 4.) / 6.); float L = aSeed.z * 4., f = fract(L) * 2. - 1.;
      b = L < 1. ? vec2(f, 1.) : L < 2. ? vec2(1., f) : L < 3. ? vec2(f, -1.) : vec2(-1., f);
      pu = fract(L * .25 - uTime * .10 + floor(aSeed.y * 6.) * .37) - .5; pu = exp(-pu * pu * 420.); w = mix(vec3(.62, .12, .18), vec3(.97, .74, .63), fract(aSeed.y * 6.) * .5 + .1);
    } else { // trilhos e faíscas correndo para o fundo
      zf = fract(aSeed.y - uTime * .06); float r = fract(aSeed.x * 311.); b = r < .5 ? vec2(r < .25 ? 1. : -1., fract(r * 8.) < .5 ? 1. : -1.) : (vec2(fract(aSeed.x * 911.), fract(aSeed.x * 577.)) * 2. - 1.) * 1.25;
      pu = fract(zf * 1.5 + uTime * .5 + r) - .5; pu = exp(-pu * pu * 200.); w = vec3(.95, .50, .36);
    }
    float z = -zf * 11., cy = cos(uHelY), sy = sin(uHelY);
    b = b * uHel.zw * .5 * 1.12 + (vec2(fract(aSeed.x * 733.), fract(aSeed.y * 613.)) - .5) * .012;
    p = vec3(uHel.x + b.x * cy + z * sy, uHel.y + b.y, z * cy - b.x * sy - .25);
    float brilha = smoothstep(0., .06, zf) * (1. - smoothstep(.55, 1., zf));
    c = vec4(w * mix(1.05, .45, zf) + vec3(.9, .62, .5) * pu, uStreamA * brilha * mix(.8, 1., pu)); s = mix(.0095, .0160, fract(aSeed.x * 97.)) * (1. + pu * .7 + zf * .8);
  } else if (k == 13) { // a plateia: 126 pessoas de costas, em nove fileiras
    float w = aSeed.x * (mini ? 18. : 126.), id = floor(w), h = fract(w); if (mini) id = floor(id / 6.) * 14. + 4. + mod(id, 6.); float row = floor(id / 14.), col = id - row * 14.;
    float j = fract(sin(id * 12.99) * 437.5), a1 = aSeed.y * 6.28318, cz = aSeed.z * 2. - 1., sz = sqrt(1. - cz * cz);
    vec3 n = vec3(cos(a1) * sz, cz, sin(a1) * sz), b;
    float ola = uOla * smoothstep(0., .5, uOla * 1.5 - (row / 9. * .5 + abs(col - 6.5) / 14. * .5)); if (mini) ola = step(.3, j) * (.75 + .25 * sin(uTime * 2. + id)); // começa no meio da frente e se espalha
    float bat = fract(uTime * 1.75 + j * .55 + mod(id, 5.) * .11), pulo = bat < .74 ? 4. * (bat / .74) * (1. - bat / .74) : 0.; // salta com peso, encosta no chão e sai de novo
    if (h < .4) b = n * vec3(.125, .155, .135) + vec3((j - .5) * .05 + sin(uTime * .7 + id * 3.) * .012, .47 + (j - .5) * .07, 0.);
    else if (h > .78) { // braços: junto do corpo, ou para o alto quando a plateia comemora
      float sd = n.x < 0. ? -1. : 1., al = fract(aSeed.z * 17.), sw = sin(uTime * 6.6 + id * 1.7) * .11;
      b = mix(vec3(sd * (.25 + .05 * al), .24 - al * .22, .02), vec3(sd * (.24 + .10 * al) + sw * al, .22 + al * (.60 + .20 * pulo), -.02), ola) + n * vec3(.045, .045, .045);
    } else b = vec3(n.x, abs(n.y), n.z) * vec3(.29, .30, .15) * vec3(1., n.y < 0. ? .35 : 1., 1.) + vec3(0., n.y < -.4 ? -.12 : 0., 0.);
    float z = 3.1 - row * .56;
    p = vec3((col - 6.5 + mod(row, 2.) * .5 + (j - .5) * .24) * uPlat.z, uPlat.x + row * uPlat.y + ola * pulo * (mini ? .10 : .15 + .15 * fract(j * 7.3)), z) + b * uPlat.w;
    float rim = pow(1. - abs(n.z), 1.6) * .55 + max(0., n.y) * .55, far = row / 8.;
    c = vec4(mix(vec3(.19, .03, .05), vec3(.98, .56, .42), clamp(rim * mix(.55, 1.05, far) + ola * rim * (.25 + .3 * pulo), 0., 1.)), mix(.62, .85, far)); s = mix(.0125, .0175, aSeed.y);
  } else if (k == 11) { // os olhos: as partículas usam a mesma cor da imagem que nasce delas
    p = (uOlhoM * vec4(aS6.x - .5, (.5 - aS6.y) * .4246, relevo(aS6.xy) * .07 + (aSeed.z - .5) * .012, 1.)).xyz;
    vec3 m = olharCor(aS6.xy, uTime); vec2 e = abs(aS6.xy - vec2(.49, .5)) * 2.; float bd = max(smoothstep(.55, 1.02, e.x), smoothstep(.45, 1., e.y));
    c = vec4(m, .95 * step(bd * 1.12 - .06, aSeed.x) * (1. - bd * .5) * (1. - olharAlfa(aS6.xy))); s = uEyeS * mix(.85, 1.25, aSeed.y); p += curl(vec3(aS6.xy * 6., uTime * .15)) * bd * bd * .10;
  } else if (k == 10) { // camisa roxa
    p = (uMat2 * vec4(photoIn(aS5.xyz, uImg2, uDepth2), 1.)).xyz;
    vec3 k5 = face(aS5.xy); float l = dot(k5, vec3(.35, .5, .15));
    c = vec4(k5 * (1.3 - .3 * l) + vec3(.04, .01, .03) + aS5.w * vec3(.30, .07, .20) * (1. - l), .92 * (1. - smoothstep(.72, .92, aS5.y + (aSeed.x - .5) * .12)));
    s = mix(.0135, .0180, aSeed.y);
  } else {
    vec4 o = k == 1 ? aS1 : k == 2 ? aS2 : k == 3 ? aS3 : k == 9 ? aS4 : aS7; vec3 v = o.xyz;
    mat4 M = k == 1 ? uShape[0] : k == 2 ? uShape[1] : k == 3 ? uShape[2] : k == 9 ? uShape[3] : uShape[4];
    vec3 col = rgb565(o.w); float part = floor(o.w / 65536.), glow = 0.;
    if (k == 1) { // fechadura: a chave empurra os pinos; alinhados, o tambor gira
      float kx = -(1. - uLock.x) * 2.35, turn = 0.;
      if (part > 9.) {
        float g = floor(part / 10.), i = part - g * 10., px = .02 + i * .34, cut = i < .5 ? .12 : i < 1.5 ? .27 : i < 2.5 ? .08 : i < 3.5 ? .22 : .15;
        float up = blade(px + .03 - kx) - (.21 - cut);
        if (g < 2.5) v.y += up; else v.y = 1.15 - (1.15 - v.y) * (.46 - up) / .46;
        turn = g < 1.5 ? 1. : 0.; glow = uLock.x * uLock.x * uLock.x * .25;
      } else if (part > .5) { if (part < 1.5) v.x += kx; turn = 1.; }
      float an = turn * uLock.y * 1.45, ca = cos(an), sa = sin(an); v.yz = mat2(ca, sa, -sa, ca) * v.yz;
      float f = v.x - mix(-1.2, 2.4, uLock.y); glow += exp(-f * f * 7.) * sin(uLock.y * 3.14159) * .9; // clarão que corre quando destrava
    } else if (k == 12 && part > 2.) glow = part > 19. ? exp(-pow(fract((part - 20.) / 99. - uTime * .45) - .5, 2.) * 90.) * .9 : (step(.35, fract(uTime * (.4 + part * .13) + part * .37)) - .5) * .9;
    p = (M * vec4(v, 1.)).xyz;
    float z = (p.z - M[3].z) / uRad; // -1 fundo, 1 frente
    c = vec4(col * mix(.36, 1.22, smoothstep(-.8, .5, z)) * (1. + glow) + vec3(.5, .3, .2) * max(0., glow), mix(.5, .95, smoothstep(-.9, .4, z)));
    s = mix(.0115, .0175, aSeed.y);
  }
}
// 14 = o mapa. Cada partícula cuida de um ponto da história (ou da linha que liga todos) e a câmera se afasta ou mergulha
void put(int k, out vec3 p, out vec4 c, out float s) {
  bool m = k == 14; float h = m ? fract(aSeed.x * 173.31 + aSeed.y * 91.7 + aSeed.z * 37.3) * 1.16 : 0.; int i = min(10, int(h * 11.));
  mini = m && i == 8;
  if (h < 1.) place(m ? int(uNo[i].z) : k, p, c, s);
  if (!m) return;
  if (h < 1.) {
    vec4 N = uNo[i]; if (i == 8) p.y += (2.4 - p.z) * .30; // a plateia vista um pouco de cima
    p = vec3(N.xy, 0.) + (p - uNoC[i].xyz) * N.w; s *= sqrt(N.w * uZoom.z) * uNoC[i].w;
    float q = 1. - min(1., abs(uHot - float(i))); c.rgb *= 1. + .7 * q; p.z += q * .25;
  } else {
    float w = aSeed.x * 10., j = min(9., floor(w)), f = w - j; vec2 A = uNo[int(j)].xy, B = uNo[int(j) + 1].xy; float an = aSeed.z * 6.283, r = .014 * sqrt(aSeed.y);
    p = vec3(mix(A, B, f) + vec2(cos(an), sin(an)) * r, 0.);
    float pu = fract((j + f) * .1 - uTime * .09) - .5; pu = exp(-pu * pu * 900.); // a luz percorre a história inteira
    float len = length(B - A), cai = step(.5, abs(A.y - B.y) / len), da = f * len, db = len - da; // na vertical, desvia do nome escrito embaixo
    if (A.y > B.y) da -= cai * uRotulo; else db -= cai * uRotulo;
    float livre = smoothstep(uRaio * 1.05, uRaio * 1.05 + .06, min(da, db));
    c = vec4(mix(vec3(.80, .34, .28), vec3(1., .92, .84), pu), livre * clamp(len / (uRaio * 5.), .35, 1.) * mix(.5, 1., pu)); s = mix(.0065, .0095, aSeed.y) * (1. + pu * 1.6) * pow(uZoom.z, .4);
  }
  p = vec3(uZoom.xy, 0.) + (p - vec3(uNo[int(uZoom.w)].xy, 0.)) * uZoom.z; p.z += dot(p.xy, uTomba);
}
void main() {
  vec3 p; vec4 c; float s, fly = 0.;
  if (aSeed.w > .5) { // poeira em suspensão, sempre presente
    vec3 r = aSeed.xyz * 2. - 1.;
    p = vec3(r.x * uView.x * .6, r.y * uView.y * .6, r.z * 2.6 + 1.6);
    p += curl(p * .5 + uTime * .06) * .5; p.xy -= uCam * uView * (.45 + .5 * aSeed.z); p.x = mod(p.x + uView.x * .6, uView.x * 1.2) - uView.x * .6; p.y = mod(p.y + uTime * .03 + uView.y * .6, uView.y * 1.2) - uView.y * .6;
    p = (uRig * vec4(p, 1.)).xyz;
    c = vec4(.97, .64, .52, uDustA * (.35 + .65 * aSeed.x) * (.6 + .4 * sin(uTime * .7 + aSeed.y * 40.))); s = mix(.010, .022, aSeed.z);
  } else {
    vec3 a, b; vec4 ca, cb; float sa, sb;
    put(uA, a, ca, sa);
    vec2 a0 = a.xy; a.xy += uOffA;
    if (uP <= 0.) { p = a; c = ca; s = sa; }
    else {
      put(uB, b, cb, sb); b.xy += uOffB;
      float sp = uA == 5 ? .5 + a0.x / uView.x : (uCord.x != 0. ? .5 - a0.x / uView.x * uCord.x : .5 + a0.y / uView.y * (uCord.y == 0. ? -1. : -uCord.y));
      float del = clamp(mix(aSeed.x, sp + soft(a0 * .3) * .3 - .15, .62), 0., 1.) * uStag;
      float q = clamp((uP - del) / (1. - uStag), 0., 1.);
      q = q * q * q * (q * (q * 6. - 15.) + 10.);
      fly = 4. * q * (1. - q);
      p = mix(a, b, q); c = mix(ca, cb, smoothstep(.25, .9, q)); s = mix(sa, sb, q);
      // redemoinho em torno do eixo do percurso + mergulho em direção à câmera
      vec3 mid = (a + b) * .5; float an = fly * (aSeed.y - .35) * 1.5 * uAmp; vec2 r = p.xz - mid.xz;
      p.xz = mid.xz + mat2(cos(an), sin(an), -sin(an), cos(an)) * r;
      p.z += fly * (aSeed.z * aSeed.z * 3.2 - .7) * uAmp;
      // no meio do caminho tudo passa por um cordão torcido, na direção em que o site está andando
      if (uCord.z > 0.) {
        float k = smoothstep(.1, .95, fly) * uCord.z * (1. - smoothstep(.82, 1., aSeed.z)), st = floor(aSeed.y * 4.); vec2 D = uCord.xy, N = vec2(-D.y, D.x), e = p.xy - uCordC;
        float al = dot(e, D); al = mix(al, al * .5 + (fract(aSeed.x * 7.) - .5) * dot(abs(D), uView) * 1.15, k);
        float ph = al * 1.7 + st * 1.5708 + uP * 7., an = aSeed.z * 50., r = uCord.w * (1. + .5 * sin(al * .9 + uP * 3.));
        vec2 q2 = vec2(cos(ph), sin(ph)) * r + vec2(cos(an), sin(an)) * r * .42;
        p.xy = uCordC + D * al + N * mix(dot(e, N), q2.x, k); p.z = mix(p.z, q2.y, k);
        vec3 w = st < 1. ? vec3(.80, .86, .81) : st < 2. ? vec3(.97, .80, .72) : st < 3. ? vec3(.95, .34, .20) : vec3(.80, .30, .58);
        c.rgb = mix(c.rgb, w * (.45 + .65 * max(0., cos(an - .8))) * (.75 + .35 * sin(ph)), k * .8);
      }
    }
    vec3 f = curl(p * .62 + vec3(0., uTime * .10, uTime * .05));
    p += f * (fly * uAmp * (1. - .72 * uCord.z) * (.55 + .75 * aSeed.z) + .012 * (1. - uReveal) * (uA == 8 && uP <= 0. ? .12 : 1.));
    p += curl(p * 2.7 + 5.) * fly * .10;
    vec2 d = p.xy - uPtr.xy; float g = exp(-dot(d, d) * 5.) * uPtr.z;
    p.xy += d * g * .55; p.z += g * .25;
    p.xy += vec2(-d.y, d.x) * g * .61;
    c.rgb = mix(c.rgb, vec3(1., .56, .40), min(.7, g)); c.rgb = mix(c.rgb, vec3(.14, 1., .51), min(1., fly * .85)); // verde só no caminho entre uma forma e outra
    c.a *= uAlpha;
    if (uA == 0) c.a *= 1. - reveal(position.xy);
    else if (uB == 0) c.a *= 1. - reveal(position.xy) * uP;
    if (uA == 10) c.a *= 1. - revealAt(aS5.xy, uFoc2, uReveal2);
    else if (uB == 10) c.a *= 1. - revealAt(aS5.xy, uFoc2, uReveal2) * uP;
  }
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float px = uPx * 10. / max(.5, -mv.z);
  float sz = s * uFill * px * (1. + fly * .35);
  float coc = max(0., abs(p.z - .4) - 1.3) * .0085 * px; // fora de foco: maior e mais tênue
  float full = sqrt(sz * sz + coc * coc), mn = 1.6;
  c.a *= clamp(sz * sz / (full * full) * 1.25, .05, 1.);
  c.a *= full < mn ? (full * full) / (mn * mn) : 1.;
  full = clamp(full, mn, 9. * uDpr);
  vCol = c; vSize = full + 1.;
  gl_PointSize = vSize;
  if (c.a < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;

export const pointFrag = /* glsl */`
precision highp float;
varying vec4 vCol; varying float vSize;
void main() {
  float d = length(gl_PointCoord - .5) * vSize;
  float r = vSize * .5;
  float a = (1. - smoothstep(max(0., r - 1.6 - r * .25), r, d)) * vCol.a;
  if (a < .004) discard;
  gl_FragColor = vec4(vCol.rgb * a, a * .86); // quase "over": acende sem estourar
}`;
