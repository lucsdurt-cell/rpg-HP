/**
 * Proteção entre abas (§23). Três camadas, da mais forte para a mais simples:
 *  1. Web Locks (`navigator.locks`): a primeira aba que abre a campanha recebe o bloqueio de
 *     escrita; as outras ficam em modo somente leitura até ele ser liberado.
 *  2. BroadcastChannel: avisa as outras abas quando uma gravação acontece (elas sabem que o que
 *     mostram ficou desatualizado).
 *  3. Revisão transacional (sempre ativa, em `saveState`): mesmo sem as APIs acima, uma gravação
 *     baseada num estado antigo é recusada — nunca há sobrescrita silenciosa.
 */
export type LockMode = 'writer' | 'reader' | 'unsupported';

export interface CampaignLock {
  mode: LockMode;
  release: () => void;
}

const lockName = (id: string) => `wwrpg-campaign-${id}`;

export async function acquireCampaignLock(campaignId: string): Promise<CampaignLock> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks || typeof locks.request !== 'function') return { mode: 'unsupported', release: () => {} };
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const mode = await new Promise<LockMode>((resolve) => {
    locks
      .request(lockName(campaignId), { ifAvailable: true }, async (lock) => {
        if (!lock) {
          resolve('reader');
          return;
        }
        resolve('writer');
        await held;
      })
      .catch(() => resolve('unsupported'));
  });
  return { mode, release };
}

export type SyncPayload = { type: 'saved'; campaignId: string; revision: number } | { type: 'deleted'; campaignId: string };
export type SyncMessage = SyncPayload & { tab: string };

const TAB_ID = Math.random().toString(36).slice(2);
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (channel) return channel;
  if (typeof BroadcastChannel !== 'function') return null;
  try {
    channel = new BroadcastChannel('wwrpg-sync');
  } catch {
    channel = null;
  }
  return channel;
}

export function announce(msg: SyncPayload): void {
  try {
    getChannel()?.postMessage({ ...msg, tab: TAB_ID });
  } catch {
    /* sem canal: a verificação de revisão continua protegendo */
  }
}

export function onSync(fn: (msg: SyncMessage) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const h = (ev: MessageEvent<SyncMessage>) => {
    if (ev.data && ev.data.tab !== TAB_ID) fn(ev.data);
  };
  ch.addEventListener('message', h);
  return () => ch.removeEventListener('message', h);
}
