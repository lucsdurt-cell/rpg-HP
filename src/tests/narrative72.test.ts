/** Etapa 7.2 — mestre narrativo por capítulos. Personagens fictícios. */
import { describe, expect, it } from 'vitest';
import { storyView } from '@/engine/narrative/presentation';
import { setNarrativePrefs, startNarrative } from '@/engine/narrative/turn';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { campaignFixture } from './timeHelpers';

function started(seed = 'N72'): CampaignRecord {
  const c = campaignFixture(seed);
  return { ...c, state: { ...c.state, narrative: startNarrative(c, 1) } };
}

describe('7.2C — escolhas', () => {
  it('padrão: Literário, 12 escolhas amplas, sem duração nem probabilidade', () => {
    const c = started();
    const st = c.state.narrative!;
    expect(st.prefs).toMatchObject({ length: 'literary', choiceMode: 'wide', mode: 'chapters', showDuration: false, showChance: false, showRewards: false });
    const v = storyView(c)!;
    expect(v.choices.length).toBeGreaterThanOrEqual(6);
    expect(v.choices.length).toBeLessThanOrEqual(12);
    for (const ch of v.choices) expect(ch.estimatedMinutes).toBeUndefined();
    // Sem textos redundantes.
    expect(new Set(v.choices.map((x) => x.title)).size).toBe(v.choices.length);
  });

  it('a duração só aparece se o jogador pedir', () => {
    const c = started();
    const r = setNarrativePrefs(c, { showDuration: true });
    if (!r.ok) throw new Error(r.message);
    expect(storyView(r.campaign)!.choices.some((x) => x.estimatedMinutes !== undefined)).toBe(true);
  });

  it('quantidade personalizada aceita até 20 e recusa mais', () => {
    const c = started();
    expect(setNarrativePrefs(c, { choiceMode: 'custom', choiceCount: 20 }).ok).toBe(true);
    expect(setNarrativePrefs(c, { choiceMode: 'custom', choiceCount: 21 }).ok).toBe(false);
  });
});
