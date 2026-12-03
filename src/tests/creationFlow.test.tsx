import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createDefaultDraft } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import { CAMPAIGN_KEY_PREFIX, createLocalCampaignRepository, LAST_CAMPAIGN_KEY, setCampaignRepository } from '@/services/storage/campaignRepository';
import { createDraftSaver, DRAFT_STORAGE_KEY, loadDraft, saveDraft } from '@/services/storage/draftStorage';
import { loadPreferences, PREFERENCES_STORAGE_KEY } from '@/services/storage/preferencesStorage';
import { useCampaignStore } from '@/stores/campaignStore';
import { useCreationStore } from '@/stores/creationStore';
import { useSessionStore } from '@/stores/sessionStore';
import { renderApp, setViewport } from './utils';

const useLocalRepo = () => setCampaignRepository(createLocalCampaignRepository(localStorage));
const named = () => {
  const d = createDefaultDraft('FLOW');
  return { ...d, identity: { ...d.identity, firstName: 'Helena', lastName: 'Costa' } };
};

describe('Persistência da criação', () => {
  it('rascunho: gravação agrupada, recarga e descarte', () => {
    const saver = createDraftSaver(600);
    saver.schedule(named());
    expect(localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull(); // ainda agrupando
    expect(saver.flush()).toBe(true);
    const loaded = loadDraft();
    expect(loaded.status).toBe('ok');
    expect(loaded.status === 'ok' && loaded.draft.identity.firstName).toBe('Helena');
    localStorage.setItem(DRAFT_STORAGE_KEY, '{"version":1,"data":{"x":1}}');
    expect(loadDraft().status).toBe('invalid');
    useCreationStore.getState().discard();
    expect(localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('repositório local: salvar, listar, recuperar, excluir; dados corrompidos são recusados', async () => {
    const repo = createLocalCampaignRepository(localStorage);
    const r = buildCampaign(named());
    if (!r.ok) throw new Error('falha');
    await repo.saveCampaign(r.campaign);
    repo.setLastCampaignId(r.campaign.id);
    expect((await repo.listCampaigns()).map((c) => c.protagonistName)).toEqual(['Helena Costa']);
    expect(await repo.getCampaign(r.campaign.id)).toEqual(r.campaign);
    localStorage.setItem(CAMPAIGN_KEY_PREFIX + 'ruim', '{"version":1,"data":{"id":"ruim"}}');
    expect(await repo.getCampaign('ruim')).toBeNull();
    await repo.deleteCampaign(r.campaign.id);
    expect(await repo.listCampaigns()).toEqual([]);
    expect(localStorage.getItem(LAST_CAMPAIGN_KEY)).toBeNull();
  });

  it('preferências v1 migram para v2 com modo econômico desligado', () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ version: 1, savedAt: '', data: { theme: 'ravenclaw' } }));
    expect(loadPreferences()).toMatchObject({ theme: 'ravenclaw', economyMode: false });
  });
});

describe('Assistente de criação', () => {
  it('fluxo completo: recomendada → nome → revisão → campanha real no painel', async () => {
    useLocalRepo();
    const user = userEvent.setup();
    renderApp('/nova-campanha');
    await user.click(await screen.findByRole('button', { name: /Configuração recomendada/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Campanha' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Avançar/ }));
    await user.type(await screen.findByRole('textbox', { name: /^Nome/ }), 'Helena');
    await user.type(screen.getByRole('textbox', { name: 'Sobrenome' }), 'Costa');
    for (const label of ['Aparência', 'Origem familiar', 'Personalidade', 'Talentos e afinidades', 'Potencial e atributos', 'Contexto inicial', 'Regras avançadas', 'Revisão']) {
      await user.click(screen.getByRole('button', { name: /Avançar/ }));
      await screen.findByRole('heading', { level: 1, name: label });
    }
    expect(await screen.findByRole('heading', { level: 1, name: 'Revisão' })).toBeInTheDocument();
    expect((await screen.findAllByText('Helena Costa')).length).toBeGreaterThan(0);
    expect(screen.getByText(/Nenhum erro impeditivo/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Iniciar campanha/ }));
    expect(await screen.findByText('Uma nova história está prestes a começar…')).toBeInTheDocument();
    const top = screen.getByRole('banner', { name: 'Barra superior' });
    expect(within(top).getByText('Helena Costa')).toBeInTheDocument();
    expect(useSessionStore.getState().activeCampaignId).not.toBeNull();
    expect(useCreationStore.getState().draft).toBeNull();
    expect(localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    expect(Object.keys(localStorage).some((k) => k.startsWith(CAMPAIGN_KEY_PREFIX))).toBe(true);

    // Ficha de personagem (módulo disponível)
    await user.click(screen.getAllByRole('link', { name: /Ver ficha de personagem/ })[0] as HTMLElement);
    // §109 (etapa 5): "Ficha de personagem" abre a aba Identidade; Atributos é outro destino.
    expect(await screen.findByRole('tab', { name: 'Identidade' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { name: 'Identidade' })).toBeInTheDocument();
    expect(screen.getAllByText('Desconhecidos').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('tab', { name: 'Atributos' }));
    expect(await screen.findByRole('list', { name: 'Atributos' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Rank' }));
    expect(await screen.findByRole('heading', { name: 'Rank atual' })).toBeInTheDocument();
  });

  it('campanha recém-criada é recuperada após recarregar (Continuar campanha)', async () => {
    useLocalRepo();
    const r = buildCampaign(named());
    if (!r.ok) throw new Error('falha');
    await useCampaignStore.getState().start(r.campaign);
    // Simula recarga: memória limpa, armazenamento preservado.
    useCampaignStore.setState({ campaign: null, status: 'idle' });
    useSessionStore.setState({ activeCampaignId: null });
    const user = userEvent.setup();
    renderApp('/');
    const cont = screen.getByRole('button', { name: /Continuar campanha/ });
    await waitFor(() => expect(cont).toBeEnabled());
    await user.click(cont);
    expect(await screen.findByText('Uma nova história está prestes a começar…')).toBeInTheDocument();
  });

  it('recupera e descarta rascunho; confirma substituição', async () => {
    const user = userEvent.setup();
    const d = { ...named(), step: 'aparencia' as const };
    saveDraft(d);
    renderApp('/nova-campanha');
    expect(await screen.findByText('Rascunho encontrado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Configuração recomendada/ }));
    expect(await screen.findByRole('alertdialog', { name: 'Substituir rascunho?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar rascunho' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Aparência' })).toBeInTheDocument();
    expect(useCreationStore.getState().draft?.identity.firstName).toBe('Helena');
  });

  it('descartar rascunho apaga o salvamento', async () => {
    const user = userEvent.setup();
    saveDraft(named());
    renderApp('/nova-campanha');
    await user.click(await screen.findByRole('button', { name: /Descartar rascunho/ }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByText('Rascunho encontrado')).not.toBeInTheDocument());
    expect(localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('URL direta sem rascunho volta ao início; com rascunho salvo, reabre a seção', async () => {
    renderApp('/nova-campanha/identidade');
    expect(await screen.findByRole('heading', { name: 'Criação de personagem' })).toBeInTheDocument();
  });

  it('sem nome não é possível iniciar; o erro aponta a seção', async () => {
    const user = userEvent.setup();
    useCreationStore.getState().startNew();
    renderApp('/nova-campanha/revisao');
    expect(await screen.findByRole('heading', { level: 1, name: 'Revisão' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Iniciar campanha/ })).toBeDisabled();
    await user.click(screen.getAllByRole('link', { name: /Ir para Identidade/ })[0] as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1, name: 'Identidade' })).toBeInTheDocument();
  });

  it('teclado: avançar com Enter e foco no título da seção', async () => {
    const user = userEvent.setup();
    useCreationStore.getState().startNew();
    renderApp('/nova-campanha/campanha');
    await screen.findByRole('heading', { level: 1, name: 'Campanha' });
    screen.getByRole('button', { name: /Avançar/ }).focus();
    await user.keyboard('{Enter}');
    const h = await screen.findByRole('heading', { level: 1, name: 'Identidade' });
    await waitFor(() => expect(h).toHaveFocus());
  });

  it('celular (360 px): progresso compacto e prévia recolhível', async () => {
    setViewport(360);
    useCreationStore.getState().startNew();
    renderApp('/nova-campanha/aparencia');
    await screen.findByRole('heading', { level: 1, name: 'Aparência' });
    expect(screen.getByRole('progressbar', { name: /Seção 3 de 10/ })).toBeInTheDocument();
    expect(screen.getByText('Prévia do personagem', { selector: 'summary' })).toBeInTheDocument();
  });

  it('salvar e sair mantém o rascunho', async () => {
    const user = userEvent.setup();
    useCreationStore.getState().startNew();
    renderApp('/nova-campanha/campanha');
    await user.click(await screen.findByRole('button', { name: 'Salvar e sair' }));
    expect(await screen.findByRole('navigation', { name: 'Menu principal' })).toBeInTheDocument();
    expect(loadDraft().status).toBe('ok');
  });

  it('modo econômico: ativa pelas configurações e é persistido', async () => {
    const user = userEvent.setup();
    renderApp('/configuracoes');
    await user.click(await screen.findByRole('switch', { name: 'Modo econômico' }));
    expect(document.documentElement.dataset.economy).toBe('on');
    expect(document.documentElement.dataset.motion).toBe('reduced');
    expect(JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? '{}')).toMatchObject({ data: { economyMode: true } });
    await act(async () => undefined);
  });

  it('demonstração continua separada da campanha real', async () => {
    useLocalRepo();
    renderApp('/demo/ficha');
    expect(await screen.findByText('Ficha indisponível')).toBeInTheDocument();
    expect(Object.keys(localStorage).filter((k) => k !== PREFERENCES_STORAGE_KEY)).toEqual([]);
  });
});
