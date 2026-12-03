/**
 * Retratos importados: IndexedDB nativo (banco `wwrpg-portraits`), com fallback
 * em memória quando o IndexedDB não existe (ex.: testes, navegação privada).
 * As imagens são reduzidas para no máximo 512×512 antes de gravar.
 */
const DB_NAME = 'wwrpg-portraits';
const STORE = 'portraits';
export const PORTRAIT_MAX_SIZE = 512;
export const PORTRAIT_MAX_INPUT_BYTES = 15 * 1024 * 1024;

const memory = new Map<string, Blob>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await openDb();
  if (!db) throw new Error('indexeddb-unavailable');
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha no IndexedDB'));
    tx.oncomplete = () => db.close();
  });
}

export async function putPortrait(key: string, blob: Blob): Promise<'indexeddb' | 'memory'> {
  try {
    await withStore('readwrite', (s) => s.put(blob, key));
    return 'indexeddb';
  } catch {
    memory.set(key, blob);
    return 'memory';
  }
}

export async function getPortrait(key: string): Promise<Blob | null> {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    const v = await withStore<unknown>('readonly', (s) => s.get(key));
    return v instanceof Blob ? v : null;
  } catch {
    return null;
  }
}

export async function deletePortrait(key: string): Promise<void> {
  memory.delete(key);
  try {
    await withStore('readwrite', (s) => s.delete(key));
  } catch {
    /* indisponível: nada a remover */
  }
}

/** Reduz a imagem para caber em 512×512 (JPEG/WebP). Rejeita arquivos que não são imagem. */
export async function resizeImage(file: Blob, max = PORTRAIT_MAX_SIZE): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('O arquivo selecionado não é uma imagem.');
  if (file.size > PORTRAIT_MAX_INPUT_BYTES) throw new Error('Imagem muito grande (máximo de 15 MB).');
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined')
    throw new Error('Este navegador não consegue processar imagens.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador não consegue processar imagens.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao converter a imagem.'))), 'image/webp', 0.85),
  );
}
