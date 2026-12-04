/** Etapa 7.2G — leitura como livro, ponto de decisão, "Próximo" e modo leitura (IndexedDB simulado). */
import 'fake-indexeddb/auto';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import { setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { useUiStore } from '@/stores/uiStore';
import { nico } from './nicoFixture';
import { renderApp } from './utils';

vi.setConfig({ testTimeout: 30_000 });

let repo: IndexedDbRepository | null = null;
afterEach(async () => {
  await act(async () => {
    await useCampaignStore.getState().close();
  });
  useUiStore.getState().setReadingMode(false);
  if (repo) {
    const db = await repo.database();
    db.close();
    await db.delete();
    repo = null;
  }
  await closeDatabase();
  localStorage.clear();
});

describe('7.2G — a história como livro', () => {
  it('"Próximo" conta a chegada como texto corrido e para na Seleção, sem escolher por Nico', async () => {
    const user = userEvent.setup();
    repo = createIndexedDbRepository(`wwrpg-read72-${Date.now()}`, localStorage);
    setCampaignRepository(repo);
    await act(async () => {
      await useCampaignStore.getState().start(nico());
    });
    renderApp('/campanha');
    await user.click(await screen.findByRole('button', { name: /Continuar a história/ }));
    expect(await screen.findByText(/Decisão pendente: O Chapéu Seletor espera/, {}, { timeout: 10_000 })).toBeInTheDocument();
    // Texto corrido do capítulo, com a fala do Chapéu identificada pelo nome.
    const book = screen.getByRole('region', { name: 'Texto do capítulo' });
    expect(book).toHaveTextContent('Chapéu Seletor');
    // Com a decisão pendente, continuar e trocar as opções não estão disponíveis.
    expect(screen.queryByRole('button', { name: /Continuar a história/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Outras opções/ })).toBeDisabled();
    expect(useCampaignStore.getState().campaign?.state.protagonist.education.assignedHouse).toBeNull();
    // Opções numeradas, sem duração.
    expect(screen.getByRole('list', { name: 'Escolhas disponíveis' })).not.toHaveTextContent(/min\b|Duração/);

    // Modo leitura: painéis recolhidos e atalhos para ficha, calendário e diário.
    await user.click(screen.getByRole('button', { name: 'Modo leitura' }));
    expect(useUiStore.getState().leftPanelOpen).toBe(false);
    const nav = screen.getByRole('navigation', { name: 'Atalhos do modo leitura' });
    expect(nav).toHaveTextContent('Ficha');
    expect(nav).toHaveTextContent('Calendário');
    expect(nav).toHaveTextContent('Diário');
    await user.click(screen.getByRole('button', { name: 'Sair do modo leitura' }));
    expect(useUiStore.getState().readingMode).toBe(false);

    // A escolha do jogador resolve a decisão; a história segue sozinha para o banquete.
    await user.click(screen.getByRole('button', { name: /Deixar o Chapéu decidir sozinho/ }));
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.protagonist.education.assignedHouse).not.toBeNull(), { timeout: 10_000 });
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.narrative?.flags).toContain('feast-done'), { timeout: 10_000 });
  });
});
