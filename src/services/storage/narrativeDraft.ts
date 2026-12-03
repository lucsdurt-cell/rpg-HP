/**
 * Rascunho da ação personalizada (etapa 6, §147): preservado por campanha no localStorage para
 * sobreviver a recarregamentos, falhas e trocas de aba. Nunca contém segredos; é só texto do jogador.
 */
import type { InputMode } from '@/services/validation/narrativeSchemas';
import { safeLocalStorage } from './safeStorage';

const KEY = (campaignId: string) => `wwrpg:narrative-draft:v1:${campaignId}`;
const MODES: InputMode[] = ['auto', 'action', 'dialogue', 'master'];

export interface NarrativeDraft {
  text: string;
  mode: InputMode;
}

export function loadNarrativeDraft(campaignId: string): NarrativeDraft {
  try {
    const raw = safeLocalStorage()?.getItem(KEY(campaignId));
    if (!raw) return { text: '', mode: 'auto' };
    const v = JSON.parse(raw) as Partial<NarrativeDraft>;
    return { text: typeof v.text === 'string' ? v.text.slice(0, 4000) : '', mode: MODES.includes(v.mode as InputMode) ? (v.mode as InputMode) : 'auto' };
  } catch {
    return { text: '', mode: 'auto' };
  }
}

export function saveNarrativeDraft(campaignId: string, d: NarrativeDraft): void {
  try {
    const s = safeLocalStorage();
    if (!s) return;
    if (!d.text && d.mode === 'auto') s.removeItem(KEY(campaignId));
    else s.setItem(KEY(campaignId), JSON.stringify({ text: d.text.slice(0, 4000), mode: d.mode }));
  } catch {
    /* cota cheia ou bloqueio: o rascunho continua só na memória da página */
  }
}
