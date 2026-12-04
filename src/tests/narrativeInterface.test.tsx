/** Etapa 6 — História com campanha real (IndexedDB simulado). Personagens fictícios. */
import 'fake-indexeddb/auto';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import { setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { campaignFixture } from './timeHelpers';
import { renderApp } from './utils';

vi.setConfig({ testTimeout: 30_000 });

let n = 0;
let repo: IndexedDbRepository | null = null;

afterEach(async () => {
  await act(async () => {
    await useCampaignStore.getState().close();
  });
  if (repo) {
    const db = await repo.database();
    db.close();
    await db.delete();
    repo = null;
  }
  await closeDatabase();
  localStorage.clear();
});

async function startIdb(seed = 'NARR-UI') {
  repo = createIndexedDbRepository(`wwrpg-narr-ui-${Date.now()}-${++n}`, localStorage);
  setCampaignRepository(repo);
  const c = campaignFixture(seed);
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

describe('Etapa 6 — História jogável', () => {
  it('começa a história, escolhe, age livremente, regenera e conclui o capítulo', async () => {
    const user = userEvent.setup();
    await startIdb();
    renderApp('/campanha');
    await user.click(await screen.findByRole('button', { name: /Começar a história/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'O que você faz?' })).toBeInTheDocument();
    // Enquanto a abertura é gravada as escolhas ficam bloqueadas (sem envio duplo).
    expect(await screen.findByText('Narrativa iniciada.')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Escolhas disponíveis' });
    const options = within(list).getAllByRole('button');
    expect(options.length).toBeGreaterThanOrEqual(6);

    // Escolha sugerida → a ação aparece registrada na cena.
    const first = options.find((b) => !(b as HTMLButtonElement).disabled) as HTMLElement;
    await user.click(first);
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.narrative?.scene?.interactions.length).toBe(1), { timeout: 8000 });
    expect(await screen.findByRole('article', { name: /^Escolha:/ })).toBeInTheDocument();

    // Ação livre em modo fala: preservada literalmente (depois que a escolha anterior terminar de gravar).
    await waitFor(() => expect(screen.queryByText('Processando…')).not.toBeInTheDocument(), { timeout: 8000 });
    await user.click(screen.getByRole('radio', { name: 'Fala' }));
    const box = screen.getByRole('textbox', { name: /Exatamente o que o personagem diz/ });
    await user.type(box, 'Posso me sentar aqui?');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.narrative?.scene?.interactions.length).toBe(2), { timeout: 8000 });
    await waitFor(() => expect(box).toHaveValue(''));
    expect(screen.getAllByText('Posso me sentar aqui?').length).toBeGreaterThan(0);

    // Regenerar: só o texto muda; o relógio fica igual.
    const clock = useCampaignStore.getState().campaign!.state.time.clock.now;
    await waitFor(() => expect(screen.getByRole('button', { name: 'Regenerar descrição' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Regenerar descrição' }));
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.narrative?.scene?.interactions.at(-1)?.narration?.regenerations).toBe(1), { timeout: 8000 });
    expect(useCampaignStore.getState().campaign!.state.time.clock.now).toBe(clock);

    // Concluir capítulo (com confirmação) → capítulo 2 começa.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Concluir capítulo' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Concluir capítulo' }));
    await user.click(await screen.findByRole('button', { name: 'Concluir' }));
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.narrative?.chapter?.number).toBe(2), { timeout: 8000 });
    expect(await screen.findByText('Capítulo 2')).toBeInTheDocument();
  });

  it('o rascunho da ação livre sobrevive a recarregar a página', async () => {
    const user = userEvent.setup();
    await startIdb('NARR-UI2');
    await act(async () => {
      await useCampaignStore.getState().narrate({ kind: 'start' });
    });
    const first = renderApp('/campanha');
    await user.type(await screen.findByRole('textbox', { name: /O mestre identifica/ }), 'Ainda estou pensando');
    first.unmount();
    renderApp('/campanha');
    expect(await screen.findByRole('textbox', { name: /O mestre identifica/ })).toHaveValue('Ainda estou pensando');
  });

  it('Configurações: preferências narrativas gravam na campanha e o provedor recusa chaves', async () => {
    const user = userEvent.setup();
    await startIdb('NARR-UI3');
    await act(async () => {
      await useCampaignStore.getState().narrate({ kind: 'start' });
    });
    renderApp('/campanha/configuracoes');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Extensão da narração' }), 'brief');
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.narrative?.prefs.length).toBe('brief'));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Provedor' }), 'proxy');
    await user.type(screen.getByRole('textbox', { name: 'Endereço do proxy' }), 'https://exemplo.dev/narrate?api_key=123');
    await user.click(screen.getByRole('checkbox', { name: /pode cobrar por uso/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar provedor' }));
    expect(await screen.findByText(/parece conter uma chave/)).toBeInTheDocument();
    expect(localStorage.getItem('wwrpg:narrative-provider:v1')).toBeNull();
    expect(localStorage.getItem('wwrpg:narrative-provider:v2')).toBeNull();
  });
});
