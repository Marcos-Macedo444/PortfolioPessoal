// Os portões: cada projeto é uma tela de vidro partida em duas folhas. A rolagem gira a fechadura no meio dela, as folhas
// se abrem para dentro, a câmera passa entre as duas e a tela seguinte acende do outro lado.
export const vertexShader = /* glsl */`
uniform mat4 uM; uniform vec3 uTam; uniform float uLado, uEspelho, uChao; // meia largura, altura, espessura; -1 esquerda, 1 direita
varying vec3 vN, vW, vL; varying vec2 vP;
void main() {
  vec3 p = vec3(position.xy * uTam.xy, (position.z - .5) * uTam.z);
  vP = vec2(.5 + uLado * .25 + position.x * .5, position.y + .5); vL = normal; vN = mat3(uM) * normal;
  vec4 w = uM * vec4(p, 1.); if (uEspelho > .5) { w.y = 2. * uChao - w.y; vN.y = -vN.y; } // o chão molhado repete a cena de cabeça para baixo
  vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const fragmentShader = /* glsl */`
precision highp float;
uniform sampler2D uMapa; uniform vec3 uTam; uniform vec4 uCor; // tom em vinho, prontidão, luz da tela, clarão
uniform vec2 uCrop; uniform float uAnc, uLado, uEspelho, uChao, uTranca, uAbre, uLuz, uTempo;
varying vec3 vN, vW, vL; varying vec2 vP;
vec3 tinta(vec3 c, float tom, float pronto) {
  float k = pow(max(0., dot(c, vec3(.25, .5, .25))), 1.55);
  vec3 duo = mix(vec3(.095, .014, .03), vec3(.47, .075, .12), smoothstep(0., .28, k)); duo = mix(duo, vec3(.985, .815, .735), smoothstep(.16, .85, k));
  return mix(vec3(.20, .035, .055), mix(c, duo, tom), pronto);
}
float faixa(float x, float w, float s) { return smoothstep(w + s, w, abs(x)); }
vec3 estudio(vec3 r) { // luzes compridas do corredor, refletidas no metal e no vidro
  return vec3(.03, .006, .010) + vec3(1., .80, .68) * faixa(r.y - .42, .05, .10) * .9 + vec3(.95, .26, .15) * faixa(r.y + .30, .04, .20) * .5 + vec3(1., .72, .56) * faixa(r.x * .8 + r.y * .3, .05, .12) * .5;
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) N = -N;
  vec3 R = reflect(-V, N); float F = pow(1. - max(0., dot(N, V)), 4.); vec3 cor, quente = mix(vec3(1., .66, .44), vec3(.16, 1., .52), smoothstep(.45, 1., max(uTranca, uAbre)));
  float prop = uTam.x * 2. / uTam.y; vec2 q = (vP - .5) * vec2(prop, 1.); // centro da tela, na mesma medida para os dois lados
  if (vL.z > .5) {
    vec2 uv = (vP - .5) * uCrop + .5; uv.x -= (1. - uCrop.x) * .5 * uAnc;
    cor = tinta(texture2D(uMapa, uv, uEspelho > .5 ? 3.2 : -.35).rgb, uCor.x, uCor.y);
    float borda = min(min(vP.x * prop, (1. - vP.x) * prop), min(vP.y, 1. - vP.y)), solto = clamp(uAbre * 4. + (1. - uCor.z) * 2., 0., 1.);
    cor = cor * uCor.z + (estudio(R) * (.10 + F) + cor * uCor.w) * solto;
    cor = mix(estudio(R) * (.5 + F) + vec3(.05, .010, .015), cor, smoothstep(.006, .009, borda));
    cor += vec3(1., .74, .60) * smoothstep(.0045, .002, borda) * (.30 + .5 * solto);
    // fechadura: aparece quando a rolagem começa a puxar e gira até destravar
    float r = length(q), an = atan(q.y, q.x) - uTranca * 1.5708, fio = 1.6 * fwidth(r) + .0012, vis = smoothstep(.02, .35, uTranca);
    vec2 g = mat2(cos(uTranca * 1.5708), sin(uTranca * 1.5708), -sin(uTranca * 1.5708), cos(uTranca * 1.5708)) * q;
    float dente = step(.5, fract(an * 24. / 6.28318)), anel = smoothstep(fio, 0., abs(r - .150) - .0022) + smoothstep(fio, 0., abs(r - .118) - .0065) * step(.28, abs(fract(an * 4. / 6.28318) - .5) * 2.) + smoothstep(fio, 0., abs(r - .168) - .006) * dente * .8;
    float furo = min(length(g - vec2(0., .016)) - .026, max(abs(g.x) - .011 - (.016 - g.y) * .10, max(g.y - .016, -g.y - .062)));
    cor *= 1. - vis * .62 * smoothstep(.30, .10, r);
    cor += quente * (anel * 1.25 + smoothstep(fio, 0., furo) * 1.6 + exp(-max(furo, 0.) * 26.) * .45) * vis * (1. - smoothstep(.0, .35, uAbre));
    float x = abs(q.x); cor += quente * (exp(-x * 210.) * 1.5 + exp(-x * 26.) * .34) * smoothstep(.35, 1., uTranca) * (1. + uAbre);
    float corre = vP.x + vP.y * .35 - mix(-.4, 1.7, uLuz); cor += exp(-corre * corre * 22.) * vec3(1., .80, .70) * (.03 + cor * .30) * sin(uLuz * 3.14159);
  } else if (vL.x * uLado < -.5) cor = quente * 2.2 * (.4 + .6 * uAbre); // o miolo da folha é luz pura
  else cor = estudio(R) * (.55 + F) + vec3(.045, .008, .013);
  cor *= mix(.50, 1., smoothstep(-15., -1., vW.z)); // o corredor escurece ao longe
  float a = 1.; if (uEspelho > .5) a = .62 * exp(-(uChao - vW.y) * 1.1) * (.55 + .45 * F);
  a *= smoothstep(9.6, 7.6, vW.z);
  gl_FragColor = vec4(clamp(cor, 0., 1.6) * a, a);
}`;

// Luz que vaza por trás das folhas
export const luzVert = /* glsl */`uniform vec4 uOnde; varying vec2 vUv; void main() { vUv = position.xy * 2.; gl_Position = projectionMatrix * viewMatrix * vec4(uOnde.xyz + vec3(position.xy * uOnde.w * vec2(1.5, 1.), 0.), 1.); }`;
export const luzFrag = /* glsl */`precision highp float; uniform float uForca; varying vec2 vUv; void main() { float r = dot(vUv, vUv), k = exp(-r * 5.) * (1. - smoothstep(.6, 1., r)); gl_FragColor = vec4((vec3(.05, .62, .28) * k + vec3(.55, 1., .74) * exp(-r * 34.)) * uForca, k * uForca * .35); }`;

export const telaVert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }`;
export const telaFrag = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uMapa; uniform vec2 uCentro; uniform float uAber, uAlfa, uRaio;
void main() {
  vec4 m = texture2D(uMapa, vUv); vec2 d = vUv - uCentro;
  if (uAber > .0004) { vec2 o = d * uAber; vec4 a = texture2D(uMapa, vUv - o), b = texture2D(uMapa, vUv + o); m = vec4(a.r, m.g, b.b, max(m.a, max(a.a, b.a) * .8)); }
  if (uRaio > .004) { // raios e borrão de velocidade saindo do vão
    vec3 s = vec3(0.); vec4 v = m; float p = 1., n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) * .8;
    for (int i = 0; i < TAPS; i++) { float k = (float(i) + n) / float(TAPS); vec4 t = texture2D(uMapa, vUv - d * k * .62); s += max(t.rgb - .62, 0.) * p; p *= .90; v += texture2D(uMapa, vUv - d * k * .05); }
    m = mix(m, v / (float(TAPS) + 1.), min(.8, uRaio)); m.rgb += s / float(TAPS) * vec3(.45, 1., .66) * uRaio * 3.4;
  }
  if (m.a + m.r < .004) discard;
  gl_FragColor = vec4(min(m.rgb, 1.), min(m.a, 1.)) * uAlfa;
}`;
