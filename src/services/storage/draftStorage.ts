/**
 * Rascunho da criação de personagem em localStorage (envelope versionado + Zod).
 * Gravações agrupadas: `createDraftSaver` adia a escrita (padrão 600 ms) e
 * `flush()` grava imediatamente (chamado em pagehide/visibilitychange).
 */
import { creationDraftSchema, DRAFT_VERSION, type CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { safeLocalStorage } from './safeStorage';

export const DRAFT_STORAGE_KEY = 'wwrpg:creation-draft';

export type DraftLoadResult =
  | { status: 'none' }
  | { status: 'ok'; draft: CharacterCreationDraft; savedAt: string }
  | { status: 'invalid' };

export function loadDraft(): DraftLoadResult {
  const storage = safeLocalStorage();
  if (!storage) return { status: 'none' };
  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { status: 'none' };
    const env = JSON.parse(raw) as { version?: unknown; savedAt?: unknown; data?: unknown };
    if (env.version !== DRAFT_VERSION) return { status: 'invalid' };
    const parsed = creationDraftSchema.safeParse(env.data);
    return parsed.success
      ? { status: 'ok', draft: parsed.data, savedAt: typeof env.savedAt === 'string' ? env.savedAt : '' }
      : { status: 'invalid' };
  } catch {
    return { status: 'invalid' };
  }
}

export function saveDraft(draft: CharacterCreationDraft): boolean {
  const storage = safeLocalStorage();
  if (!storage) return false;
  try {
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ version: DRAFT_VERSION, savedAt: new Date().toISOString(), data: draft }));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  try {
    safeLocalStorage()?.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    /* sem armazenamento: nada a remover */
  }
}

export interface DraftSaver {
  schedule: (draft: CharacterCreationDraft) => void;
  flush: () => boolean;
  cancel: () => void;
  readonly pending: boolean;
}

export function createDraftSaver(delayMs = 600, onSaved?: (ok: boolean) => void): DraftSaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest: CharacterCreationDraft | null = null;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!latest) return true;
    const ok = saveDraft(latest);
    latest = null;
    onSaved?.(ok);
    return ok;
  };
  return {
    schedule(draft) {
      latest = draft;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, delayMs);
    },
    flush,
    cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
      latest = null;
    },
    get pending() {
      return latest !== null;
    },
  };
}
