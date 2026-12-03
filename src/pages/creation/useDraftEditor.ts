import { useCallback } from 'react';
import type { CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { useCreationStore } from '@/stores/creationStore';

type Draft = CharacterCreationDraft;
type Section = 'identity' | 'origin' | 'personality' | 'talents' | 'affinities' | 'potential' | 'attributes' | 'knowledge' | 'context';

/** Acesso ao rascunho ativo (o assistente só renderiza seções com rascunho existente). */
export function useDraftEditor() {
  const draft = useCreationStore((s) => s.draft) as Draft;
  const update = useCreationStore((s) => s.update);
  const patch = useCallback(
    <K extends Section>(section: K, value: Partial<Draft[K]>) => update((d) => ({ ...d, [section]: { ...d[section], ...value } })),
    [update],
  );
  const patchCampaign = useCallback(
    (value: Partial<Draft['campaign']>) => update((d) => ({ ...d, campaign: { ...d.campaign, ...value } })),
    [update],
  );
  const patchFeatures = useCallback(
    (value: Partial<Draft['appearance']['features']>) =>
      update((d) => ({ ...d, appearance: { ...d.appearance, features: { ...d.appearance.features, ...value } } })),
    [update],
  );
  return { draft, update, patch, patchCampaign, patchFeatures };
}
