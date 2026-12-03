/**
 * Proxy opcional do mestre narrativo (etapa 6, §98–§100).
 *
 * - A chave da API fica SÓ aqui (variável de ambiente ou perfil `ant auth login`), nunca no navegador.
 * - Aceita apenas POST /narrate com JSON pequeno, de origens permitidas, com limite por minuto.
 * - Pede ao modelo uma resposta em JSON estrito (structured outputs) e devolve um envelope
 *   { ok, data, usage, provider }. O navegador valida tudo de novo e descarta o que for inconsistente.
 *
 * Uso: cd server && npm install && node --env-file=.env narrative-proxy.mjs
 */
import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';

const PORT = Number(process.env.PORT || 8787);
const MODEL = process.env.NARRATIVE_MODEL || 'claude-opus-5-5';
const EFFORT = ['low', 'medium', 'high'].includes(process.env.NARRATIVE_EFFORT) ? process.env.NARRATIVE_EFFORT : 'medium';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4173').split(',').map((s) => s.trim()).filter(Boolean);
const PER_MINUTE = Math.max(1, Math.min(600, Number(process.env.RATE_LIMIT_PER_MINUTE || 20)));
const MAX_BODY = 64 * 1024;

const client = new Anthropic();

/** Esquema da resposta (mesmo contrato de `src/services/validation/aiSchemas.ts`). */
const NARRATION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['blocks'],
  properties: {
    blocks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['speakerKind', 'speakerId', 'text'],
        properties: {
          speakerKind: { type: 'string', enum: ['narrator', 'npc', 'protagonist'] },
          speakerId: { type: ['string', 'null'] },
          text: { type: 'string' },
        },
      },
    },
  },
};

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > PER_MINUTE;
}

function send(res, status, body, origin) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('too-large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

async function narrate(body) {
  const system = str(body.system, 8000);
  const instructions = str(body.instructions, 2000);
  if (!system || !instructions || typeof body.payload !== 'object' || body.payload === null) return { ok: false, error: 'Pedido incompleto.' };
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: NARRATION_SCHEMA } },
    messages: [{ role: 'user', content: `${instructions}\n\nDados do turno (JSON):\n${JSON.stringify(body.payload).slice(0, 40_000)}` }],
  });
  if (response.stop_reason === 'refusal') return { ok: false, error: 'O provedor recusou descrever este turno.' };
  if (response.stop_reason === 'max_tokens') return { ok: false, error: 'Resposta incompleta (limite de tamanho).' };
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'O provedor não devolveu JSON válido.' };
  }
  return { ok: true, data, provider: `anthropic:${response.model}`, usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens } };
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin && ORIGINS.includes(req.headers.origin) ? req.headers.origin : null;
  if (req.headers.origin && !origin) return send(res, 403, { ok: false, error: 'Origem não permitida.' }, null);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': origin || '', 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' });
    return res.end();
  }
  if (req.method !== 'POST' || req.url !== '/narrate') return send(res, 404, { ok: false, error: 'Rota inexistente.' }, origin);
  if (limited(req.socket.remoteAddress || '?')) return send(res, 429, { ok: false, error: 'Muitos pedidos. Aguarde um minuto.' }, origin);
  try {
    const body = JSON.parse(await readBody(req));
    if (body.task !== 'narrate') return send(res, 400, { ok: false, error: 'Tarefa não suportada.' }, origin);
    return send(res, 200, await narrate(body), origin);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return send(res, 502, { ok: false, error: 'Credencial do provedor inválida ou ausente no servidor.' }, origin);
    if (e instanceof Anthropic.RateLimitError) return send(res, 502, { ok: false, error: 'Limite do provedor atingido.' }, origin);
    if (e instanceof Anthropic.APIError) return send(res, 502, { ok: false, error: `Erro do provedor (${e.status ?? '?'}).` }, origin);
    if (e instanceof Error && e.message === 'too-large') return send(res, 413, { ok: false, error: 'Pedido grande demais.' }, origin);
    // Nunca devolve detalhes internos (podem conter dados sensíveis).
    return send(res, 400, { ok: false, error: 'Pedido inválido.' }, origin);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Proxy narrativo em http://127.0.0.1:${PORT}/narrate (modelo ${MODEL}, origens: ${ORIGINS.join(', ')})`);
});
