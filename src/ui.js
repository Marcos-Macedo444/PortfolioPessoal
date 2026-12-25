import { STOPS, TOTAL, SCROLL, projectStop } from './timeline.js';
import { projects as projetos, copy } from './content.js';

const raiz = document.documentElement;
const $ = (sel, base = document) => base.querySelector(sel);
const reduzido = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- conteúdo
// O HTML já traz os textos (busca, leitor de tela, sem JS). content.js é a fonte final e prevalece.
const el = (tag, props = {}, ...filhos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos.filter(Boolean));
  return n;
};
const linkExterno = ({ label, href }) => el('a', { href, target: '_blank', rel: 'noopener', textContent: label });

for (const n of document.querySelectorAll('[data-copy]')) {
  const v = n.dataset.copy.split('.').reduce((o, k) => o?.[k], copy);
  if (v) n.textContent = v;
}
for (const n of document.querySelectorAll('[data-foto]')) {
  const f = copy.trofeu?.photos?.find((p) => p.src === n.dataset.foto);
  if (f?.alt) n.alt = f.alt;
}
if (copy.meta?.title) document.title = copy.meta.title;
const EMAIL = copy.contato?.email || 'marcosfilipe.macedo@gmail.com';

function corpoDoProjeto(p) {
  return [
    el('p', { className: 'tipo', textContent: p.kind }),
    p.cover === 'ilustracao' && el('p', { className: 'nota', textContent: 'Imagem ilustrativa' }),
    el('p', { className: 'resumo', textContent: p.summary }),
    el('p', { textContent: p.description }),
    p.links?.length && el('div', { className: 'links' }, ...p.links.map(linkExterno)),
    p.features?.length && el('h3', { textContent: 'O que faz' }),
    p.features?.length && el('ul', {}, ...p.features.map((t) => el('li', { textContent: t }))),
    p.learned?.length && el('h3', { textContent: 'O que aprendi' }),
    p.learned?.length && el('p', { textContent: `${p.story} ${p.learned.join('. ')}.` }),
    p.tech?.length && el('h3', { textContent: 'Feito com' }),
    p.tech?.length && el('p', { textContent: p.tech.join(', ') }),
  ].filter(Boolean);
}
if (projetos.length) {
  $('.lista').replaceChildren(...projetos.map((p) => el('article', {},
    el('h3', { className: 'nome-projeto', textContent: p.title }), ...corpoDoProjeto({ ...p, cover: '' }))));
}

// ---------------------------------------------------------------- versão em texto (sem WebGL, ?texto)
const secoes = [...document.querySelectorAll('.cena')];
const comPalco = () => raiz.classList.contains('palco');
function modoTexto() {
  if (!comPalco()) return;
  raiz.classList.remove('palco', 'aberto', 'lento', 'abrindo');
  for (const s of secoes) {
    s.id = s.dataset.id; s.inert = false; s.style.visibility = '';
    $('.bloco', s).removeAttribute('style');
  }
  $('#trilho').style.height = ''; $('#trilho').inert = false; $('#topo').inert = false;
  $('#painel').hidden = true;
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
if (comPalco()) {
  // Fora do modo texto as seções são fixas: sem id, a âncora nativa não briga com o scroll da linha do tempo.
  for (const s of secoes) { s.dataset.id = s.id; s.removeAttribute('id'); }
  $('#trilho').style.height = `calc(${TOTAL * SCROLL} * 100vh + 100vh)`;
  const falha = () => { if (!raiz.classList.contains('pronto')) modoTexto(); };
  addEventListener('error', (e) => { if (e.error) falha(); });
  addEventListener('unhandledrejection', falha);
  setTimeout(() => { if (!raiz.classList.contains('pronto')) raiz.classList.add('lento'); }, 9000);
  let perdido;
  const palco = $('#palco');
  // O iOS derruba o WebGL de abas em segundo plano: o prazo só corre com a página à vista
  const esperar = () => { perdido = setTimeout(() => (document.hidden ? esperar() : modoTexto()), 5000); };
  palco.addEventListener('webglcontextlost', () => { clearTimeout(perdido); esperar(); });
  palco.addEventListener('webglcontextrestored', () => clearTimeout(perdido));
}

let piscar = () => {}; // os olhos do contato piscam em resposta
// ---------------------------------------------------------------- contato (vale nas duas versões)
{
  const form = $('.recado'), enviar = $('.enviar'), retorno = $('.retorno');
  const servidor = !/claude/.test(location.hostname); // no link de prévia não existe servidor: a mensagem abre pronta no e-mail
  let enviando = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (enviando) return;
    const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    const carta = `mailto:${EMAIL}?subject=${encodeURIComponent(`Contato de ${d.nome} pelo portfólio`)}&body=${encodeURIComponent(`${d.mensagem}\n\n${d.nome}\n${d.email}`)}`;
    piscar();
    if (!servidor) { el('a', { href: carta, target: '_blank' }).click(); retorno.textContent = 'A mensagem abriu no seu e-mail. É só enviar.'; return; }
    enviando = true; enviar.textContent = 'Enviando'; retorno.textContent = '';
    let r, ok = false;
    try {
      r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), signal: AbortSignal.timeout?.(12000) });
      ok = r.ok && /json/.test(r.headers.get('content-type') || '');
    } catch { /* sem conexão */ }
    enviando = false; enviar.textContent = 'Enviar mensagem';
    if (ok) { form.reset(); piscar(); retorno.textContent = 'Mensagem enviada. Respondo em breve.'; return; }
    if (r?.status === 400 || r?.status === 429) { retorno.textContent = (await r.json().catch(() => ({}))).message || 'Confira os campos e tente de novo.'; return; }
    retorno.replaceChildren('Não consegui enviar por aqui. ', el('a', { href: carta, textContent: 'Abrir no seu e-mail' }));
  });
  const botao = $('.copiar'), aviso = $('#aviso'), email = $('.email');
  const [usuario, dominio] = EMAIL.split('@');
  email.href = `mailto:${EMAIL}`;
  email.replaceChildren(usuario, el('wbr'), `@${dominio}`);
  let volta;
  botao.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(EMAIL); } catch {
      const r = document.createRange(); r.selectNodeContents(email);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      ok = document.execCommand('copy');
      if (ok) sel.removeAllRanges(); // se falhar, o endereço fica selecionado para copiar à mão
    }
    botao.textContent = aviso.textContent = ok ? 'E-mail copiado' : 'E-mail selecionado';
    botao.classList.toggle('feito', ok); piscar();
    clearTimeout(volta);
    volta = setTimeout(() => { botao.textContent = 'Copiar e-mail'; aviso.textContent = ''; botao.classList.remove('feito'); }, 2600);
  });
}

// ---------------------------------------------------------------- versão 3D
// Cada palavra do título se levanta por conta própria e o texto vem atrás: a rolagem comanda, nada dispara sozinho.
const PEDACOS = new Map();
if (comPalco()) for (const s of secoes.slice(1)) {
  const h = $('h2', s), palavras = h.textContent.trim().split(/\s+/).map((t) => el('span', { className: 'pal', textContent: t }));
  h.replaceChildren(...palavras.flatMap((n, i) => (i ? [' ', n] : [n])));
  PEDACOS.set(s.id || s.dataset.id, s.classList.contains('cena-projetos') ? [] : [...(s.classList.contains('cena-manifesto') ? [] : palavras), ...[...h.parentElement.children].filter((n) => n !== h && !n.classList.contains('oculto'))]);
}
const sobe = (px) => (p) => `translate3d(0,${((1 - p) * px).toFixed(1)}px,0)`;
const fica = (p, depois) => (depois ? `translate3d(0,${((1 - p) * -34).toFixed(1)}px,0)` : 'none');
const MOVER = { inicio: sobe(matchMedia('(max-width: 759px), (max-aspect-ratio: 17/20)').matches ? 20 : -48), projetos: sobe(28), contato: sobe(30) };
// As cenas moram num mapa e a câmera passa por elas. De lado giram num tambor; na vertical correm retas.
function viagem({ dx, dy }) {
  const w = innerWidth, h = innerHeight;
  if (Math.abs(dx) < 0.0005) return Math.abs(dy) < 0.0005 ? 'none' : `translate3d(0,${(-dy * h).toFixed(1)}px,0)`;
  const a = Math.max(-1.25, Math.min(1.25, dx)) * 0.95, R = w * 1.08;
  return `perspective(${Math.round(Math.max(900, w))}px) translate3d(${(Math.sin(a) * R).toFixed(1)}px,${(-dy * h).toFixed(1)}px,${((Math.cos(a) - 1) * R).toFixed(1)}px) rotateY(${a.toFixed(4)}rad)`;
}

const itens = !comPalco() ? [] : projetos.map((p) => el('div', { className: 'item depois', ariaHidden: 'true' },
  el('p', { className: 'item-titulo', textContent: p.title }), el('p', { className: 'item-tipo', textContent: p.summary || p.kind })));
$('.legenda').append(...itens);
const MARCOS = copy.trilho;
if (comPalco()) $('.trilha-fio').append(...MARCOS.map((t) => el('p', { textContent: t })));

// O navegador só prepara a pintura de um bloco (letras grandes, botões, fotos) quando ele aparece pela primeira vez, e isso
// travava a rolagem por 70 a 140 ms. Aqui cada seção é pintada uma vez, quase transparente, enquanto a cena carrega.
export async function aquecer(vez = {}) {
  if (!comPalco()) return;
  const quadro = () => new Promise((ok) => { const fim = setTimeout(ok, 120); requestAnimationFrame(() => { clearTimeout(fim); ok(); }); });
  const painel = $('#painel'), conteudo = $('.painel-conteudo');
  await document.fonts.ready;
  if (itens[0]) itens[0].className = 'item ativo';
  raiz.classList.add('ensaio'); for (let i = 0; i < 4; i++) await quadro(); raiz.classList.remove('ensaio'); await quadro(); // o começo primeiro: ele entra junto com a abertura
  const parar = async () => { if (vez.espera) { await vez.espera; await new Promise((ok) => setTimeout(ok, 90)); return vez.chega(); } return false; };
  for (const s of secoes.slice(1)) {
    if (s !== secoes[1] && await parar()) return; // a frase do manifesto é a mais pesada: vai junto com o começo
    const b = $('.bloco', s);
    await Promise.race([Promise.all([...s.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))), new Promise((ok) => setTimeout(ok, 900))]);
    if (!comPalco()) return;
    s.inert = true; s.style.visibility = 'visible'; b.style.opacity = 0.002; b.style.transform = (MOVER[s.dataset.id] || sobe(30))(0.004); // o mesmo deslocamento fracionado da entrada: com outro, a placa prepara outro shader
    await quadro(); await quadro();
    if (s.classList.contains('cena-passo')) { // a passagem de lado usa outro caminho de pintura: as palavras inclinadas dentro do bloco girado
      const soltos = PEDACOS.get(s.dataset.id) || [];
      for (const dx of [0.62, 0.3, 0.08, -0.3]) {
        b.style.transform = viagem({ dx, dy: 0 });
        soltos.forEach((n, j) => { const r = Math.max(0, dx) * (0.4 + 0.2 * (j % 4)); n.style.opacity = 1 - r; n.style.transform = !r ? 'none' : n.className === 'pal' ? `perspective(700px) translate3d(0,${(r * 0.7).toFixed(3)}em,0) rotateX(${(r * -72).toFixed(1)}deg)` : `translate3d(0,${(r * 38).toFixed(1)}px,0)`; });
        await quadro(); await quadro();
      }
      soltos.forEach((n) => n.removeAttribute('style'));
    } // a passagem de lado usa outro caminho de pintura
    if (!comPalco()) return; // caiu para a versão em texto no meio do caminho
    s.style.visibility = 'hidden'; b.removeAttribute('style');
  }
  if (await parar()) return;
  conteudo.replaceChildren(el('h2', { textContent: projetos[0]?.title }), ...corpoDoProjeto(projetos[0]));
  painel.inert = true; painel.hidden = false;
  painel.style.cssText = 'opacity:.002;transform:none;pointer-events:none';
  await quadro(); await quadro(); await quadro();
  painel.inert = false; painel.removeAttribute('style'); if (vez.chega?.()) return; // abriram um projeto neste instante
  painel.hidden = true; conteudo.replaceChildren();
}

export function createUI(ctx) {
  if (!comPalco()) {
    let parado = false;
    return { resize() {}, update() { if (!parado) { parado = true; ctx.renderer.setAnimationLoop(null); } } };
  }

  const topo = $('#topo'), trilho = $('#trilho'), painel = $('#painel');
  const rolagem = $('.painel-rolagem'), conteudo = $('.painel-conteudo'), abrir = $('.abrir');
  const nav = [...topo.querySelectorAll('nav a')];
  const PARADAS = { inicio: STOPS.inicio, manifesto: STOPS.manifesto, trajetoria: STOPS.chave, fundamentos: STOPS.terminal, estagio: STOPS.estagio, redes: STOPS.tecnico, sobre: STOPS.sobre, repertorio: STOPS.frentes, projetos: STOPS.projetos, hack27: STOPS.pitch, vitoria: STOPS.trofeu, mapa: STOPS.mapa, contato: STOPS.contato };
  piscar = () => { ctx.wink = 1; };

  // ---- cenas: opacidade + um movimento por tipo, escritos só quando mudam
  const cenas = [
    ['inicio', (s) => s.heroText],
    ['projetos', (s) => Math.max(0, s.gallery - 0.5) * 2 * (1 - s.open)],
    ['manifesto', (s) => s.scenes.manifesto.p, 'manifesto'],
    ['trajetoria', (s) => s.scenes.chave.p, 'chave'],
    ['fundamentos', (s) => s.scenes.terminal.p, 'terminal'],
    ['estagio', (s) => s.scenes.estagio.p, 'estagio'],
    ['redes', (s) => s.scenes.tecnico.p, 'tecnico'],
    ['sobre', (s) => s.scenes.sobre.p, 'sobre'],
    ['repertorio', (s) => s.scenes.frentes.p, 'frentes'],
    ['hack27', (s) => s.scenes.pitch.p, 'pitch'],
    ['vitoria', (s) => s.scenes.trofeu.p, 'trofeu'],
    ['mapa', (s) => s.mapa],
    ['contato', (s) => s.contato],
  ].map(([id, presenca, mapa]) => {
    const secao = secoes.find((s) => s.dataset.id === id);
    secao.inert = true; secao.style.visibility = 'hidden';
    return { id, presenca, mapa, onde: '', mover: MOVER[id] || fica, pedacos: PEDACOS.get(id) || [], secao, bloco: $('.bloco', secao), p: -1, visivel: false, ativa: false, parada: PARADAS[id] };
  });

  // ---- legenda do carrossel
  let atual = -1;
  function mostrarLegenda(i) {
    atual = i;
    itens.forEach((n, j) => {
      n.className = `item ${j < i ? 'antes' : j > i ? 'depois' : 'ativo'}`;
      n.ariaHidden = String(j !== i);
    });
    if (projetos[i]) abrir.setAttribute('aria-label', `Abrir projeto ${projetos[i].title}`);
  }
  abrir.addEventListener('click', () => ctx.openProject(Math.max(0, atual)));

  // ---- o mapa: cada ponto é um botão em cima do desenho 3D. Escolher um faz a câmera mergulhar nele
  const DESTINOS = ['inicio', 'trajetoria', 'fundamentos', 'estagio', 'redes', 'sobre', 'repertorio', 'projetos', 'hack27', 'vitoria', 'contato'];
  const blocoMapa = $('.cena-mapa .bloco');
  const pontos = DESTINOS.map((id, i) => {
    const a = el('a', { href: `#${id}`, className: 'ponto' }, el('span', { textContent: copy.mapa.points[i] })); a.dataset.ui = '';
    const quente = () => { ctx.pontoQuente = i; ctx.wake(); }, frio = () => { if (ctx.pontoQuente === i) ctx.pontoQuente = null; ctx.wake(); };
    a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') quente(); }); a.addEventListener('pointerleave', frio); a.addEventListener('focus', quente); a.addEventListener('blur', frio);
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); e.stopPropagation(); ctx.pontoQuente = null;
      history.pushState(null, '', `#${id}`); focoPendente = e.detail === 0 ? id : null;
      if (reduzido.matches || i === 0 || i === 10) ir(id, { foco: e.detail === 0 }); else ctx.visitar = { i, u: PARADAS[id] };
    });
    return a;
  });
  $('.pontos').append(...pontos);
  function posicionarMapa() {
    const m = ctx.mapa; if (!m) return;
    const st = blocoMapa.style, w = innerWidth, h = $('#palco').clientHeight || innerHeight;
    st.setProperty('--cw', `${m.cw * w}px`); st.setProperty('--ch', `${m.ch * h}px`); st.setProperty('--raio', `${m.r * h}px`);
    st.setProperty('--mx', `${((m.pontos[0][0] + m.pontos[5][0]) / 2) * w}px`); st.setProperty('--my', `${((m.pontos[8][1] + m.pontos[6][1]) / 2) * h}px`);
    pontos.forEach((a, i) => { a.style.left = `${m.pontos[i][0] * w}px`; a.style.top = `${m.pontos[i][1] * h}px`; });
  }

  // ---- navegação
  let aberto = false, focoPendente = null;
  function ir(id, { instantaneo = false, foco = false } = {}) {
    if (!(id in PARADAS)) return;
    ctx.scrollToUnit(PARADAS[id], instantaneo);
    focoPendente = foco ? id : null;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-ir]');
    if (!a || !comPalco() || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const id = a.dataset.ir;
    if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
    ir(id, { foco: e.detail === 0 }); // clique por teclado leva o foco junto
  });
  addEventListener('popstate', () => {
    if (!comPalco()) return;
    if (aberto) ctx.closeProject();
    ir(location.hash.slice(1) || 'inicio');
  });
  const chegada = performance.getEntriesByType('navigation')[0]?.type;
  if (location.hash && chegada === 'navigate' && !new URLSearchParams(location.search).has('u')) ir(location.hash.slice(1), { instantaneo: true });

  let secaoAtual = '', navAtual = null, paradoHa = 0;
  const ORDEM = Object.entries(PARADAS).sort((a, b) => a[1] - b[1]);
  const ultimoProjeto = projectStop(Math.max(0, projetos.length - 1));
  function ondeEstou(u) { // a seção vigente muda no meio do caminho entre uma parada e outra
    let id = 'inicio';
    for (let i = 1; i < ORDEM.length; i++) { const de = ORDEM[i - 1][0] === 'projetos' ? ultimoProjeto : ORDEM[i - 1][1]; if (u > (de + ORDEM[i][1]) / 2) id = ORDEM[i][0]; }
    return id;
  }
  const estreito = matchMedia('(max-width: 759px)'); // menu curto no celular
  function marcar(id) {
    secaoAtual = id; paradoHa = 0;
    const alvo = { manifesto: 'trajetoria', fundamentos: 'trajetoria', estagio: 'trajetoria', redes: 'trajetoria', repertorio: 'sobre', vitoria: 'hack27', mapa: 'hack27' }[id] || id;
    const visto = estreito.matches ? { sobre: 'trajetoria', hack27: 'projetos' }[alvo] || alvo : alvo;
    if (visto === navAtual) return;
    navAtual = visto;
    for (const a of nav) a.dataset.ir === visto ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }

  // ---- detalhe do projeto
  let x = 0, v = 0, xEscrito = -1, mostrado = -1, devolver = null, devolverFoco = false, arrasto = null;
  const folhaInferior = matchMedia('(max-width: 759px), (max-aspect-ratio: 17/20)');

  function preencher(i) {
    mostrado = i;
    const p = projetos[i];
    if (!p) return;
    const prox = projetos[(i + 1) % projetos.length];
    const seguinte = el('button', { type: 'button', className: 'proximo' },
      el('span', { textContent: 'Próximo projeto' }), el('strong', { textContent: prox.title }));
    seguinte.addEventListener('click', () => ctx.openProject((mostrado + 1) % projetos.length));
    conteudo.replaceChildren(el('h2', { id: 't-painel', tabIndex: -1, textContent: p.title }), ...corpoDoProjeto(p), seguinte);
    rolagem.scrollTop = 0;
  }
  const focarTitulo = () => $('#t-painel')?.focus({ preventScroll: true });
  function aoAbrir(i) {
    aberto = true; devolverFoco = false;
    const f = document.activeElement;
    devolver = f && f !== document.body && !painel.contains(f) ? f : abrir;
    preencher(i);
    painel.hidden = false;
    trilho.inert = true; topo.inert = true;
    focarTitulo();
  }
  function aoFechar() {
    aberto = false; arrasto = null; focoPendente = null; devolverFoco = true;
    trilho.inert = false; topo.inert = false;
  }
  $('.fechar').addEventListener('click', () => ctx.closeProject());

  addEventListener('keydown', (e) => {
    if (!comPalco() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (aberto) {
      if (e.key === 'Escape') { e.preventDefault(); ctx.closeProject(); return; }
      if (e.key === 'Tab') {
        const f = [...painel.querySelectorAll('a[href], button')];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
        return;
      }
    }
    const lado = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!lado || (!aberto && secaoAtual !== 'projetos')) return;
    const alvo = (aberto ? mostrado : atual) + lado;
    if (alvo < 0 || alvo >= projetos.length) return;
    e.preventDefault();
    aberto ? ctx.openProject(alvo) : ctx.scrollToUnit(projectStop(alvo));
  });

  // Trava do fundo: overflow hidden (CSS) + gesto de toque fora do painel, que o iOS deixa passar.
  document.addEventListener('touchmove', (e) => { if (aberto && e.cancelable && !rolagem.contains(e.target)) e.preventDefault(); }, { passive: false });

  // Folha do celular: puxar para baixo pela alça fecha.
  const alca = $('.painel-topo');
  alca.addEventListener('pointerdown', (e) => {
    if (!aberto || !folhaInferior.matches || e.target.closest('button')) return;
    arrasto = { y: e.clientY, h: painel.offsetHeight, ult: e.clientY, t: e.timeStamp, vel: 0 };
    alca.setPointerCapture(e.pointerId);
  });
  alca.addEventListener('pointermove', (e) => {
    if (!arrasto) return;
    const dt = e.timeStamp - arrasto.t;
    if (dt > 0) { arrasto.vel = arrasto.vel * 0.6 + ((e.clientY - arrasto.ult) / dt) * 0.4; arrasto.ult = e.clientY; arrasto.t = e.timeStamp; }
    x = Math.min(1.02, 1 - (e.clientY - arrasto.y) / arrasto.h);
  });
  const soltar = () => {
    if (!arrasto) return;
    v = -(arrasto.vel * 1000) / arrasto.h;
    const fechar = x < 0.62 || arrasto.vel > 0.55;
    arrasto = null;
    if (fechar) ctx.closeProject();
  };
  alca.addEventListener('pointerup', soltar);
  alca.addEventListener('pointercancel', soltar);

  function atualizarPainel(s) {
    const alvo = raiz.classList.contains('aberto') ? 1 : 0;
    if (alvo && !aberto) aoAbrir(s.openIndex);
    else if (!alvo && aberto) aoFechar();
    else if (aberto && s.openIndex !== mostrado) {
      preencher(s.openIndex);
      focarTitulo();
      if (!reduzido.matches) conteudo.animate([{ opacity: 0, transform: 'translate3d(44px,0,0)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    if (!arrasto) {
      if (reduzido.matches) { x = alvo; v = 0; }
      else if (x !== alvo || v) { // mola levemente subamortecida; subpassos para não explodir com dt alto
        const h = s.dt / 4;
        for (let i = 0; i < 4; i++) { v += (-118 * (x - alvo) - 18.5 * v) * h; x += v * h; }
        if (Math.abs(x - alvo) < 0.0006 && Math.abs(v) < 0.004) { x = alvo; v = 0; }
        if (!alvo && x < 0) { x = 0; v = 0; }
      }
    }
    if (x === xEscrito) return;
    xEscrito = x;
    const fora = ((1 - x) * 103).toFixed(3);
    painel.style.transform = folhaInferior.matches ? `translate3d(0,${fora}%,0)` : `translate3d(${fora}%,0,0)`;
    if (x === 0 && !aberto) painel.hidden = true;
  }
  folhaInferior.addEventListener('change', () => { xEscrito = -1; });

  mostrarLegenda(0);
  let marcaVisivel = false, frenteAtual = -1, lidasAntes = -1, trilhaPos = -1;
  const frentes = [...document.querySelectorAll('.frente')], manifesto = [...document.querySelectorAll('.cena-manifesto .pal')], fio = $('.trilha-fio'), trilha = $('.trilha');
  let trilhoOp = -1, marco = -1;

  return {
    resize: posicionarMapa,
    update(s) {
      if (!comPalco()) return;
      for (const c of cenas) {
        const p = Math.round(c.presenca(s) * 250) / 250;
        if (p !== c.p) {
          c.p = p;
          c.bloco.style.opacity = Math.min(1, p * 1.7);
          const n = c.pedacos.length, saindo = s.u > c.parada;
          for (let j = 0; j < n; j++) {
            const q = reduzido.matches || saindo ? 1 : Math.min(1, Math.max(0, (p - 0.5 * j / n) / 0.5)), r = 1 - q, st = c.pedacos[j].style;
            st.opacity = q; st.transform = r ? (c.pedacos[j].className === 'pal' ? `perspective(700px) translate3d(0,${(r * 0.7).toFixed(3)}em,0) rotateX(${(r * -72).toFixed(1)}deg)` : `translate3d(0,${(r * 38).toFixed(1)}px,0)`) : 'none';
          }
          if (!c.mapa) c.bloco.style.transform = p === 1 || reduzido.matches ? 'none' : c.mover(p, s.u > c.parada);
          const visivel = p > 0, ativa = p > 0.35;
          if (visivel !== c.visivel) { c.visivel = visivel; c.secao.style.visibility = visivel ? 'visible' : 'hidden'; }
          if (ativa !== c.ativa) { c.ativa = ativa; c.secao.inert = !ativa; }
        }
        if (c.mapa && c.visivel && !reduzido.matches) { const t = viagem(s.scenes[c.mapa]); if (t !== c.onde) { c.onde = t; c.bloco.style.transform = t; } }
        if (focoPendente === c.id && c.ativa && !aberto) { focoPendente = null; $('h1, h2', c.secao).focus({ preventScroll: true }); }
      }
      if (devolverFoco && (devolver !== abrir || cenas.find((c) => c.id === 'projetos').ativa)) {
        devolverFoco = false;
        (devolver.closest('[inert]') ? abrir : devolver).focus({ preventScroll: true });
      }

      const i = Math.round(s.galleryPos);
      if (i !== atual) mostrarLegenda(i);

      const f = Math.round(s.frente);
      if (f !== frenteAtual) { frenteAtual = f; frentes.forEach((n, k) => { n.className = `frente ${k < f ? 'antes' : k > f ? 'depois' : 'ativo'}`; }); }
      const lidas = Math.round(s.leitura * manifesto.length);
      if (lidas !== lidasAntes) { lidasAntes = lidas; manifesto.forEach((n, k) => n.classList.toggle('acesa', k < lidas)); }
      const onde1 = Math.min(3.6, -s.at('chave').dx), op = s.trilho;
      if (op !== trilhoOp) { trilhoOp = op; trilha.style.opacity = op; trilha.style.visibility = op ? 'visible' : 'hidden'; }
      if (op > 0 && Math.abs(onde1 - trilhaPos) > 0.0004) {
        trilhaPos = onde1; fio.style.transform = `translate3d(${(-trilhaPos * 100 / MARCOS.length).toFixed(3)}%,0,0)`;
        const j = Math.round(trilhaPos); if (j !== marco) { marco = j; [...fio.children].forEach((n, k) => { n.className = k === j ? 'ativo' : k < j ? 'feito' : ''; }); }
      }

      const m = s.heroText < 0.2;
      if (m !== marcaVisivel) { marcaVisivel = m; topo.classList.toggle('com-marca', m); }

      const onde = ondeEstou(s.u);
      if (onde !== secaoAtual) marcar(onde);
      // O endereço só muda depois de uma pausa na seção: sem enxurrada de replaceState durante a rolagem.
      if (paradoHa >= 0 && (paradoHa += s.dt) > 0.6) {
        paradoHa = -1;
        const h = onde === 'inicio' ? '' : `#${onde}`;
        if (location.hash !== h) history.replaceState(null, '', h || location.pathname + location.search);
      }

      atualizarPainel(s);
    },
  };
}
