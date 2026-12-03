/** §67 Integração com as etapas anteriores: ficha funcional, operação válida, persistência e laboratório isolado. */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createDefaultDraft } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import { CAMPAIGN_KEY_PREFIX, createLocalCampaignRepository, setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { renderApp, setViewport } from './utils';

function campaign() {
  const d = createDefaultDraft('INTEG');
  const r = buildCampaign({
    ...d,
    identity: { ...d.identity, firstName: 'Iris', lastName: 'Teste' },
    talents: { picks: [{ definitionId: 'exceptional-memory', latent: false }], custom: [], hiddenRandomCount: 0 },
  });
  if (!r.ok) throw new Error('falha');
  return r.campaign;
}

async function startCampaign() {
  setCampaignRepository(createLocalCampaignRepository(localStorage));
  const c = campaign();
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

describe('§67 Integração', () => {
  it('ficha exibe atributos iniciais, potencial, talentos, rank, energia e condições', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/atributos');
    const list = await screen.findByRole('list', { name: 'Atributos' });
    expect(within(list).getAllByRole('button')).toHaveLength(12);
    expect(screen.getByRole('heading', { name: 'Poder mágico' })).toBeInTheDocument();
    expect(screen.getAllByText(/Sem teto artificial|Limite natural/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('tab', { name: 'Rank' }));
    expect(await screen.findByRole('heading', { name: 'Rank atual' })).toBeInTheDocument();
    expect(screen.getAllByText(/^E$/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('tab', { name: 'Condições' }));
    expect(await screen.findByText(/Energia mágica disponível/)).toBeInTheDocument();
    expect(screen.getByText(/Fadiga física/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Progresso' }));
    expect(await screen.findByText('Potencial')).toBeInTheDocument();
    expect(screen.getByText(/Memória excepcional/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Avaliações' }));
    expect(await screen.findByText(/Capacidade intrínseca/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Histórico' }));
    expect(await screen.findByText(/Campanha recém-criada/)).toBeInTheDocument();
    expect(c.state.mechanics.history.snapshots).toHaveLength(1);
  });

  it('operação válida atualiza a interface, persiste, é recuperada e preserva os dados da criação', async () => {
    const c = await startCampaign();
    renderApp('/campanha/atributos');
    await screen.findByRole('list', { name: 'Atributos' });
    const before = c.state.mechanics.attributes.intelligence.units;

    let result: Awaited<ReturnType<ReturnType<typeof useCampaignStore.getState>['dispatch']>> | undefined;
    await act(async () => {
      result = await useCampaignStore.getState().dispatch({
        type: 'train', operationId: 'integ-1', activityId: 'guided-study', hours: 3, intensity: 'moderate', difficulty: 'adaptive',
        quality: 'good', guidance: 'teacher', resources: 'basic', environment: 'normal',
      });
    });
    expect(result?.ok).toBe(true);
    const updated = useCampaignStore.getState().campaign;
    expect(updated?.state.mechanics.attributes.intelligence.units).toBeGreaterThan(before);
    // Interface reflete o novo estado (histórico ganhou um registro).
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Histórico' }));
    await waitFor(() => expect(screen.queryByText(/Campanha recém-criada/)).not.toBeInTheDocument());
    expect(screen.getAllByText(/Treino concluído/).length).toBeGreaterThan(0);

    // Persistido; uma nova leitura recupera o mesmo estado.
    const raw = localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${c.id}`);
    expect(raw).toContain('integ-1');
    const reloaded = await createLocalCampaignRepository(localStorage).getCampaign(c.id);
    expect(reloaded?.state.mechanics.attributes.intelligence.units).toBe(updated?.state.mechanics.attributes.intelligence.units);
    expect(reloaded?.state.protagonist.attributes).toEqual(c.state.protagonist.attributes);
    expect(reloaded?.state.protagonist.identity).toEqual(c.state.protagonist.identity);

    // Duplicata não altera nada.
    let dup: typeof result;
    await act(async () => {
      dup = await useCampaignStore.getState().dispatch({
        type: 'train', operationId: 'integ-1', activityId: 'guided-study', hours: 3, intensity: 'moderate', difficulty: 'adaptive',
        quality: 'good', guidance: 'teacher', resources: 'basic', environment: 'normal',
      });
    });
    expect(dup?.ok).toBe(false);
    // A IA não pode aplicar modificadores.
    let ai: typeof result;
    await act(async () => {
      ai = await useCampaignStore.getState().dispatch({ type: 'luck-event', operationId: 'ai-1', amount: 3, sourceRef: 'x' }, 'ai');
    });
    expect(ai?.ok).toBe(false);
  });

  it('demonstração não mistura dados com campanhas: sem ficha real', async () => {
    renderApp('/demo/ficha');
    expect(await screen.findByText('Ficha indisponível')).toBeInTheDocument();
  });

  it.each([360, 768, 1024, 1440])('ficha renderiza em %i px', async (w) => {
    setViewport(w);
    await startCampaign();
    renderApp('/campanha/atributos');
    expect(await screen.findByRole('list', { name: 'Atributos' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Seções da ficha' })).toBeInTheDocument();
  });
});

describe('Laboratório isolado', () => {
  it('abre pelas configurações, usa personagens fictícios e não toca em campanhas', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    const snapshot = localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${c.id}`);
    renderApp('/configuracoes');
    await user.click(await screen.findByRole('link', { name: /Abrir laboratório/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Laboratório do motor' })).toBeInTheDocument();
    expect(screen.getByText(/Modo de teste/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Prévia' }));
    expect(await screen.findByRole('heading', { name: /Detalhamento/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Treinar' }));
    expect(await screen.findByText(/Treino aplicado ao personagem de teste/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Comparação' }));
    expect(await screen.findByText(/Maior poder bruto|vantagem/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Simulação longa' }));
    await user.click(screen.getByRole('button', { name: 'Simular' }));
    expect(await screen.findByText(/Concluída em/, {}, { timeout: 10_000 })).toBeInTheDocument();
    expect(screen.getByText(/thread principal|Web Worker/)).toBeInTheDocument();

    expect(localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${c.id}`)).toBe(snapshot);
    expect(useCampaignStore.getState().campaign?.state.mechanics).toEqual(c.state.mechanics);
  }, 20_000);
});
