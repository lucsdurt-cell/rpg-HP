/**
 * Cache oficial do WebLLM (Cache API do navegador, `cacheBackend: 'cache'`). Fica separado
 * dos salvamentos (IndexedDB do jogo, base `wwrpg`) e das preferências (localStorage):
 * excluir um modelo só remove arquivos do WebLLM e nunca toca em campanhas.
 *
 * Importa o pacote sob demanda; nada aqui roda no carregamento inicial do jogo.
 */
import { findCandidate } from '@/data/ai/webllmModels';

async function lib() {
  return import('@mlc-ai/web-llm');
}

export async function appConfig() {
  const { prebuiltAppConfig } = await lib();
  return { ...prebuiltAppConfig, cacheBackend: 'cache' as const };
}

export async function modelRecord(modelId: string) {
  const cfg = await appConfig();
  return cfg.model_list.find((m) => m.model_id === modelId) ?? null;
}

export async function isModelCached(modelId: string): Promise<boolean> {
  const { hasModelInCache } = await lib();
  try {
    return await hasModelInCache(modelId, await appConfig());
  } catch {
    return false;
  }
}

/** Remove pesos, biblioteca wasm e configuração do modelo. Não toca em salvamentos. */
export async function deleteCachedModel(modelId: string): Promise<void> {
  if (!findCandidate(modelId) && !(await modelRecord(modelId))) throw new Error('Modelo desconhecido.');
  const { deleteModelAllInfoInCache } = await lib();
  await deleteModelAllInfoInCache(modelId, await appConfig());
}

/**
 * Tamanho real do download: soma `records[].nbytes` do manifesto `tensor-cache.json`
 * publicado junto com os pesos. O manifesto tem poucos KB. Devolve null se falhar
 * (a interface mostra então só a estimativa pela memória de vídeo).
 */
export async function fetchDownloadSize(modelId: string, fetchImpl: typeof fetch = fetch): Promise<number | null> {
  const rec = await modelRecord(modelId);
  if (!rec) return null;
  const base = rec.model.endsWith('/') ? rec.model : `${rec.model}/`;
  const url = new URL('tensor-cache.json', new URL('resolve/main/', base)).href;
  try {
    const res = await fetchImpl(url, { credentials: 'omit' });
    if (!res.ok) return null;
    return sumManifestBytes(await res.json());
  } catch {
    return null;
  }
}

export function sumManifestBytes(manifest: unknown): number | null {
  if (!manifest || typeof manifest !== 'object') return null;
  const records = (manifest as { records?: unknown }).records;
  if (!Array.isArray(records)) return null;
  let total = 0;
  for (const r of records) {
    const n = (r as { nbytes?: unknown })?.nbytes;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) return null;
    total += n;
  }
  return total;
}

/** Pede ao navegador para não despejar o cache sob pressão de espaço. */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    return navigator.storage?.persist ? await navigator.storage.persist() : null;
  } catch {
    return null;
  }
}
