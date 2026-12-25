// Os desenhos da abertura: as partículas que montam o nome, a energia verde, as letras e a imagem final.
const relevo3 = /* glsl */`precision highp sampler3D; uniform sampler3D uRuido; float nz(vec3 p) { return texture(uRuido, p).r; }`;
const sorteio = /* glsl */`float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`;
const curva = /* glsl */`vec3 curva(vec3 p) { vec3 a = vec3(sin(p.y * 1.1 + 1.3) + cos(p.z), sin(p.z * .9) + cos(p.x * 1.2 + .7), sin(p.x) + cos(p.y * 1.3 + 2.1)), q = p * 2.3 + a.zxy * .9; return a * .5 + vec3(sin(q.y) + cos(q.z), sin(q.z) + cos(q.x), sin(q.x) + cos(q.y)) * .26; }`;
export const telaVert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }`;

// ---------- as partículas: nascem em volta do nome e se juntam nele. Verdes no caminho, vermelhas ao virar letra
export const fioVert = /* glsl */`
attribute vec3 aAlvo; attribute vec4 aS; uniform vec4 uPal[2]; uniform float uT, uIni, uVarre, uPx, uLarg, uAlto, uForca; uniform vec2 uTela; varying vec2 vQ; varying vec4 vC; ${curva}
vec3 onde(float t, out float q) {
  vec4 W = uPal[int(aAlvo.z + .5)]; vec3 b = vec3(W.xy + aAlvo.xy * W.z, 0.), eixo = vec3(b.x, W.y + W.z * .35, 0.);
  float ordem = mix(aAlvo.z * .5 + aAlvo.x / uLarg * .5, aAlvo.x / uLarg, uAlto), dura = 1. + .3 * aS.x, chega = uIni + ordem * uVarre + aS.w * .30; q = (t - chega + dura) / dura;
  float k = clamp(q, 0., 1.), s = k * k * (3. - 2. * k), solto = 1. - s, z = aS.z * 2. - 1., g = aS.y * 6.28318; vec3 d = vec3(cos(g) * sqrt(1. - z * z), sin(g) * sqrt(1. - z * z), z);
  vec3 r = b + d * vec3(.75, .60, .60) * W.z * (.25 + aS.x) * solto - eixo; float v = solto * 2.4; r.yz = mat2(cos(v), sin(v), -sin(v), cos(v)) * r.yz; // a nuvem gira em volta do nome enquanto se junta
  return r + eixo + curva(vec3(b.xy * .9 + aS.x, t * .6)) * solto * W.z * .16; }
void main() {
  float q, q2; vec3 A = onde(uT, q), B = onde(uT - .028, q2); vec4 a = projectionMatrix * viewMatrix * vec4(A, 1.), b = projectionMatrix * viewMatrix * vec4(B, 1.);
  float some = smoothstep(1.55, 1.05, q); if (q < 0. || some <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vC = vec4(0.); vQ = vec2(0.); return; }
  vec2 pa = a.xy / a.w * uTela, pb = b.xy / b.w * uTela, d = pa - pb; float L = length(d); d = L > 1e-5 ? d / L : vec2(1., 0.);
  float raro = pow(fract(aS.y * 71.), 16.), w = max(uPx * .7, mix(.0030, .0065, fract(aS.x * 13.)) * (1. + 1.8 * raro)); vec2 n = vec2(-d.y, d.x), p = mix(pb, pa, position.y + .5) + d * position.y * 2. * w + n * position.x * 2. * w; vQ = vec2(position.x * 2., position.y + .5);
  gl_Position = vec4(p / uTela * a.w, a.z, a.w); float pousa = smoothstep(.72, 1., q);
  vec3 c = mix(mix(vec3(.02, .55, .24), vec3(.16, 1., .52), fract(aS.w * 17.)), vec3(1., .42, .28), pousa); c = mix(c, vec3(1., .93, .84), raro * .7);
  vC = vec4(c, mix(.35, .85, fract(aS.x * 7.)) * smoothstep(0., .35, q) * some * (1. + raro) / (1. + L * 1.1) * mix(uForca, .55, pousa)); }`;
export const fioFrag = /* glsl */`varying vec2 vQ; varying vec4 vC; void main() { float a = (1. - vQ.x * vQ.x) * smoothstep(0., .6, vQ.y) * smoothstep(1., .9, vQ.y); gl_FragColor = vec4(vC.rgb * a * vC.a * 1.4, 1.); }`;

export const letraVert = /* glsl */`varying vec3 vO, vN, vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vO = position; vN = mat3(modelMatrix) * normal; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const letraFrag = /* glsl */`uniform float uNasce, uPlano, uT, uFase; varying vec3 vO, vN, vW; ${relevo3}
void main() {
  float n = nz(vec3(vO.xy * 1.3, uFase + vO.z)) * .5 + nz(vec3(vO.xy * 4.2, uFase + .4 + vO.z * 3.)) * .5, d = uNasce * 1.15 - .08 - smoothstep(.22, .78, n) * .95; if (d < 0.) discard;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) N = -N; float borda = pow(1. - abs(dot(N, V)), 2.), frente = smoothstep(.9, 1., abs(N.z)), fresco = 1. - smoothstep(.75, 1., uNasce);
  float veia = nz(vec3(vO.xy * .62 + vec2(0., -uT * .05), uT * .035 + uFase)), brasa = pow(1. - abs(veia * 2. - 1.), 9.);
  vec3 c = mix(vec3(.15, .008, .016), mix(vec3(.46, .030, .042), vec3(1., .56, .42), smoothstep(-.05, .78, vO.y)), frente) + vec3(1., .55, .34) * (brasa * .75 + borda * .35) * (.25 + .75 * frente);
  c += vec3(.14, 1., .50) * smoothstep(.10, 0., d) * 1.5 * fresco;
  gl_FragColor = vec4(mix(c, vec3(.969, .804, .725), uPlano), 1.); }`;

// ---------- imagem final
export const luzFrag = /* glsl */`varying vec2 vUv; uniform sampler2D uF, uN; void main() { vec4 n = texture2D(uN, vUv); gl_FragColor = vec4(min(max(texture2D(uF, vUv).rgb - .12, 0.) + max(n.rgb - .5, 0.) * .5, 5.), 1.); }`;
export const fimFrag = /* glsl */`varying vec2 vUv; uniform sampler2D uF, uN, uB; uniform float uT, uAsp, uAlfa, uSite, uVerde; uniform vec3 uCaixa; ${relevo3} ${sorteio}
vec3 halo(vec2 u) { vec3 s = vec3(0.); vec2 z = vec2(textureSize(uB, 0)); for (int i = 1; i < 7; i++) { float l = float(i); vec2 o = exp2(l) * .55 / z; s += (textureLod(uB, u + o, l).rgb + textureLod(uB, u - o, l).rgb + textureLod(uB, u + o * vec2(1., -1.), l).rgb + textureLod(uB, u + o * vec2(-1., 1.), l).rgb) * .040; } return s; }
void main() {
  vec2 p = (vUv - .5) * vec2(uAsp, 1.);
  vec3 f = vec3(.012, .003, .005) + vec3(.13, .008, .015) * exp(-dot(p, p) * 2.2); f *= 1. - .55 * smoothstep(.35, .95, length(vUv - .5) * 1.25);
  // energia verde: névoa e fios finos que envolvem só a área do nome (uCaixa: meia largura, meia altura, centro)
  vec2 e = vec2(p.x, p.y - uCaixa.z) / (uCaixa.xy * vec2(1.05, 1.25)); float a = nz(vec3(p * vec2(.26, .40) - vec2(uT * .05, 0.), uT * .07)), junto = exp(-pow(dot(e, e) * (1.5 - a), 1.3) * 1.5) * uVerde;
  if (junto > .004) { float b = nz(vec3(p * vec2(.20, .46) + vec2(uT * .06, a * .10), .5 + uT * .05)), fio = pow(1. - abs(b * 2. - 1.), 7.); f += (vec3(.008, .15, .062) * (.35 + a) + vec3(.05, .55, .24) * fio * .22) * junto; }
  vec3 g = halo(vUv), fio = texture2D(uF, vUv).rgb, luz = 1. - exp(-(fio + g * .55) * 1.25); vec4 t = texture2D(uN, vUv); float cobre = max(t.a, 1. - uSite);
  vec3 c = (f + luz) * (1. - t.a) * (1. - uSite) + t.rgb + luz * t.a * .55 * (1. - uSite) + (h3(vec3(gl_FragCoord.xy, fract(uT) * 60.)) - .5) * .018 * (1. - uSite);
  gl_FragColor = vec4(max(c, 0.), cobre) * uAlfa; }`;
