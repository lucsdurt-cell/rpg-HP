/** Etapa 7.2F — texto das passagens pela IA (WebLLM simulado; nenhum modelo real é usado aqui). */
import { describe, expect, it, vi } from 'vitest';
import { applyPassageText, buildPassagePrompt, checkPassageText, cleanModelText } from '@/engine/narrative/passageText';
import { continuePassage } from '@/engine/narrative/passage';
import { narratePassageWebLlm } from '@/services/narrative/webllmPassage';
import type { EngineStatus, WebLlmEngineClient } from '@/services/webllm/engineClient';
import { narrativeStateSchema } from '@/services/validation/narrativeSchemas';
import { nico } from './nicoFixture';

function passage() {
  const c = nico();
  const r = continuePassage(c, { id: 'p-ai', stateRevision: c.state.narrative!.scene!.refs.stateRevision });
  if (!r.ok) throw new Error(r.message);
  return r.campaign;
}

const LONG = 'O saguão de entrada guarda um silêncio estranho, feito de respirações contidas e passos que hesitam no mármore frio. Archotes presos às paredes projetam sombras compridas sobre os degraus, e cada sombra parece observar os recém-chegados com curiosidade antiga. Ao fundo, portas enormes deixam escapar o murmúrio abafado de centenas de vozes esperando por alguma coisa que ninguém ali sabe nomear direito.';

function fakeClient(chunks: string[], o: { finishReason?: string; status?: EngineStatus; fail?: string } = {}) {
  let interrupted = false;
  const client = {
    getStatus: () => o.status ?? ({ phase: 'ready', modelId: 'Qwen3-4B-q4f16_1-MLC', loadMs: 1, mode: 'worker' } as EngineStatus),
    interrupt: vi.fn(async () => {
      interrupted = true;
    }),
    generate: vi.fn(async (_m: unknown, opts: { onDelta?: (t: string) => void }) => {
      if (o.fail) return { ok: false as const, error: o.fail };
      let text = '';
      for (const ch of chunks) {
        text += ch;
        opts.onDelta?.(text);
      }
      return { ok: true as const, result: { text, interrupted, metrics: { promptTokens: 900, completionTokens: 400, wallMs: 1, firstTokenMs: 1, prefillTokensPerSec: null, decodeTokensPerSec: null, finishReason: o.finishReason ?? 'stop' } } };
    }),
  };
  return client as unknown as WebLlmEngineClient & { generate: ReturnType<typeof vi.fn> };
}

describe('7.2F — passagens pela IA', () => {
  it('o raciocínio <think> nunca aparece, nem no texto parcial', () => {
    expect(cleanModelText('<think>vou planejar…</think>\n\nO castelo surge.')).toBe('O castelo surge.');
    expect(cleanModelText('O castelo surge. <think>e se eu')).toBe('O castelo surge.');
    expect(cleanModelText('```\n## Título\nTexto.\n```')).toBe('Texto.');
  });

  it('o pedido leva os fatos de continuidade, o rascunho e o alvo de palavras pela extensão', () => {
    const c = passage();
    const sceneId = c.state.narrative!.scene!.id;
    const p = buildPassagePrompt(c, sceneId, 2, 600)!;
    expect(p.user).toContain('Casa: ainda não definida');
    expect(p.user).toContain('decisao_pendente');
    expect(p.targetWords.max).toBeLessThanOrEqual(600);
    expect(p.targetWords.min).toBeGreaterThan(0);
  });

  it('valida: casa citada antes da Seleção, mecânica exposta e repetição são recusadas', () => {
    const c = passage();
    const t = { min: 40, max: 400 };
    expect(checkPassageText(LONG, c, t).ok).toBe(true);
    expect(checkPassageText(`${LONG} A mesa da Grifinória aplaude.`, c, t).ok).toBe(false);
    expect(checkPassageText(`${LONG} Você tinha 45% de chance.`, c, t).ok).toBe(false);
    expect(checkPassageText('curto', c, t).ok).toBe(false);
  });

  it('aplicar troca só a leitura da cena: abertura original, tempo e mecânica ficam iguais', () => {
    const c = passage();
    const st = c.state.narrative!;
    const sceneId = st.scene!.id;
    const next = applyPassageText(st, sceneId, `${LONG}\n\n— Esperem aqui, em silêncio.`, { inputTokens: 10, outputTokens: 20 });
    expect(narrativeStateSchema.safeParse(next).success).toBe(true);
    const blocks = next.reading.filter((b) => b.sceneId === sceneId);
    expect(blocks[0]?.kind).toBe('heading');
    expect(blocks.filter((b) => b.source === 'ai').map((b) => b.kind)).toEqual(['narration', 'dialogue']);
    expect(next.scene).toEqual(st.scene);
    expect(next.usage.outputTokens).toBe(st.usage.outputTokens + 20);
  });

  it('streaming limpo, cancelamento e falhas mantêm o texto local', async () => {
    const c = passage();
    const p = buildPassagePrompt(c, c.state.narrative!.scene!.id, 1, 500)!;
    const partials: string[] = [];
    const ok = await narratePassageWebLlm(fakeClient(['<think>plano</think>', 'O salão ', 'se abre.']), p, { onText: (t) => partials.push(t) });
    expect(ok.ok && ok.text).toBe('O salão se abre.');
    expect(partials.every((x) => !x.includes('plano'))).toBe(true);
    const ac = new AbortController();
    ac.abort();
    expect((await narratePassageWebLlm(fakeClient(['x']), p, { signal: ac.signal })).ok).toBe(false);
    expect(await narratePassageWebLlm(fakeClient(['x'], { finishReason: 'length' }), p)).toMatchObject({ ok: false, kind: 'cut' });
    expect(await narratePassageWebLlm(fakeClient([], { fail: 'GPU perdida' }), p)).toMatchObject({ ok: false, kind: 'failed' });
    expect(await narratePassageWebLlm(fakeClient(['x'], { status: { phase: 'idle' } as EngineStatus }), p)).toMatchObject({ ok: false, kind: 'refused' });
  });
});
