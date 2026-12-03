/**
 * Abertura única do banco local. Carregado sob demanda (Dexie fica fora do pacote inicial).
 * Na primeira abertura, migra os salvamentos antigos do localStorage (etapas 2–4).
 */
import { safeLocalStorage } from '@/services/storage/safeStorage';
import { asPersistenceError, DEFAULT_DB_NAME, WwDatabase } from './db';
import { migrateLegacyStorage, type LegacyResult } from './legacyImport';

let current: { name: string; db: Promise<WwDatabase>; legacy: Promise<LegacyResult> } | null = null;

/** Indica se o navegador expõe IndexedDB (não garante que a abertura funcione: modo privado etc.). */
export const indexedDbAvailable = (): boolean => {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
};

export function openDatabase(name = DEFAULT_DB_NAME, storage: Storage | null = safeLocalStorage()): Promise<WwDatabase> {
  if (current && current.name === name) return current.db;
  const db = (async () => {
    const d = new WwDatabase(name);
    try {
      await d.open();
    } catch (e) {
      throw asPersistenceError(e);
    }
    return d;
  })();
  const legacy = db.then((d) => migrateLegacyStorage(d, storage)).catch((): LegacyResult => ({ migrated: [], failed: [] }));
  const entry = { name, db: db.then(async (d) => (await legacy, d)), legacy };
  current = entry;
  // Uma falha de abertura não fica "presa": a próxima chamada tenta de novo.
  entry.db.catch(() => {
    if (current === entry) current = null;
  });
  return entry.db;
}

/** Resultado da migração do localStorage (para avisos honestos na interface). */
export function legacyMigrationResult(): Promise<LegacyResult> | null {
  return current?.legacy ?? null;
}

/** Fecha o banco atual (testes, troca de nome). */
export async function closeDatabase(): Promise<void> {
  const c = current;
  current = null;
  if (!c) return;
  try {
    (await c.db).close();
  } catch {
    /* já fechado */
  }
}
