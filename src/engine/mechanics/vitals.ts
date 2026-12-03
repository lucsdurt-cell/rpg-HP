/**
 * Energia mágica, saúde e fadiga (etapa 3). Máximos são sempre derivados; o estado salva
 * apenas os valores atuais (centésimos inteiros). Recuperação SÓ acontece com duração de jogo
 * informada explicitamente (etapa 4: calendário) — nunca pelo relógio real.
 */
import {
  EnergyRules,
  FatigueRules,
  RecoveryRules,
  VitalRules,
} from '@/data/rules/mechanicsRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { activeTalentEffects, scaledMultiplier, type EngineCharacter } from './character';
import { attributeView, FATIGUE_KINDS, fatigueValue, type FatigueKind } from './attributes';
import { clamp } from './curve';
import { resolveValue } from './modifiers';

type Char = Pick<EngineCharacter, 'traits' | 'mechanics'>;

export function talentMultiplier(c: Char, type: 'energy-capacity' | 'energy-recovery'): number {
  let m = 1;
  for (const e of activeTalentEffects(c.traits)) if (e.effect.type === type) m *= scaledMultiplier(e.effect.multiplier, e.strength);
  return m;
}

/** Energia máxima (PM) = Reserva mágica efetiva × fator de conversão × talento; modificadores 'energyMax'. */
export function energyMax(c: Char): number {
  const reserve = attributeView(c, 'magicalReserve', { includeFatigue: false }).effective;
  const raw = Math.max(EnergyRules.minimumMax, reserve * EnergyRules.conversionFactor * talentMultiplier(c, 'energy-capacity'));
  return resolveValue(raw, 'energyMax', c.mechanics.modifiers, { techMax: 1e8 }).effective;
}

/** Saúde máxima = base + K·√(Constituição efetiva): sublinear, nunca invulnerável. */
export function healthMax(c: Char): number {
  const con = attributeView(c, 'constitution', { includeFatigue: false }).effective;
  const raw = VitalRules.healthBase + VitalRules.healthK * Math.sqrt(Math.max(0, con));
  return resolveValue(raw, 'healthMax', c.mechanics.modifiers, { techMax: 1e8 }).effective;
}

export const energyCurrent = (m: CharacterMechanics) => m.vitals.energyCenti / 100;
export const healthCurrent = (m: CharacterMechanics) => m.vitals.healthCenti / 100;
export const energyReserved = (m: CharacterMechanics) => m.vitals.sustained.reduce((s, x) => s + x.energyCenti, 0) / 100;
export const energyAvailable = (m: CharacterMechanics) => Math.max(0, energyCurrent(m) - energyReserved(m));

export type EnergyState = 'normal' | 'reduced' | 'low' | 'critical' | 'exhausted';
export const ENERGY_STATE_LABEL: Record<EnergyState, string> = {
  normal: 'Normal', reduced: 'Reduzida', low: 'Baixa', critical: 'Crítica', exhausted: 'Esgotada',
};

export function energyState(c: Char): EnergyState {
  const max = energyMax(c);
  const avail = energyAvailable(c.mechanics);
  if (avail <= 0) return 'exhausted';
  const r = avail / max;
  if (r >= EnergyRules.states.reduced) return 'normal';
  if (r >= EnergyRules.states.low) return 'reduced';
  if (r >= EnergyRules.states.critical) return 'low';
  return 'critical';
}

export type HealthState = 'healthy' | 'hurt' | 'badly-hurt' | 'critical' | 'incapacitated';
export const HEALTH_STATE_LABEL: Record<HealthState, string> = {
  healthy: 'Saudável', hurt: 'Ferido', 'badly-hurt': 'Gravemente ferido', critical: 'Estado crítico', incapacitated: 'Incapacitado',
};

export function healthState(c: Char): HealthState {
  const r = healthCurrent(c.mechanics) / healthMax(c);
  if (r <= 0) return 'incapacitated';
  if (r >= VitalRules.healthStates.hurt) return 'healthy';
  if (r >= VitalRules.healthStates.badlyHurt) return 'hurt';
  if (r >= VitalRules.healthStates.critical) return 'badly-hurt';
  return 'critical';
}

export type FatigueState = 'rested' | 'productive' | 'tired' | 'overloaded' | 'exhausted';
export const FATIGUE_STATE_LABEL: Record<FatigueState, string> = {
  rested: 'Descansado', productive: 'Produtivo', tired: 'Cansado', overloaded: 'Sobrecarregado', exhausted: 'Exausto',
};

export function fatigueStateOf(value: number): FatigueState {
  const s = FatigueRules.states;
  if (value >= s.exhausted) return 'exhausted';
  if (value >= s.overloaded) return 'overloaded';
  if (value >= s.tired) return 'tired';
  if (value >= s.productive) return 'productive';
  return 'rested';
}

export const overallFatigueState = (m: CharacterMechanics): FatigueState =>
  fatigueStateOf(Math.max(...FATIGUE_KINDS.map((k) => fatigueValue(m, k))));

/** Resistência à fadiga (logarítmica: alta constituição/vontade/controle ajuda, sem anular). */
export function fatigueResistance(c: Char, kind: FatigueKind): number {
  const attr = FatigueRules.resistanceAttribute[kind];
  const x = attributeView(c, attr, { includeFatigue: false }).effective;
  return 1 + FatigueRules.resistance.a * Math.log10(1 + x / FatigueRules.resistance.b);
}

/** Produtividade sob fadiga combinada (média ponderada pelas cargas da atividade — aplicada uma vez). */
export function fatigueProductivity(m: CharacterMechanics, loads: Record<FatigueKind, number>): { factor: number; combined: number } {
  const total = loads.physical + loads.mental + loads.magical;
  const combined = total > 0 ? FATIGUE_KINDS.reduce((s, k) => s + loads[k] * fatigueValue(m, k), 0) / total : 0;
  const { free, floor } = FatigueRules.productivity;
  const factor = combined <= free ? 1 : 1 - (1 - floor) * clamp((combined - free) / (100 - free), 0, 1);
  return { factor, combined };
}

/** Recorta energia e saúde atuais aos máximos (ex.: após perda temporária de capacidade). */
export function normalizeVitals(c: Char): CharacterMechanics {
  const m = c.mechanics;
  const eMax = Math.round(energyMax(c) * 100);
  const hMax = Math.round(healthMax(c) * 100);
  const energyCenti = clamp(m.vitals.energyCenti, 0, eMax);
  const healthCenti = clamp(m.vitals.healthCenti, 0, hMax);
  if (energyCenti === m.vitals.energyCenti && healthCenti === m.vitals.healthCenti) return m;
  return { ...m, vitals: { ...m.vitals, energyCenti, healthCenti } };
}

/** Preenche energia e saúde no máximo (personagem recém-criado). */
export function withFullVitals(c: Char): CharacterMechanics {
  return {
    ...c.mechanics,
    vitals: { ...c.mechanics.vitals, energyCenti: Math.round(energyMax(c) * 100), healthCenti: Math.round(healthMax(c) * 100) },
  };
}

export type RestKind = 'sleep' | 'rest' | 'active-recovery';
export type RestQuality = 'poor' | 'adequate' | 'good' | 'excellent';

export interface RecoveryResult {
  mechanics: CharacterMechanics;
  energyRecovered: number;
  healthRecovered: number;
  fatigueReduced: Record<FatigueKind, number>;
}

/**
 * Recuperação durante um período de descanso AUTORIZADO (duração explícita em horas de jogo).
 * Considera duração, qualidade, ambiente, constituição, ferimentos e talento; nunca passa do máximo.
 */
export function recover(
  c: Char,
  input: { hours: number; kind: RestKind; quality: RestQuality; environment: 'adverse' | 'normal' | 'favorable' },
): RecoveryResult {
  const m = c.mechanics;
  const scale = m.rulesConfig.recoveryScale * RecoveryRules.quality[input.quality] * RecoveryRules.environment[input.environment];
  const eMax = energyMax(c);
  const hMax = healthMax(c);
  const con = attributeView(c, 'constitution', { includeFatigue: false }).effective;
  const conBonus = 1 + RecoveryRules.constitutionBonus.a * Math.log10(1 + con / RecoveryRules.constitutionBonus.b);

  const eCur = energyCurrent(m);
  const eGain = Math.min(eMax - eCur, eMax * RecoveryRules.energyPerHour[input.kind] * input.hours * scale * talentMultiplier(c, 'energy-recovery'));
  const severe = m.vitals.injuries.some((i) => i.severity === 'severe' || i.severity === 'critical');
  const hCap = severe ? hMax * VitalRules.severeInjuryRecoveryCap : hMax;
  const hCur = healthCurrent(m);
  const hGain = Math.max(0, Math.min(hCap - hCur, hMax * RecoveryRules.healthPerHour[input.kind] * input.hours * scale * conBonus));

  const fatigue = { ...m.vitals.fatigue };
  const reduced = { physical: 0, mental: 0, magical: 0 };
  for (const k of FATIGUE_KINDS) {
    const rate = FatigueRules.recovery[input.kind][k] * (k === 'physical' ? conBonus : 1);
    const before = fatigue[k];
    fatigue[k] = Math.max(0, Math.round(before - rate * input.hours * scale * 100));
    reduced[k] = (before - fatigue[k]) / 100;
  }
  const mechanics: CharacterMechanics = {
    ...m,
    vitals: {
      ...m.vitals,
      energyCenti: Math.round((eCur + Math.max(0, eGain)) * 100),
      healthCenti: Math.round((hCur + hGain) * 100),
      fatigue,
    },
  };
  return { mechanics, energyRecovered: Math.max(0, eGain), healthRecovered: hGain, fatigueReduced: reduced };
}

/** Acúmulo de fadiga de uma atividade (já considerando resistência e escala de dificuldade). */
export function fatigueAccrual(
  c: Char,
  loads: Record<FatigueKind, number>,
  hours: number,
  intensityFatigue: number,
  extra = 1,
): Record<FatigueKind, number> {
  const out = { physical: 0, mental: 0, magical: 0 };
  for (const k of FATIGUE_KINDS) {
    out[k] = (FatigueRules.accrualPerHour[k] * loads[k] * hours * intensityFatigue * c.mechanics.rulesConfig.fatigueScale * extra) / fatigueResistance(c, k);
  }
  return out;
}
