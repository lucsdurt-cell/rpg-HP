/**
 * Romance com consentimento e regras de idade (etapa 9, bloco 9G, §61–§69). Puro.
 *
 * Regras que NUNCA podem ser desligadas:
 *  - nada romântico abaixo da idade mínima; entre menores, diferença máxima pequena;
 *  - nunca entre adulto e menor; nunca entre quem tem autoridade e quem está sob ela
 *    (professor/aluno, diretor, mentor/aprendiz, empregador/empregado);
 *  - nunca entre familiares;
 *  - conteúdo sempre inocente entre adolescentes (paixão, timidez, convite para passear).
 * Interesse romântico é sentimento de quem sente: nasce devagar, pode não ser correspondido e
 * nunca é forçado. Um pedido só é aceito com interesse e confiança PRÓPRIOS de quem recebe.
 */
import { NpcRules } from '@/data/rules/npcRules';
import type { BondTagId } from '@/data/npc/vocabulary';
import type { SocialEdge } from '@/services/validation/socialSchemas';

export interface RomanceParty {
  age: number | null;
  role: string;
  /** Perfil de disponibilidade romântica (só referência; nunca garante nada). */
  availability: 'open' | 'reserved' | 'not-applicable';
}

const AUTHORITY: readonly BondTagId[] = ['teacher', 'student', 'headmaster', 'mentor', 'apprentice', 'employer', 'employee', 'family', 'parent', 'child', 'sibling', 'twin'];

export type RomanceBlock = 'disabled' | 'unknown-age' | 'too-young' | 'age-gap' | 'adult-minor' | 'authority' | 'family' | 'not-applicable' | null;

export const ROMANCE_BLOCK_LABEL: Record<Exclude<RomanceBlock, null>, string> = {
  disabled: 'Romance desligado nas configurações.',
  'unknown-age': 'Idade desconhecida: por segurança, nada romântico.',
  'too-young': 'Jovem demais para qualquer romance.',
  'age-gap': 'Diferença de idade grande demais entre menores.',
  'adult-minor': 'Nunca entre adulto e menor de idade.',
  authority: 'Existe uma relação de autoridade entre as pessoas.',
  family: 'São da mesma família.',
  'not-applicable': 'Não está aberto a romance.',
};

/** Bloqueio absoluto (null = permitido em tese; ainda depende de sentimentos dos dois). */
export function romanceBlock(a: RomanceParty, b: RomanceParty, tagsAB: readonly BondTagId[], tagsBA: readonly BondTagId[], enabled: boolean): RomanceBlock {
  const R = NpcRules.romance;
  if (!enabled) return 'disabled';
  if (a.age === null || b.age === null) return 'unknown-age';
  if (a.age < R.minCrushAge || b.age < R.minCrushAge) return 'too-young';
  const aMinor = a.age < R.adultAge;
  const bMinor = b.age < R.adultAge;
  if (aMinor !== bMinor) return 'adult-minor';
  if (aMinor && Math.abs(a.age - b.age) > R.maxMinorAgeGap) return 'age-gap';
  const tags = [...tagsAB, ...tagsBA];
  if (tags.some((t) => t === 'family' || t === 'parent' || t === 'child' || t === 'sibling' || t === 'twin')) return 'family';
  if (tags.some((t) => AUTHORITY.includes(t))) return 'authority';
  // Professores, diretores e funcionários nunca com alunos (mesmo sem vínculo gravado).
  const staff = (r: string) => r === 'teacher' || r === 'headmaster' || r === 'staff';
  if ((staff(a.role) && b.role === 'student') || (staff(b.role) && a.role === 'student')) return 'authority';
  if (a.availability === 'not-applicable' || b.availability === 'not-applicable') return 'not-applicable';
  return null;
}

/** Namoro (não só paixão) exige idade mínima de namoro dos dois. */
export function canDate(a: RomanceParty, b: RomanceParty): boolean {
  return (a.age ?? 0) >= NpcRules.romance.minDatingAge && (b.age ?? 0) >= NpcRules.romance.minDatingAge;
}

/**
 * Crescimento do interesse romântico de quem sente (A→B), por semana de convivência. Só nasce
 * com afinidade, conforto e familiaridade mínimos; a compatibilidade e um sorteio decidem o ritmo.
 */
export function growInterest(e: SocialEdge, compat: number, roll: number, availability: RomanceParty['availability']): number {
  const I = NpcRules.romance.interest;
  const d = e.dims;
  if ((d.affinity ?? 0) < I.affinity || (d.comfort ?? 0) < I.comfort || (d.familiarity ?? 0) < I.familiarity) return 0;
  const openness = availability === 'open' ? 1 : 0.5;
  if (roll > 0.35 * compat * openness) return 0;
  const before = d.romance ?? 0;
  d.romance = Math.min(100, Math.round((before + 1.5 + 2 * compat) * 10) / 10);
  return d.romance - before;
}

export type AskOutAnswer = 'accept' | 'not-now' | 'decline';

/** Resposta a um pedido: depende SÓ dos sentimentos de quem recebe (B→A). */
export function answerAskOut(receiverView: SocialEdge | undefined): AskOutAnswer {
  const A = NpcRules.romance.accept;
  const d = receiverView?.dims ?? {};
  if ((d.romance ?? 0) >= A.romance && (d.trust ?? 0) >= A.trust) return 'accept';
  if ((d.affection ?? 0) >= 40 && (d.romance ?? 0) >= 20) return 'not-now';
  return 'decline';
}
