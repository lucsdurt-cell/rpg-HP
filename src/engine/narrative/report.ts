/**
 * Relatório mecânico de um passo (etapa 6, §81–§82). Puro. Só DIFERENÇAS REAIS entre o estado
 * antes e depois do motor — nada estimado, nada inventado para impressionar.
 */
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { formatDurationMinutes } from '@/engine/time/duration';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';

const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });

export function mechanicalReport(before: CharacterMechanics, after: CharacterMechanics, minutes: number): string[] {
  const out: string[] = [];
  if (minutes > 0) out.push(`Duração: ${formatDurationMinutes(minutes)}.`);
  for (const id of ATTRIBUTE_IDS) {
    const d = (after.attributes[id].units - before.attributes[id].units) / FIXED_SCALE;
    if (Math.abs(d) >= 0.0001) out.push(`${ATTRIBUTE_INFO[id].label}: ${d > 0 ? '+' : ''}${fmt(d, 4)} (progresso confirmado).`);
    const pend = (after.attributes[id].pending - before.attributes[id].pending) / FIXED_SCALE;
    if (pend >= 0.0001) out.push(`${ATTRIBUTE_INFO[id].label}: ${fmt(pend, 4)} de progresso pendente de consolidação.`);
  }
  const e0 = before.vitals.energyCenti / 100;
  const e1 = after.vitals.energyCenti / 100;
  if (Math.abs(e1 - e0) >= 0.01) out.push(`Energia mágica: ${fmt(e0)} → ${fmt(e1)} PM.`);
  for (const k of ['physical', 'mental', 'magical'] as const) {
    const f0 = before.vitals.fatigue[k] / 100;
    const f1 = after.vitals.fatigue[k] / 100;
    if (Math.abs(f1 - f0) >= 0.1) out.push(`Fadiga ${k === 'physical' ? 'física' : k === 'mental' ? 'mental' : 'mágica'}: ${fmt(f0, 1)} → ${fmt(f1, 1)}.`);
  }
  return out.slice(0, 20);
}
