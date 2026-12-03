/**
 * Modelos de exibição da etapa 5 (puros, sem I/O): rótulos, datas por extenso e cartões de
 * campanha/checkpoint. Os componentes só exibem o que sai daqui — nunca calculam regras.
 */
import type { EntryKind, Importance, MemoryEntry } from '@/services/validation/memorySchemas';
import type { CampaignMeta, Checkpoint, CheckpointKind, IntegrityProblem, SaveMode } from '@/services/validation/persistenceSchemas';
import { BACKUP_KINDS } from '@/services/validation/persistenceSchemas';
import { fromWorldMinute } from '@/engine/time/calendar';
import { PROMISE_STATE_LABEL } from './promises';
import type { VisibleEntry } from './visibility';
import type { TimeState } from '@/services/validation/timeSchemas';
import { APPOINTMENT_STATUS_LABEL, PROJECT_STATUS_LABEL } from '@/engine/time/presentation/labels';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = (n: number) => String(n).padStart(2, '0');

export const longDate = (d: { day: number; month: number; year: number }) => `${d.day} de ${MONTHS[d.month - 1] ?? '?'} de ${d.year}`;
export function worldMinuteLabel(m: number | null, withTime = false): string {
  if (m === null) return 'Sem data';
  const d = fromWorldMinute(m);
  return withTime ? `${longDate(d)}, ${pad(d.hour)}:${pad(d.minute)}` : longDate(d);
}
/** Data/hora real (do aparelho) de um ISO salvo. */
export function realDateLabel(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  return new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
export function playTimeLabel(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'menos de 1 min';
  const h = Math.floor(min / 60);
  return h > 0 ? `${h} h ${min % 60} min` : `${min} min`;
}

export const ENTRY_KIND_LABEL: Record<EntryKind, string> = {
  memory: 'Memória',
  knowledge: 'Conhecimento',
  fact: 'Fato',
  event: 'Acontecimento',
  decision: 'Decisão',
  consequence: 'Consequência',
  promise: 'Promessa',
  objective: 'Objetivo',
  journal: 'Anotação',
  chapter: 'Capítulo',
  arc: 'Saga',
  summary: 'Resumo',
  person: 'Pessoa',
  item: 'Objeto',
  achievement: 'Conquista',
  'relationship-event': 'Relacionamento',
};

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  trivial: 'Trivial',
  common: 'Comum',
  relevant: 'Relevante',
  important: 'Importante',
  fundamental: 'Fundamental',
};
export const IMPORTANCE_TONE: Record<Importance, 'neutral' | 'accent' | 'warning'> = {
  trivial: 'neutral',
  common: 'neutral',
  relevant: 'accent',
  important: 'accent',
  fundamental: 'warning',
};

export const CHECKPOINT_KIND_LABEL: Record<CheckpointKind, string> = {
  manual: 'Salvamento manual',
  auto: 'Automático',
  creation: 'Criação do personagem',
  'pre-advance': 'Antes de avanço longo',
  'post-advance': 'Após avanço longo',
  period: 'Fim de período',
  'pre-restore': 'Backup antes de restaurar',
  'pre-migration': 'Backup antes de migração',
  'pre-import': 'Backup antes de importação',
  'pre-delete': 'Backup antes de exclusão',
};

export const SAVE_MODE_LABEL: Record<SaveMode, string> = {
  free: 'Livre (salvar e restaurar à vontade)',
  restricted: 'Restrito (restaurações limitadas)',
  hardcore: 'Permanente (sem voltar no tempo)',
  custom: 'Personalizado',
};

export const INTEGRITY_LABEL: Record<CampaignMeta['integrity']['status'], { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  ok: { label: 'Íntegra', tone: 'success' },
  warning: { label: 'Com avisos', tone: 'warning' },
  damaged: { label: 'Danificada', tone: 'danger' },
  unknown: { label: 'Não verificada', tone: 'neutral' },
};

export const PROBLEM_KIND_LABEL: Record<IntegrityProblem['kind'], string> = {
  schema: 'Esquema inválido',
  'incomplete-migration': 'Migração incompleta',
  'missing-reference': 'Referência ausente',
  'corrupt-record': 'Registro corrompido',
  storage: 'Falha de armazenamento',
  'interrupted-operation': 'Operação interrompida',
  version: 'Versão incompatível',
  checksum: 'Soma de verificação divergente',
  'duplicate-id': 'Identificador duplicado',
  chronology: 'Cronologia impossível',
  contradiction: 'Contradição',
  limits: 'Valor fora dos limites',
};

export interface CampaignCardView {
  id: string;
  name: string;
  protagonist: string;
  date: string;
  age: string;
  rank: string;
  house: string | null;
  era: string;
  lastSaved: string;
  playTime: string;
  integrity: { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral'; summary: string };
  archived: boolean;
  damaged: boolean;
  branchOf: string | null;
  policy: string;
  version: string;
}

/** Cartão de campanha a partir de metadados resumidos (nunca da campanha inteira, §100). */
export function campaignCard(m: CampaignMeta): CampaignCardView {
  const integ = INTEGRITY_LABEL[m.integrity.status];
  return {
    id: m.id,
    name: m.name,
    protagonist: m.protagonistName || '—',
    date: longDate(m.currentDate),
    age: m.age === null ? '—' : `${m.age} ${m.age === 1 ? 'ano' : 'anos'}`,
    rank: m.rank || '—',
    house: m.house,
    era: m.eraLabel,
    lastSaved: realDateLabel(m.lastSavedAt),
    playTime: playTimeLabel(m.playTimeMs),
    integrity: { ...integ, summary: m.integrity.summary },
    archived: m.lifecycle === 'archived',
    damaged: m.lifecycle === 'damaged' || m.integrity.status === 'damaged',
    branchOf: m.branch ? `Ramificação de "${m.branch.fromName}"` : null,
    policy: SAVE_MODE_LABEL[m.policy.mode],
    version: `app ${m.versions.app} · esquema ${m.versions.schema} · regras ${m.versions.rules}`,
  };
}

export interface CheckpointView {
  id: string;
  kind: CheckpointKind;
  kindLabel: string;
  name: string;
  description: string;
  pinned: boolean;
  backup: boolean;
  created: string;
  world: string;
  details: string;
  size: string;
  version: string;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1).replace('.', ',')} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1048576).toFixed(1).replace('.', ',')} MB`;
  return `${(n / 1073741824).toFixed(2).replace('.', ',')} GB`;
}

export function checkpointView(c: Checkpoint): CheckpointView {
  return {
    id: c.id,
    kind: c.kind,
    kindLabel: CHECKPOINT_KIND_LABEL[c.kind],
    name: c.name,
    description: c.description,
    pinned: c.pinned,
    backup: BACKUP_KINDS.includes(c.kind),
    created: realDateLabel(c.createdAt),
    world: worldMinuteLabel(c.worldMinute, true),
    details: [c.protagonistName, c.rank && `Rank ${c.rank}`, c.location].filter(Boolean).join(' · '),
    size: formatBytes(c.sizeBytes),
    version: `app ${c.versions.app} · esquema ${c.versions.schema}`,
  };
}

/** Explica, antes da confirmação, o que uma restauração muda sob a política da campanha. */
export function restoreNotice(m: Pick<CampaignMeta, 'policy'>, voluntary: boolean): { allowed: boolean; text: string } {
  const p = m.policy;
  if (!voluntary) return { allowed: true, text: 'Recuperação técnica: não conta no limite de restaurações.' };
  if (p.restoreLimit === 0) return { allowed: false, text: 'As regras desta campanha (salvamento permanente) não permitem voltar a um ponto anterior por escolha.' };
  if (p.restoreLimit !== null) {
    const left = Math.max(0, p.restoreLimit - p.restoresUsed);
    return { allowed: left > 0, text: left > 0 ? `Restaurações restantes: ${left} de ${p.restoreLimit}.` : `Limite de restaurações atingido (${p.restoreLimit}).` };
  }
  return { allowed: true, text: 'Restaurações ilimitadas nesta campanha.' };
}

/** Linha de lista para um registro visível (pesquisa, memórias, linha do tempo). */
export interface EntryRowView {
  id: string;
  kind: EntryKind;
  kindLabel: string;
  title: string;
  date: string;
  importance: Importance;
  importanceLabel: string;
  status: string | null;
  partial: boolean;
  pinned: boolean;
  snippet: string;
}

export function entryStatus(e: MemoryEntry): string | null {
  const d = e.data;
  switch (d.kind) {
    case 'promise':
      return PROMISE_STATE_LABEL[d.state];
    case 'objective':
      return d.state === 'active' ? 'Ativo' : d.state === 'completed' ? 'Concluído' : 'Abandonado';
    case 'consequence':
      return d.state === 'pending' ? 'Pendente' : d.state === 'resolved' ? 'Resolvida' : 'Cancelada';
    case 'decision':
      return d.state === 'pending' ? 'Pendente' : 'Decidida';
    case 'fact':
      return d.state === 'current' ? 'Atual' : d.state === 'superseded' ? 'Substituído' : d.state === 'historical' ? 'Histórico' : d.state === 'invalidated' ? 'Invalidado' : 'Desconhecido';
    case 'chapter':
      return d.state;
    default:
      return null;
  }
}

export function entryRow(v: VisibleEntry, snippet = ''): EntryRowView {
  const e = v.entry;
  return {
    id: e.id,
    kind: e.kind,
    kindLabel: ENTRY_KIND_LABEL[e.kind],
    title: v.title,
    date: worldMinuteLabel(e.at),
    importance: e.importance,
    importanceLabel: IMPORTANCE_LABEL[e.importance],
    status: v.access === 'full' ? entryStatus(e) : null,
    partial: v.access === 'partial',
    pinned: e.pinned,
    snippet: v.access === 'full' ? snippet || v.text.slice(0, 220) : '',
  };
}

/* ---------------- Compromissos e projetos (fonte: agenda/projetos da etapa 4, sem duplicação) ---------------- */

export interface CommitmentView {
  id: string;
  title: string;
  when: string;
  status: string;
  participants: number;
  notes: string;
}

/** Compromissos futuros e concluídos a partir da agenda (§106). */
export function commitmentsView(time: TimeState): { upcoming: CommitmentView[]; past: CommitmentView[] } {
  const now = time.clock.now;
  const toView = (a: TimeState['appointments'][number]): CommitmentView => ({
    id: a.id,
    title: a.title,
    when: worldMinuteLabel(a.start, true),
    status: APPOINTMENT_STATUS_LABEL[a.status],
    participants: a.participants.length,
    notes: a.notes,
  });
  const upcoming = time.appointments.filter((a) => a.start >= now && ['planned', 'confirmed', 'postponed', 'blocked'].includes(a.status)).sort((a, b) => a.start - b.start);
  const past = time.appointments.filter((a) => a.start < now || ['done', 'missed', 'cancelled'].includes(a.status)).sort((a, b) => b.start - a.start);
  return { upcoming: upcoming.map(toView), past: past.slice(0, 100).map(toView) };
}

export function projectsListView(time: TimeState): { id: string; title: string; status: string; objective: string }[] {
  return time.projects.map((p) => ({ id: p.id, title: p.name, status: PROJECT_STATUS_LABEL[p.status], objective: p.objective }));
}

/** Período "até agora" para gerar um resumo sob demanda (dias do mundo, aproximação declarada). */
export function summaryPeriod(level: 'week' | 'month' | 'year' | 'decade', now: number): { start: number; end: number; label: string } {
  const days = level === 'week' ? 7 : level === 'month' ? 30 : level === 'year' ? 365 : 3652;
  const start = Math.max(0, now - days * 1440);
  return { start, end: now + 1, label: `${worldMinuteLabel(start)} a ${worldMinuteLabel(now)}` };
}
