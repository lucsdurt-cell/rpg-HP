/**
 * Migração do estado narrativo 1 (etapa 6) → 2 (etapa 7.2). Pura e conservadora:
 * - preferências: extensão antiga mapeada para a nova escala; campos novos com os padrões da 7.2,
 *   exceto o que o jogador já tinha escolhido (quantidade de escolhas, diálogos, estilo…);
 * - capítulos: parte 1, sem saga, locais e referências vazios (nada é inventado nem reescrito);
 * - sagas, marcos da história, acontecimentos recentes e texto corrido: listas vazias (o texto dos
 *   capítulos antigos continua no corpo do capítulo e nas memórias).
 * Capítulos concluídos, cenas, interações e memórias ficam intactos.
 */
import { DEFAULT_PREFS } from '@/data/rules/narrativeRules';
import { LEGACY_LENGTH_MAP, NARRATIVE_SCHEMA_VERSION } from '@/services/validation/narrativeSchemas';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function chapterV2(ch: unknown): unknown {
  if (!isObj(ch)) return ch;
  return { part: 1, sagaId: null, locations: [], memoryRefs: [], ...ch };
}

export function migrateNarrativeV1(n: unknown): unknown {
  if (!isObj(n) || n.schemaVersion !== 1) return n;
  const prefs = isObj(n.prefs) ? n.prefs : {};
  const legacyLength = typeof prefs.length === 'string' ? prefs.length : 'adaptive';
  const nextPrefs: Json = {
    ...DEFAULT_PREFS,
    ...prefs,
    length: LEGACY_LENGTH_MAP[legacyLength] ?? 'adaptive',
    // Campos novos: padrões da etapa 7.2 (quem já jogava passa a ler por capítulos).
    mode: DEFAULT_PREFS.mode,
    showDuration: false,
    showRewards: false,
    showChance: false,
    autoMinorActions: true,
    autoContinue: true,
    stopOnDecision: true,
    stopOnCritical: true,
    reports: prefs.collapseReports === false ? 'every-turn' : 'milestones',
    streaming: true,
  };
  return {
    ...n,
    schemaVersion: NARRATIVE_SCHEMA_VERSION,
    prefs: nextPrefs,
    chapter: n.chapter === null || n.chapter === undefined ? n.chapter : chapterV2(n.chapter),
    pastChapters: Array.isArray(n.pastChapters) ? n.pastChapters.map(chapterV2) : [],
    sagas: Array.isArray(n.sagas) ? n.sagas : [],
    flags: [],
    recentBeats: [],
    reading: [],
    scene: isObj(n.scene) ? { beatId: '', ...n.scene, pendingDecision: isObj(n.scene.pendingDecision) ? { kind: 'meaningful', beatId: '', ...n.scene.pendingDecision } : null } : n.scene,
  };
}
