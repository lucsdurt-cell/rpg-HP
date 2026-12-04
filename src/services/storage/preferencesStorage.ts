/**
 * Armazenamento local, simples e versionado, das preferências visuais.
 * NÃO é o sistema de salvamento de campanhas (etapa 5, IndexedDB/Dexie).
 */
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_VERSION,
  preferencesEnvelopeSchema,
  preferencesSchema,
  type Preferences,
} from '@/services/validation/preferencesSchema';

export const PREFERENCES_STORAGE_KEY = 'wwrpg:preferences';

type Migration = (data: unknown) => unknown;
/** Migrações indexadas pela versão de origem (v1 → v2 ficaria em MIGRATIONS[1]). */
const MIGRATIONS: Record<number, Migration> = {
  // v1 → v2: adiciona o modo econômico (desligado).
  1: (data) => ({ ...(data && typeof data === 'object' ? data : {}), economyMode: false }),
  // v2 → v3 (etapa 7.2): preferências de leitura com os padrões.
  2: (data) => ({ ...(data && typeof data === 'object' ? data : {}), readingLineHeight: 'normal', readingWidth: 'medium', readingHideMechanics: true }),
};

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function migrate(version: number, data: unknown): unknown {
  let current = data;
  for (let v = version; v < PREFERENCES_VERSION; v += 1) {
    const step = MIGRATIONS[v];
    if (!step) return null;
    current = step(current);
  }
  return current;
}

export function loadPreferences(): Preferences {
  const storage = safeStorage();
  if (!storage) return { ...DEFAULT_PREFERENCES };
  try {
    const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const envelope = preferencesEnvelopeSchema.safeParse(JSON.parse(raw));
    if (!envelope.success || envelope.data.version > PREFERENCES_VERSION) return { ...DEFAULT_PREFERENCES };
    const migrated = migrate(envelope.data.version, envelope.data.data);
    // Mescla com os padrões para tolerar campos ausentes; valida o resultado.
    const parsed = preferencesSchema.safeParse({ ...DEFAULT_PREFERENCES, ...(migrated as object) });
    return parsed.success ? parsed.data : { ...DEFAULT_PREFERENCES };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: Preferences): boolean {
  const storage = safeStorage();
  if (!storage) return false;
  const parsed = preferencesSchema.safeParse(prefs);
  if (!parsed.success) return false;
  try {
    storage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ version: PREFERENCES_VERSION, savedAt: new Date().toISOString(), data: parsed.data }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearPreferences(): void {
  safeStorage()?.removeItem(PREFERENCES_STORAGE_KEY);
}
