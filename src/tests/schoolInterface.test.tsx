/**
 * Etapa 10 — interface de Hogwarts: navegação para a aba certa (`?aba=`), comandos escolares reais
 * pela loja e demonstração sem dados de campanha.
 */
import 'fake-indexeddb/auto';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import { setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { nicoAtSchool } from './schoolHelpers';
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
  repo = createIndexedDbRepository(`wwrpg-school-${Date.now()}-${++n}`, localStorage);
  setCampaignRepository(repo);
  const c = nicoAtSchool();
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

describe('Etapa 10 — Hogwarts', () => {
  it('o menu lateral abre a página na aba Visão geral', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha');
    const nav = await screen.findByRole('navigation', { name: 'Navegação do jogo' });
    await user.click(within(nav).getByRole('link', { name: /Hogwarts/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Hogwarts' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Matriculado(a) em Hogwarts')).toBeInTheDocument();
  });

  it('cada aba abre direto pelo endereço (?aba=)', async () => {
    await startCampaign();
    const tabs: Array<[string, string]> = [
      ['disciplinas', 'Disciplinas'], ['horarios', 'Horários'], ['professores', 'Professores'], ['turmas', 'Turmas'], ['avaliacoes', 'Avaliações'], ['boletim', 'Boletim'],
      ['biblioteca', 'Biblioteca'], ['casas', 'Casas'], ['clubes', 'Clubes'], ['historico', 'Histórico'], ['configuracao', 'Configuração'],
    ];
    for (const [id, label] of tabs) {
      const view = renderApp(`/campanha/hogwarts?aba=${id}`);
      expect(await screen.findByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');
      view.unmount();
    }
  });

  it('a grade mostra as aulas da turma e o professor de cada disciplina', async () => {
    await startCampaign();
    renderApp('/campanha/hogwarts?aba=horarios');
    expect((await screen.findAllByText(/Poções/)).length).toBeGreaterThan(0);
    renderApp('/campanha/hogwarts?aba=professores');
    expect((await screen.findAllByText(/Quirrell/)).length).toBeGreaterThan(0);
  });

  it('criar um plano de estudo passa pelo comando escolar e vira rotina permanente', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/hogwarts?aba=disciplinas');
    await user.click(await screen.findByRole('button', { name: 'Criar plano de estudo' }));
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.school?.studyPlans.length).toBe(1));
    const plan = useCampaignStore.getState().campaign!.state.school!.studyPlans[0]!;
    expect(useCampaignStore.getState().campaign!.state.time.routines.some((r) => plan.routineIds.includes(r.id))).toBe(true);
    expect(await screen.findByText(/Plano de estudo criado/)).toBeInTheDocument();
  });

  it('a biblioteca não lista a Seção Reservada', async () => {
    await startCampaign();
    renderApp('/campanha/hogwarts?aba=biblioteca');
    expect(await screen.findByText(/A Seção Reservada não aparece no catálogo/)).toBeInTheDocument();
    expect(screen.queryByText(/cópia reservada/)).not.toBeInTheDocument();
  });

  it('na demonstração, a página explica que não há vida escolar de campanha', async () => {
    renderApp('/demo/hogwarts');
    expect(await screen.findByText('Hogwarts indisponível')).toBeInTheDocument();
  });
});
