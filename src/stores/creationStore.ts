import { create } from 'zustand';
import { applyPreset, createDefaultDraft } from '@/engine/creation/defaults';
import { randomizeDraft } from '@/engine/creation/generator';
import { newSeed } from '@/engine/creation/rng';
import { clearDraft, createDraftSaver, loadDraft } from '@/services/storage/draftStorage';
import type { CharacterCreationDraft } from '@/services/validation/creationSchemas';
import type { CreationStepId } from '@/types/creationEnums';

type Draft = CharacterCreationDraft;
export type DraftSaveStatus = 'idle' | 'pending' | 'saved' | 'error';

interface CreationState {
  draft: Draft | null;
  saveStatus: DraftSaveStatus;
  /** true logo após iniciar a campanha (o rascunho foi consumido; não redirecionar). */
  completed: boolean;
  /** Cria um rascunho novo (substitui o atual). */
  startNew: (opts?: { presetId?: string; random?: boolean; seed?: string }) => Draft;
  /** Carrega o rascunho salvo, se existir e for válido. */
  resumeSaved: () => boolean;
  /** Atualiza o rascunho (gravação agrupada). */
  update: (fn: (d: Draft) => Draft) => void;
  setStep: (step: CreationStepId) => void;
  flush: () => void;
  /** Descarta rascunho em memória e salvo. */
  discard: () => void;
  /** Consome o rascunho após criar a campanha. */
  complete: () => void;
}

const saver = createDraftSaver(600, (ok) => useCreationStore.setState({ saveStatus: ok ? 'saved' : 'error' }));

export const useCreationStore = create<CreationState>((set, get) => ({
  draft: null,
  saveStatus: 'idle',
  completed: false,
  startNew(opts = {}) {
    let draft = createDefaultDraft(opts.seed ?? newSeed());
    if (opts.presetId && opts.presetId !== 'recommended') draft = applyPreset(draft, opts.presetId);
    if (opts.random) draft = randomizeDraft(draft);
    set({ draft, saveStatus: 'pending', completed: false });
    saver.schedule(draft);
    saver.flush();
    return draft;
  },
  resumeSaved() {
    const result = loadDraft();
    if (result.status !== 'ok') return false;
    set({ draft: result.draft, saveStatus: 'saved', completed: false });
    return true;
  },
  update(fn) {
    const current = get().draft;
    if (!current) return;
    const draft = { ...fn(current), updatedAt: new Date().toISOString() };
    set({ draft, saveStatus: 'pending' });
    saver.schedule(draft);
  },
  setStep(step) {
    get().update((d) => ({ ...d, step }));
  },
  flush() {
    saver.flush();
  },
  discard() {
    saver.cancel();
    clearDraft();
    set({ draft: null, saveStatus: 'idle', completed: false });
  },
  complete() {
    saver.cancel();
    clearDraft();
    set({ draft: null, saveStatus: 'idle', completed: true });
  },
}));
