/**
 * Etapa 8 — interface da linha do tempo (§61–§65): navegação para a aba certa, visibilidade (sem
 * segredos nem futuro), comparação desligada por padrão e configuração gravada pela loja.
 */
import 'fake-indexeddb/auto';
import { act, screen, within } from '@testing-library/react';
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
});

async function startCampaign() {
  repo = createIndexedDbRepository(`wwrpg-hist-${Date.now()}-${++n}`, localStorage);
  setCampaignRepository(repo);
  const c = campaignFixture('HIST-8');
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

describe('Etapa 8 — Linha do tempo', () => {
  it('o menu lateral abre a página na aba Acontecimentos, com o passado público e sem segredos', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha');
    const nav = await screen.findByRole('navigation', { name: 'Navegação do jogo' });
    await user.click(within(nav).getByRole('link', { name: /Linha do tempo/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Linha do tempo' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Acontecimentos' })).toHaveAttribute('aria-selected', 'true');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Período' }), 'before');
    // Paginação: percorre todas as páginas procurando o passado público e nenhum segredo.
    const titles: string[] = [];
    for (let i = 0; i < 10; i++) {
      titles.push(...screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent ?? ''));
      const next = screen.getByRole('button', { name: 'Próxima' });
      if ((next as HTMLButtonElement).disabled) break;
      await user.click(next);
    }
    expect(titles).toContain('Fundação de Hogwarts');
    expect(titles.some((t) => /diário|Régulo|horcrux/i.test(t))).toBe(false);
  });

  it('a comparação com os livros fica desligada até o jogador ligar (com aviso de spoiler)', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/linha-do-tempo?aba=comparacao');
    expect(await screen.findByText('Comparação desligada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Abrir configuração' }));
    expect(screen.getByRole('tab', { name: 'Configuração' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('switch', { name: 'Comparar com os livros' }));
    expect(await screen.findByText('Configuração atualizada.')).toBeInTheDocument();
    expect(useCampaignStore.getState().campaign?.state.history?.config.compareWithCanon).toBe(true);
    await user.click(screen.getByRole('tab', { name: 'Comparar com os livros' }));
    expect(await screen.findByRole('note')).toHaveTextContent(/Contém spoilers/);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('na demonstração, a página explica que não há história de campanha', async () => {
    renderApp('/demo/linha-do-tempo');
    expect(await screen.findByText('Linha do tempo indisponível')).toBeInTheDocument();
  });
});
