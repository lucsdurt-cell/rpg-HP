/**
 * Validação semântica (§27–§28, §56): além do esquema Zod, verifica referências, limites,
 * identificadores únicos, cronologia e contradições estruturais. Nunca corrige sozinho.
 */
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { MemoryEntry } from '@/services/validation/memorySchemas';
import type { IntegrityProblem, IntegrityReport } from '@/services/validation/persistenceSchemas';
import { chronologyContradictions, factContradictions, isFact, narrativeContradictions } from './facts';

const dupes = (ids: readonly string[]) => {
  const seen = new Set<string>();
  const out = new Set<string>();
  for (const id of ids) (seen.has(id) ? out : seen).add(id);
  return [...out];
};

export function checkCampaignState(c: CampaignRecord): IntegrityProblem[] {
  const p: IntegrityProblem[] = [];
  const t = c.state.time;
  const m = c.state.mechanics;
  if (m.characterId !== c.protagonistId) p.push({ kind: 'missing-reference', severity: 'error', message: 'O estado mecânico pertence a outro personagem.', ref: 'state.mechanics.characterId' });
  if (c.state.protagonist.id !== c.protagonistId) p.push({ kind: 'missing-reference', severity: 'error', message: 'O protagonista não corresponde à campanha.', ref: 'state.protagonist.id' });
  const v = m.vitals as unknown as Record<string, unknown>;
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === 'number' && (!Number.isFinite(val) || val < 0)) p.push({ kind: 'limits', severity: 'error', message: `Valor vital inválido: ${k}.`, ref: `vitals.${k}` });
  }
  for (const [label, list] of [['rotinas', t.routines.map((r) => r.id)], ['compromissos', t.appointments.map((a) => a.id)], ['projetos', t.projects.map((x) => x.id)], ['acontecimentos', t.events.map((e) => e.id)]] as const) {
    for (const d of dupes(list)) p.push({ kind: 'duplicate-id', severity: 'error', message: `Identificador repetido em ${label}: ${d}.`, ref: d });
  }
  const projectIds = new Set(t.projects.map((x) => x.id));
  for (const r of t.routines) {
    for (const pid of r.projectIds) if (!projectIds.has(pid)) p.push({ kind: 'missing-reference', severity: 'warning', message: `A rotina "${r.name}" aponta para um projeto inexistente.`, ref: `routine:${r.id}` });
  }
  if (t.clock.now < t.clock.origin) p.push({ kind: 'chronology', severity: 'error', message: 'O relógio está antes da origem da campanha.', ref: 'time.clock' });
  if (t.advance?.status === 'running') p.push({ kind: 'interrupted-operation', severity: 'warning', message: 'Havia um avanço do tempo em execução quando a campanha foi salva.', ref: t.advance.id });
  // Rotina abandonada ainda no plano do dia = contradição de estado.
  const abandoned = new Set(t.routines.filter((r) => r.status === 'abandoned').map((r) => r.id));
  for (const seg of t.dayPlan?.segments ?? []) {
    if (seg.sourceKind === 'routine' && abandoned.has(seg.sourceId) && seg.start >= t.clock.now)
      p.push({ kind: 'contradiction', severity: 'warning', message: 'Uma rotina abandonada aparece no plano do dia.', ref: `routine:${seg.sourceId}` });
  }
  return p;
}

export function checkMemory(entries: readonly MemoryEntry[]): IntegrityProblem[] {
  const p: IntegrityProblem[] = [];
  for (const d of dupes(entries.map((e) => e.id))) p.push({ kind: 'duplicate-id', severity: 'error', message: `Registro repetido: ${d}.`, ref: d });
  const memIds = new Set(entries.map((e) => e.id));
  const memoryKinds = new Set(['memory', 'knowledge', 'fact', 'event', 'decision', 'consequence', 'promise', 'objective', 'journal', 'chapter', 'arc', 'summary', 'person', 'item', 'achievement', 'relationship-event']);
  for (const e of entries) {
    for (const r of e.refs) {
      if (memoryKinds.has(r.kind) && !memIds.has(r.id)) p.push({ kind: 'missing-reference', severity: 'warning', message: `"${e.title}" referencia um registro ausente (${r.id}).`, ref: e.id });
    }
    if (e.data.kind === 'achievement' && !memIds.has(e.data.evidence.id) && e.data.evidence.kind === 'event')
      p.push({ kind: 'missing-reference', severity: 'warning', message: `A conquista "${e.title}" não tem o acontecimento de origem.`, ref: e.id });
  }
  const facts = entries.filter(isFact);
  for (const c of [...factContradictions(facts), ...narrativeContradictions(entries, facts), ...chronologyContradictions(entries)]) {
    p.push({ kind: c.kind === 'chronology' ? 'chronology' : 'contradiction', severity: 'warning', message: c.message, ref: c.refs.join(',') });
  }
  return p;
}

export function reportOf(problems: IntegrityProblem[], counts: Record<string, number>, nowIso: string): IntegrityReport {
  const status = problems.some((x) => x.severity === 'error') ? 'damaged' : problems.some((x) => x.severity === 'warning') ? 'warning' : 'ok';
  return { status, checkedAt: nowIso, problems: problems.slice(0, 200), counts };
}
