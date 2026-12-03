/**
 * Arquivo histórico permanente (§45, §63–§66): converte as mudanças do estado confirmado
 * (etapas 3–4) em registros da memória, de forma determinística e idempotente.
 *
 * O estado da campanha mantém só uma janela recente (linha do tempo limitada, 200 eventos de
 * progressão…). Tudo o que sai da janela já foi copiado para cá — nada importante desaparece por
 * ficar antigo. Os ids derivam dos ids do motor, então rodar duas vezes não duplica.
 */
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { ChangeRecord, EntryDataOf, Importance } from '@/services/validation/memorySchemas';
import type { TimelineEntry } from '@/services/validation/timeSchemas';
import type { EntryInput } from './records';

export interface FactChange {
  entityId: string;
  property: string;
  value: string;
  at: number;
  title: string;
  tags: string[];
  importance: Importance;
}

export type ChangeInput = Omit<ChangeRecord, 'campaignId' | 'seq'>;

export interface ArchiveDelta {
  entries: EntryInput[];
  facts: FactChange[];
  changes: ChangeInput[];
}

const TL_IMPORTANCE: Record<TimelineEntry['category'], Importance> = {
  development: 'common', study: 'trivial', training: 'trivial', projects: 'common', appointments: 'common', 'routine-change': 'common',
  rank: 'important', birthday: 'relevant', event: 'relevant', advance: 'trivial', discovery: 'important', narrative: 'relevant',
};

const PROGRESSION_ARCHIVED = new Set(['numeric-tier-reached', 'rank-consolidated', 'limit-reached', 'talent-manifested', 'injury', 'rules-changed', 'luck-shift', 'evidence-registered']);

const minuteOfDate = (d: { year: number; month: number; day: number } | null, fallback: number, toMinute: (d: { year: number; month: number; day: number }) => number) => (d ? toMinute(d) : fallback);

export interface ArchiveOptions {
  nowIso: string;
  operationId: string;
  /** Conversão de data do jogo para minuto do mundo (injetada para manter o módulo puro e leve). */
  toMinute: (d: { year: number; month: number; day: number }) => number;
}

export function deriveArchive(prev: CampaignRecord | null, next: CampaignRecord, o: ArchiveOptions): ArchiveDelta {
  const entries: EntryInput[] = [];
  const facts: FactChange[] = [];
  const changes: ChangeInput[] = [];
  const pid = next.protagonistId;
  const now = next.state.time.clock.now;
  const rulesVersion = next.rulesVersion;
  const base = { entities: [pid], visibility: { level: 'protagonist' as const, knownBy: [pid], publicTitle: '' } };

  // Linha do tempo: novos registros ou contagens atualizadas.
  const prevTl = new Map((prev?.state.time.timeline ?? []).map((t) => [t.id, t]));
  for (const t of next.state.time.timeline) {
    const p = prevTl.get(t.id);
    if (p && p.count === t.count && p.until === t.until && p.text === t.text) continue;
    entries.push({
      ...base,
      id: `tl:${t.id}`,
      at: t.at,
      title: t.text,
      importance: t.milestone && TL_IMPORTANCE[t.category] === 'common' ? 'relevant' : TL_IMPORTANCE[t.category],
      tags: ['linha-do-tempo', t.category],
      source: { kind: 'engine', ref: o.operationId },
      data: { kind: 'event', category: t.category, until: t.until, count: t.count, milestone: t.milestone, rulesVersion } satisfies EntryDataOf<'event'>,
    });
  }

  // Eventos de progressão marcantes (etapa 3), com a versão das regras de cada um.
  const prevEv = new Set((prev?.state.mechanics.events ?? []).map((e) => `${e.id}|${e.count}`));
  for (const ev of next.state.mechanics.events) {
    if (!PROGRESSION_ARCHIVED.has(ev.type) || prevEv.has(`${ev.id}|${ev.count}`)) continue;
    entries.push({
      ...base,
      id: `prog:${ev.id}`,
      at: minuteOfDate(ev.worldDate, now, o.toMinute),
      title: ev.reason || ev.type,
      importance: ev.type === 'rank-consolidated' || ev.type === 'talent-manifested' ? 'important' : 'relevant',
      tags: ['progressao', ev.type],
      source: { kind: 'engine', ref: ev.operationId },
      data: { kind: 'event', category: 'development', until: null, count: ev.count, milestone: ev.type === 'rank-consolidated', rulesVersion: ev.rulesVersion },
    });
  }

  // Mudanças de rank → conquista derivada de acontecimento confirmado (nunca por abrir uma tela).
  const prevRanks = new Set((prev?.state.mechanics.history.rankChanges ?? []).map((r) => `${r.seq}|${r.kind}`));
  for (const r of next.state.mechanics.history.rankChanges) {
    if (prevRanks.has(`${r.seq}|${r.kind}`)) continue;
    const at = minuteOfDate(r.date, now, o.toMinute);
    const evId = `rank:${r.seq}:${r.kind}`;
    entries.push({
      ...base,
      id: evId,
      at,
      title: `Rank ${r.kind === 'consolidated' ? 'consolidado' : 'numérico'}: ${r.from} → ${r.to}`,
      importance: 'important',
      tags: ['rank'],
      source: { kind: 'engine', ref: o.operationId },
      data: { kind: 'event', category: 'achievement', until: null, count: 1, milestone: true, rulesVersion },
    });
    if (r.kind === 'consolidated') {
      entries.push({
        ...base,
        id: `ach:rank:${r.to}`,
        at,
        title: `Rank ${r.to} alcançado`,
        importance: 'important',
        tags: ['conquista', 'rank'],
        source: { kind: 'engine', ref: o.operationId },
        data: { kind: 'achievement', evidence: { kind: 'event', id: evId, rel: 'origin' } },
      });
    }
    facts.push({ entityId: pid, property: r.kind === 'consolidated' ? 'rank' : 'rank-numeric', value: r.to, at, title: `Rank ${r.kind === 'consolidated' ? '' : 'numérico '}${r.to}`.replace('  ', ' '), tags: ['rank'], importance: 'relevant' });
  }

  // Projetos: estado com validade temporal + histórico de alterações (abandonado continua abandonado).
  const prevProj = new Map((prev?.state.time.projects ?? []).map((p) => [p.id, p]));
  for (const p of next.state.time.projects) {
    const before = prevProj.get(p.id);
    if (before && before.status === p.status) continue;
    facts.push({ entityId: p.id, property: 'status', value: p.status, at: now, title: `Projeto ${p.name}`, tags: ['projeto'], importance: p.status === 'abandoned' || p.status === 'completed' ? 'important' : 'relevant' });
    changes.push({ id: `chg:project:${p.id}:${now}:${p.status}`, target: 'project', targetId: p.id, field: 'status', before: before?.status ?? '(novo)', after: p.status, at: now, realAt: o.nowIso, reason: p.statusReason ?? '', origin: 'engine', operationId: o.operationId });
    if (!before) {
      entries.push({ ...base, id: `proj:${p.id}:created`, at: now, title: `Projeto iniciado: ${p.name}`, importance: 'relevant', tags: ['projeto'], refs: [{ kind: 'project', id: p.id, rel: 'about' }], source: { kind: 'engine', ref: o.operationId }, data: { kind: 'event', category: 'projects', until: null, count: 1, milestone: false, rulesVersion } });
    }
  }

  // Rotinas: definição, pausas, abandono (o detalhe trivial de cada ocorrência fica agregado no motor).
  const prevRt = new Map((prev?.state.time.routines ?? []).map((r) => [r.id, r]));
  for (const r of next.state.time.routines) {
    const before = prevRt.get(r.id);
    if (before && before.status === r.status) continue;
    changes.push({ id: `chg:routine:${r.id}:${now}:${r.status}`, target: 'routine', targetId: r.id, field: 'status', before: before?.status ?? '(nova)', after: r.status, at: now, realAt: o.nowIso, reason: r.statusReason ?? '', origin: r.statusBy === 'engine' ? 'engine' : 'player', operationId: o.operationId });
    facts.push({ entityId: r.id, property: 'status', value: r.status, at: now, title: `Rotina ${r.name}`, tags: ['rotina'], importance: r.status === 'abandoned' ? 'relevant' : 'common' });
  }

  // Compromissos (agenda da etapa 4 — sem duplicar o compromisso, só o que aconteceu com ele).
  const prevAp = new Map((prev?.state.time.appointments ?? []).map((a) => [a.id, a]));
  for (const a of next.state.time.appointments) {
    const before = prevAp.get(a.id);
    if (before && before.status === a.status && before.start === a.start) continue;
    if (before) changes.push({ id: `chg:appointment:${a.id}:${now}:${a.status}:${a.start}`, target: 'appointment', targetId: a.id, field: before.status !== a.status ? 'status' : 'start', before: before.status !== a.status ? before.status : String(before.start), after: before.status !== a.status ? a.status : String(a.start), at: now, realAt: o.nowIso, reason: a.statusReason ?? '', origin: 'engine', operationId: o.operationId });
    if (a.status === 'missed' || a.status === 'done' || a.status === 'cancelled') {
      entries.push({
        ...base,
        id: `appt:${a.id}:${a.status}`,
        at: a.status === 'cancelled' ? now : a.start,
        title: `${a.status === 'missed' ? 'Ausência' : a.status === 'done' ? 'Compromisso cumprido' : 'Compromisso cancelado'}: ${a.title}`,
        importance: a.status === 'missed' ? 'relevant' : 'common',
        tags: ['compromisso', a.status],
        entities: [pid, ...a.participants],
        refs: [{ kind: 'appointment', id: a.id, rel: 'about' }],
        source: { kind: 'engine', ref: o.operationId },
        data: { kind: 'event', category: 'appointments', until: a.start + a.durationMinutes, count: 1, milestone: false, rulesVersion },
      });
    }
  }

  // Decisões dos acontecimentos (etapa 4): registradas com as opções disponíveis, não só a escolha.
  const prevDec = new Map((prev?.state.time.decisions ?? []).map((d) => [d.id, d]));
  for (const d of next.state.time.decisions) {
    const before = prevDec.get(d.id);
    if (before && before.status === d.status) continue;
    const chosen = d.options.find((x) => x.id === d.choiceId);
    entries.push({
      ...base,
      id: `dec:${d.id}`,
      at: d.resolvedAt ?? d.createdAt,
      title: d.prompt.slice(0, 200),
      text: chosen ? `Escolha: ${chosen.label}` : 'Aguardando escolha.',
      importance: d.required ? 'important' : 'relevant',
      tags: ['decisao'],
      refs: [{ kind: 'time-event', id: d.eventId, rel: 'origin' }],
      source: { kind: 'engine', ref: o.operationId },
      data: {
        kind: 'decision',
        situation: d.prompt,
        participants: [pid],
        options: d.options.map((x) => ({ id: x.id, label: x.label, available: true })),
        choiceId: d.choiceId,
        customAction: '',
        result: chosen ? chosen.label : '',
        immediate: [],
        pendingConsequences: [],
        state: d.status === 'resolved' ? 'resolved' : 'pending',
      },
    });
  }
  return { entries, facts, changes };
}
