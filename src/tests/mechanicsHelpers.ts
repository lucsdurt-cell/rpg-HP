/** Utilitários compartilhados pelos testes do motor (etapa 3). Somente personagens fictícios. */
import { buildTestCharacter, type TestCharacterSpec } from '@/engine/mechanics/factory';
import type { EngineCharacter } from '@/engine/mechanics/character';
import { executeCommand, type CommandSource } from '@/engine/mechanics/commands';
import type { TrainingBreakdown } from '@/engine/mechanics/training';

export const CTX = { worldDate: null };
let n = 0;
export const op = (prefix = 'op') => `${prefix}-${++n}`;

export const fixture = (spec: Partial<TestCharacterSpec> = {}): EngineCharacter => buildTestCharacter({ id: 'test-char', name: 'Teste', ...spec });

export const uniform = (v: number) => ({
  magicalPower: v, magicalReserve: v, magicalControl: v, intelligence: v, wisdom: v, perception: v,
  agility: v, constitution: v, willpower: v, charisma: v, magicalAffinity: v, luck: Math.min(v, 30),
});

export const TRAIN_DEFAULTS = {
  type: 'train', activityId: 'theory-reading', hours: 2, intensity: 'moderate', difficulty: 'adaptive',
  quality: 'adequate', guidance: 'none', resources: 'basic', environment: 'normal', methodId: null,
} as const;

export function run(c: EngineCharacter, cmd: Record<string, unknown>, source: CommandSource = 'test'): EngineCharacter {
  const r = executeCommand(c, { operationId: op(), ...cmd }, CTX, source);
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return { ...c, mechanics: r.mechanics };
}

export function train(c: EngineCharacter, o: Record<string, unknown> = {}): { c: EngineCharacter; b: TrainingBreakdown } {
  const r = executeCommand(c, { ...TRAIN_DEFAULTS, operationId: op('train'), ...o }, CTX, 'test');
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return { c: { ...c, mechanics: r.mechanics }, b: r.result as TrainingBreakdown };
}

export function preview(c: EngineCharacter, o: Record<string, unknown> = {}): TrainingBreakdown {
  const r = executeCommand(c, { ...TRAIN_DEFAULTS, type: 'preview-training', operationId: op('prev'), ...o }, CTX, 'test');
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r.result as TrainingBreakdown;
}

export const sleep = (c: EngineCharacter, hours = 8) => run(c, { type: 'rest', hours, kind: 'sleep', quality: 'adequate', environment: 'normal' });

/** Esforço total (somado) que a prévia atribuiria. */
export const totalEffort = (b: TrainingBreakdown) => b.lines.reduce((s, l) => s + l.effort, 0);
