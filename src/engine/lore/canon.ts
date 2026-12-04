/**
 * Consultas puras à biblioteca canônica (etapa 7E). Sem React e sem I/O.
 *
 * Regras de honestidade e de spoiler:
 * - Só entra o que é PÚBLICO na data consultada (nada `secret`/`hidden`, nenhuma afirmação antes de
 *   `publicFrom`).
 * - Acontecimentos só entram se aconteceram ANTES do início da campanha: depois disso, o mundo da
 *   campanha pode ter divergido do cânone (o cânone é uma trajetória possível, não um roteiro).
 * - Cargos com data desconhecida valem só dentro do período coberto pelos livros (1991–1998).
 * - Com a fidelidade ao cânone em "sandbox", nada do cânone é usado.
 */
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { CharacterDefinition, EventDefinition, LoreDate, LoreEntity, TemporalValidity } from '@/types/lore';
import { fromWorldMinute } from '@/engine/time/calendar';

export interface Moment {
  year: number;
  month: number;
  day: number;
}

export const BOOKS_WINDOW = { from: 1991, to: 1998 } as const;

export function momentOf(minute: number): Moment {
  const d = fromWorldMinute(minute);
  return { year: d.year, month: d.month, day: d.day };
}

const key = (m: Moment) => m.year * 10000 + m.month * 100 + m.day;

/** Início (ou fim) mais provável de uma data da biblioteca, como chave comparável. */
function dateKey(d: LoreDate, edge: 'start' | 'end'): number | null {
  const y = edge === 'start' ? (d.year ?? d.earliestYear) : (d.year ?? d.latestYear);
  if (y === null) return null;
  const month = d.month ?? (edge === 'start' ? 1 : 12);
  const day = d.day ?? (edge === 'start' ? 1 : 31);
  return y * 10000 + month * 100 + day;
}

/** A validade cobre o momento? Limites desconhecidos (data sem ano) contam como abertos. */
export function validAt(v: TemporalValidity, m: Moment): boolean {
  const k = key(m);
  const from = v.from ? dateKey(v.from, 'start') : null;
  const to = v.to ? dateKey(v.to, 'end') : null;
  return (from === null || from <= k) && (to === null || k <= to);
}

function inBooksWindow(m: Moment): boolean {
  return m.year >= BOOKS_WINDOW.from && m.year <= BOOKS_WINDOW.to;
}


export function canonActive(c: CampaignRecord): boolean {
  return c.settings.rules.canonFidelity !== 'sandbox';
}

function alive(ch: CharacterDefinition, m: Moment): boolean {
  const born = ch.identity.birth ? dateKey(ch.identity.birth, 'start') : null;
  const died = ch.identity.death ? dateKey(ch.identity.death, 'end') : null;
  const k = key(m);
  if (died !== null && died < k) return false;
  if (born !== null) return k - born >= 18 * 10000;
  return inBooksWindow(m);
}

export interface StaffMember {
  id: string;
  name: string;
  post: string;
}

/** Quem ocupa cada cargo em Hogwarts no momento (pelas datas dos livros). */
export function hogwartsStaffAt(entities: readonly LoreEntity[], m: Moment): StaffMember[] {
  const out: StaffMember[] = [];
  for (const e of entities) {
    if (e.kind !== 'character' || !alive(e, m)) continue;
    for (const p of e.social.professions) {
      if (p.ref !== 'inst.hogwarts' || p.visibility !== 'public') continue;
      const open = !p.valid.from && !p.valid.to;
      if (open ? !inBooksWindow(m) : !validAt(p.valid, m)) continue;
      out.push({ id: e.id, name: e.names.display, post: p.value });
    }
  }
  return out;
}

/** Primeiro membro da equipe cujo cargo combina com o padrão. */
export function staffFor(staff: readonly StaffMember[], re: RegExp): StaffMember | null {
  return staff.find((s) => re.test(s.post)) ?? null;
}

/** Acontecimentos públicos anteriores ao início da campanha, do mais recente ao mais antigo. */
export function historyBefore(entities: readonly LoreEntity[], start: Moment, limit = 8): EventDefinition[] {
  const k = key(start);
  return entities
    .filter((e): e is EventDefinition => e.kind === 'event' && e.visibility === 'public' && (e.relevance === 'world' || e.relevance === 'regional'))
    .filter((e) => {
      const end = dateKey(e.end ?? e.date, 'end');
      return end !== null && end < k;
    })
    .sort((a, b) => (dateKey(b.date, 'start') ?? 0) - (dateKey(a.date, 'start') ?? 0))
    .slice(0, limit);
}

/** Afirmações públicas de instituições válidas agora e que já valiam no início da campanha. */
export function institutionFactsAt(entities: readonly LoreEntity[], start: Moment, now: Moment): string[] {
  const out: string[] = [];
  for (const e of entities) {
    if (e.kind !== 'institution' && e.kind !== 'organization') continue;
    if (e.visibility !== 'public') continue;
    for (const f of e.facts) {
      if (f.visibility !== 'public' || !validAt(f.valid, now) || !validAt(f.valid, start)) continue;
      if (f.publicFrom && (dateKey(f.publicFrom, 'start') ?? 0) > key(now)) continue;
      out.push(f.text);
    }
  }
  return out;
}

/**
 * Contexto da época para o narrador: quem dirige e ensina em Hogwarts e o que a sociedade bruxa
 * sabe da história recente. Lista curta de frases (entra como DADO, nunca como instrução).
 */
export function epochFor(entities: readonly LoreEntity[], c: CampaignRecord, max = 10): string[] {
  if (!canonActive(c)) return [];
  const now = momentOf(c.state.time.clock.now);
  const start = momentOf(c.state.time.clock.origin);
  const staff = hogwartsStaffAt(entities, now);
  const lines: string[] = [];
  const head = staffFor(staff, /^Diretor(a)? de Hogwarts/);
  if (head) lines.push(`Direção de Hogwarts: ${head.name}.`);
  const dada = staffFor(staff, /Defesa Contra as Artes das Trevas|Professora de Defesa/);
  if (dada) lines.push(`Professor(a) de Defesa Contra as Artes das Trevas: ${dada.name}.`);
  for (const t of institutionFactsAt(entities, start, now)) lines.push(t);
  for (const e of historyBefore(entities, start, max)) lines.push(`${e.date.year ?? '?'}: ${e.summary}`);
  return lines.slice(0, max);
}

/** Elenco canônico para os papéis genéricos dos acontecimentos (ex.: a professora que guia os alunos novos). */
export function canonCast(entities: readonly LoreEntity[], c: CampaignRecord, minute: number): Record<string, { name: string; role: string }> {
  if (!canonActive(c)) return {};
  const m = momentOf(minute);
  const staff = hogwartsStaffAt(entities, m);
  const out: Record<string, { name: string; role: string }> = {};
  const guide = staffFor(staff, /vice-diretora|Professora de Transfiguração/);
  if (guide) out.guia = { name: `Professora ${guide.name}`, role: 'vice-diretora' };
  const keeper = staffFor(staff, /Guardião das Chaves/);
  if (keeper) out.lanterna = { name: keeper.name, role: 'guarda-caça' };
  const librarian = staffFor(staff, /Bibliotecári/);
  if (librarian) out.bibliotecario = { name: `Madame ${librarian.name.split(' ').slice(-1)[0]}`, role: 'bibliotecária' };
  return out;
}
