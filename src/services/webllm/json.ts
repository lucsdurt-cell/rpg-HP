import { parseLimitedJson } from '@/services/validation/aiSchemas';

/**
 * Lê JSON produzido por um modelo local. Aplica os mesmos limites de tamanho e profundidade do
 * proxy; se o texto vier com cercas de código ou comentário em volta, tenta extrair o objeto e
 * marca `recovered` (a interface e o relatório registram a recuperação).
 */
export function parseModelJson(text: string): { ok: true; value: unknown; recovered: boolean } | { ok: false; error: string } {
  const direct = parseLimitedJson(text.trim());
  if (direct.ok) return { ok: true, value: direct.value, recovered: false };
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const braces = text.indexOf('{') >= 0 ? text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1) : '';
  for (const candidate of [fence?.[1], braces]) {
    if (!candidate) continue;
    const r = parseLimitedJson(candidate.trim());
    if (r.ok) return { ok: true, value: r.value, recovered: true };
  }
  return { ok: false, error: direct.error };
}
