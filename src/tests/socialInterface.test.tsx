/**
 * Etapa 9 — interface de Relacionamentos: navegação para a aba certa (`?aba=`), ações reais pela
 * loja (comando social), configuração gravada e demonstração sem dados de campanha.
 */
import 'fake-indexeddb/auto';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import { setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { nicoSorted } from './socialHelpers';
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
  repo = createIndexedDbRepository(`wwrpg-social-${Date.now()}-${++n}`, localStorage);
  setCampaignRepository(repo);
  const c = nicoSorted();
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

describe('Etapa 9 — Relacionamentos', () => {
  it('o menu lateral abre a página na aba Pessoas', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha');
    const nav = await screen.findByRole('navigation', { name: 'Navegação do jogo' });
    await user.click(within(nav).getByRole('link', { name: /Relacionamentos/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Relacionamentos' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Pessoas' })).toHaveAttribute('aria-selected', 'true');
  });

  it('cada aba abre direto pelo endereço (?aba=)', async () => {
    await startCampaign();
    const tabs: Array<[string, string]> = [['grupos', 'Grupos'], ['promessas', 'Promessas'], ['diario', 'Diário social'], ['configuracao', 'Configuração']];
    for (const [id, label] of tabs) {
      const view = renderApp(`/campanha/relacionamentos?aba=${id}`);
      expect(await screen.findByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');
      view.unmount();
    }
  });

  it('conversar com alguém por perto passa pelo comando social e muda a relação de verdade', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/relacionamentos');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Mostrar' }), 'nearby');
    await user.click(screen.getByRole('button', { name: 'Abrir a ficha de Hermione Granger' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Hermione Granger' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Conversar' }));
    await waitFor(() => {
      const s = useCampaignStore.getState().campaign?.state.social;
      const e = s?.edges.find((x) => x.from === 'char.hermione-granger' && x.to === c.state.protagonist.id);
      expect(e?.dims.familiarity ?? 0).toBeGreaterThan(0);
    });
    // Números ocultos não aparecem por padrão.
    const rel = screen.getByRole('heading', { name: 'Vocês dois' }).closest('section')!;
    for (const dd of rel.querySelectorAll('dd')) expect(dd.textContent).not.toMatch(/\d/);
  });

  it('a configuração é gravada pela loja', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/relacionamentos?aba=configuracao');
    await user.click(await screen.findByRole('switch', { name: 'Mostrar números das relações' }));
    expect(await screen.findByText('Configuração atualizada.')).toBeInTheDocument();
    expect(useCampaignStore.getState().campaign?.state.social?.config.showHiddenRelationshipValues).toBe(true);
  });

  it('na demonstração, a página explica que não há vida social de campanha', async () => {
    renderApp('/demo/relacionamentos');
    expect(await screen.findByText('Relacionamentos indisponíveis')).toBeInTheDocument();
  });
});
