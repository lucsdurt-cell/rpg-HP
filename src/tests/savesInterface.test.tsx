/**
 * Etapa 5 — interface de salvamentos, importação, diário e memórias (§99–§111) com IndexedDB
 * simulado (fake-indexeddb). Cada teste usa um banco próprio.
 */
import 'fake-indexeddb/auto';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import * as actions from '@/services/persistence/actions';
import { playerViewer } from '@/engine/memory/visibility';
import { exportCampaign } from '@/services/persistence/transfer';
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

async function startIdbCampaign(seed = 'UI-5') {
  repo = createIndexedDbRepository(`wwrpg-ui-${Date.now()}-${++n}`, localStorage);
  setCampaignRepository(repo);
  const c = campaignFixture(seed);
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

describe('Etapa 5 — navegação lateral (§109)', () => {
  it('cada opção abre a página e a aba corretas', async () => {
    const user = userEvent.setup();
    await startIdbCampaign();
    renderApp('/campanha');
    const nav = await screen.findByRole('navigation', { name: 'Navegação do jogo' });
    await user.click(within(nav).getByRole('link', { name: /Ficha de personagem/ }));
    expect(await screen.findByRole('tab', { name: 'Identidade' })).toHaveAttribute('aria-selected', 'true');
    await user.click(within(nav).getByRole('link', { name: /^Atributos/ }));
    expect(await screen.findByRole('tab', { name: 'Atributos' })).toHaveAttribute('aria-selected', 'true');
    await user.click(within(nav).getByRole('link', { name: /Diário/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Diário' })).toBeInTheDocument();
    await user.click(within(nav).getByRole('link', { name: /Memórias/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Memórias' })).toBeInTheDocument();
    await user.click(within(nav).getByRole('link', { name: /Salvamentos/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Salvamentos' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Estado atual' })).toHaveAttribute('aria-selected', 'true');
  });

  it('?aba= abre diretamente a aba pedida (Tempo → relatórios)', async () => {
    await startIdbCampaign();
    renderApp('/campanha/salvamentos?aba=armazenamento');
    expect(await screen.findByRole('tab', { name: 'Armazenamento' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('Etapa 5 — Salvamentos (§102)', () => {
  it('mostra estado real, cria salvamento manual e lista o checkpoint de criação', async () => {
    const user = userEvent.setup();
    await startIdbCampaign();
    renderApp('/campanha/salvamentos');
    expect(await screen.findByText('Revisão do estado:')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Criar salvamento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Criar salvamento manual' });
    const name = within(dialog).getByRole('textbox', { name: /Nome do salvamento/ });
    await user.clear(name);
    await user.type(name, 'Antes do baile');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('tab', { name: /Salvamentos e checkpoints/ }));
    expect(await screen.findByText('Antes do baile')).toBeInTheDocument();
    expect(screen.getAllByText(/Criação/).length).toBeGreaterThan(0);
  });

  it('demonstração não oferece salvamentos', async () => {
    renderApp('/demo/salvamentos');
    expect(await screen.findByText(/O modo demonstração nunca cria salvamentos/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Criar salvamento' })).not.toBeInTheDocument();
  });
});

describe('Etapa 5 — Carregar e importar (§99–§101)', () => {
  it('Carregar campanha lista cartões com metadados reais', async () => {
    const c = await startIdbCampaign();
    renderApp('/carregar');
    expect(await screen.findByRole('heading', { name: c.name })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Abrir|Continuar/ }).length).toBeGreaterThan(0);
  });

  it('importa um arquivo exportado como cópia e mostra a prévia antes de gravar', async () => {
    const user = userEvent.setup();
    const c = await startIdbCampaign();
    const db = await repo!.database();
    const { blob, filename } = await exportCampaign(db, c.id, { includeCheckpoints: false, includeAttachments: false, compress: false });
    const file = new File([blob], filename, { type: 'application/json' });
    renderApp('/importar');
    const input = await screen.findByLabelText(/arquivo/i, { selector: 'input' });
    await user.upload(input, file);
    expect(await screen.findByText(/Importar como cópia/)).toBeInTheDocument();
    const before = (await actions.listMetas()).length;
    await user.click(screen.getByRole('button', { name: 'Confirmar importação' }));
    expect(await screen.findByRole('button', { name: /Abrir campanha/ })).toBeInTheDocument();
    expect((await actions.listMetas()).length).toBe(before + 1);
  });

  it('recusa arquivo inválido sem gravar nada', async () => {
    const user = userEvent.setup();
    await startIdbCampaign();
    renderApp('/importar');
    const input = await screen.findByLabelText(/arquivo/i, { selector: 'input' });
    await user.upload(input, new File(['isto não é json'], 'ruim.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect((await actions.listMetas()).length).toBe(1);
  });
});

describe('Etapa 5 — Diário e memórias (§103–§108)', () => {
  it('cria anotação do jogador, encontra na pesquisa e abre o detalhe', async () => {
    const user = userEvent.setup();
    await startIdbCampaign();
    renderApp('/campanha/diario?aba=notas');
    const title = await screen.findByRole('textbox', { name: /Título/ });
    await user.type(title, 'Suspeita sobre o zelador');
    await user.type(screen.getByRole('textbox', { name: /Texto/ }), 'Ele sabia da passagem secreta.');
    await user.click(screen.getByRole('button', { name: /Criar anotação/ }));
    expect(await screen.findByRole('button', { name: /Suspeita sobre o zelador/ })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Pesquisa' }));
    await user.type(await screen.findByRole('searchbox'), 'zelador');
    const hit = await screen.findByRole('button', { name: /Suspeita sobre o zelador/ }, { timeout: 3000 });
    await user.click(hit);
    const dialog = await screen.findByRole('dialog', { name: 'Suspeita sobre o zelador' });
    expect(within(dialog).getByText('Ele sabia da passagem secreta.')).toBeInTheDocument();
  });

  it('registra objetivo e promessa; promessa ativa aparece filtrada', async () => {
    const user = userEvent.setup();
    const c = await startIdbCampaign();
    await actions.memoryCommand(c.id, {
      type: 'record-promise', operationId: 'p-ui-1', at: c.state.time.clock.now, authorId: c.protagonistId, recipientId: c.protagonistId,
      content: 'Voltar à casa da avó no verão', context: '', conditions: '', deadline: null, witnesses: [],
    });
    renderApp('/campanha/memorias?aba=promessas');
    expect(await screen.findByRole('button', { name: /Voltar à casa da avó no verão/ })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Objetivos' }));
    await user.type(await screen.findByRole('textbox', { name: /Novo objetivo/ }), 'Entrar para o time de quadribol');
    await user.click(screen.getByRole('button', { name: 'Registrar objetivo' }));
    expect(await screen.findByRole('button', { name: /Entrar para o time de quadribol/ })).toBeInTheDocument();
  });

  it('cria promessa pelo formulário e só a cumpre com uma decisão registrada como evidência', async () => {
    const user = userEvent.setup();
    const c = await startIdbCampaign();
    const now = c.state.time.clock.now;
    await actions.memoryCommand(c.id, { type: 'record-person', operationId: 'pp-ui', at: now, characterId: 'npc-avo', knownName: 'Avó Matilde', aliases: [], knownInfo: [] });
    await actions.memoryCommand(c.id, {
      type: 'record-decision', operationId: 'dec-ui', at: now, title: 'Decidi visitar a avó no domingo', situation: '', participants: [c.protagonistId],
      options: [], choiceId: null, customAction: 'Vou visitar a avó', result: 'Visita feita', immediate: [],
    });
    renderApp('/campanha/memorias?aba=promessas');
    await user.click(await screen.findByRole('button', { name: /Registrar promessa feita agora/ }));
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Para quem' }), 'npc-avo');
    await user.type(screen.getByRole('textbox', { name: /O que foi prometido/ }), 'Visitar a avó no domingo');
    await user.click(screen.getByRole('button', { name: 'Registrar promessa' }));
    await user.click(await screen.findByRole('button', { name: /Visitar a avó no domingo/ }));

    const dialog = await screen.findByRole('dialog', { name: /Visitar a avó no domingo/ });
    // Sem evidência, o motor recusa "Cumprida" e a promessa continua ativa.
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText(/só pode ser marcada como cumprida/)).toBeInTheDocument();

    const evidence = within(dialog).getByRole('combobox', { name: /Acontecimento ou decisão que cumpre a promessa/ });
    await waitFor(() => expect(within(evidence).getByRole('option', { name: /Decidi visitar a avó/ })).toBeInTheDocument());
    await user.selectOptions(evidence, within(evidence).getByRole('option', { name: /Decidi visitar a avó/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }));
    await waitFor(async () => {
      const r = await actions.queryEntries(c.id, playerViewer(c.protagonistId, 'immersion'), { kinds: ['promise'], states: ['fulfilled'] });
      expect(r.items).toHaveLength(1);
      expect(r.items[0]!.entry.data.kind === 'promise' && r.items[0]!.entry.data.resolution?.evidence[0]?.kind).toBe('decision');
    });
  });

  it('sem campanha mostra estado vazio honesto', async () => {
    renderApp('/campanha/memorias');
    expect(await screen.findByText('Memórias indisponíveis')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma campanha ativa.')).toBeInTheDocument();
  });
});
