// Função da Vercel que recebe o formulário e envia o e-mail pelo Resend. As chaves ficam só nas variáveis de ambiente.
const PARA = 'marcosfilipe.macedo@gmail.com';
const ESPERA = 60_000; // um envio por minuto para cada visitante
const recentes = new Map();

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const linha = (v, max) => texto(v, max).replace(/[\r\n]+/g, ' ');
const seguro = (v) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);
const responder = (status, message) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  let corpo;
  try { corpo = await request.json(); } catch { corpo = null; }
  if (!corpo || typeof corpo !== 'object') return responder(400, 'Não consegui ler a mensagem.');

  const nome = linha(corpo.nome, 80), email = linha(corpo.email, 120), mensagem = texto(corpo.mensagem, 3000);
  if (corpo.empresa) return responder(200, 'Mensagem enviada.'); // campo escondido: só robô preenche
  if (!nome) return responder(400, 'Escreva seu nome.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return responder(400, 'Confira o seu e-mail.');
  if (mensagem.length < 5) return responder(400, 'Escreva uma mensagem um pouco maior.');

  const { RESEND_API_KEY: chave, CONTACT_FROM_EMAIL: de, CONTACT_TO_EMAIL: para = PARA, CONTACT_FORM_DRY_RUN: teste } = process.env;
  if (teste !== 'true' && (!chave || !de)) return responder(503, 'O envio ainda não foi configurado.');

  const agora = Date.now(), quem = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'desconhecido';
  for (const [k, t] of recentes) if (agora - t > ESPERA) recentes.delete(k);
  if (recentes.has(quem)) return responder(429, 'Espere um minuto antes de enviar outra mensagem.');
  recentes.set(quem, agora);
  if (teste === 'true') return responder(200, 'Mensagem enviada.');

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({
        from: de, to: [para], reply_to: email, subject: `Contato de ${nome} pelo portfólio`,
        text: `${mensagem}\n\n${nome}\n${email}`,
        html: `<p>${seguro(mensagem).replace(/\n/g, '<br>')}</p><p><strong>${seguro(nome)}</strong><br>${seguro(email)}</p>`,
      }),
    });
    if (r.ok) return responder(200, 'Mensagem enviada.');
    console.error('Resend recusou o envio', r.status);
  } catch (e) { console.error('Falha ao falar com o Resend', e?.message); }
  recentes.delete(quem); // não chegou: a pessoa pode tentar de novo já
  return responder(502, 'Não consegui enviar agora.');
}
