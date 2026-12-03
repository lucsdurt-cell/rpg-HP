/**
 * Etapa 4 — testes de interface dos módulos de tempo (Passagem do tempo, Calendário e agenda,
 * Rotinas e Projetos) com uma campanha real criada pelo fluxo de criação. Toda mudança passa por
 * comandos do motor; aqui conferimos o que o jogador vê, o que é gravado e o que é recusado.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CAMPAIGN_KEY_PREFIX, createLocalCampaignRepository, setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { campaignFixture, tcmd } from './timeHelpers';
import { renderApp, setViewport } from './utils';

type Campaign = ReturnType<typeof campaignFixture>;

// Páginas completas (layout + motor real) em jsdom: mais lentas que testes unitários.
vi.setConfig({ testTimeout: 20_000 });

async function startCampaign(prepare?: (c: Campaign) => Campaign): Promise<Campaign> {
  setCampaignRepository(createLocalCampaignRepository(localStorage));
  const base = campaignFixture();
  const c = prepare ? prepare(base) : base;
  await act(async () => {
    await useCampaignStore.getState().start(c);
  });
  return c;
}

const clockNow = () => useCampaignStore.getState().campaign?.state.time.clock.now ?? Number.NaN;
/** Nova leitura do armazenamento (com validação e migração), como ao recarregar a página. */
const stored = (id: string) => createLocalCampaignRepository(localStorage).getCampaign(id);

/** Espera um aviso (toast) com o título indicado na região de notificações. */
async function expectToast(title: string | RegExp, timeout = 5000) {
  await waitFor(() => expect(within(screen.getByRole('region', { name: 'Avisos' })).getAllByText(title).length).toBeGreaterThan(0), { timeout });
}

/** Acontecimento pessoal com decisão obrigatória e irreversível, 30 minutos depois do início. */
function withRequiredDecision(c: Campaign): Campaign {
  const t = c.state.time;
  const out = tcmd(t, {
    type: 'schedule-event',
    event: {
      kind: 'personal', title: 'Convite do clube de duelos', at: t.clock.now + 30, relevance: 'relevant',
      effect: {
        kind: 'decision', prompt: 'Entrar para o clube de duelos?', required: true,
        options: [
          { id: 'sim', label: 'Entrar no clube', setFlags: {}, irreversible: true, note: 'A matrícula não pode ser desfeita.' },
          { id: 'nao', label: 'Recusar por enquanto', setFlags: {}, irreversible: false },
        ],
      },
    },
  });
  return { ...c, state: { ...c.state, time: out.time } };
}

describe('Etapa 4 — navegação e demonstração', () => {
  it('a barra lateral lista o grupo "Tempo e rotina" com os quatro módulos disponíveis', async () => {
    await startCampaign();
    renderApp('/campanha/tempo');
    const nav = await screen.findByRole('navigation', { name: 'Navegação do jogo' });
    for (const name of ['Passagem do tempo', 'Calendário e agenda', 'Rotinas', 'Projetos']) {
      const link = within(nav).getByRole('link', { name: new RegExp(`^${name}`) });
      expect(link).toBeInTheDocument();
      expect(link.getAttribute('aria-label') ?? link.textContent).not.toMatch(/planejado/i);
    }
  });

  it.each([
    ['tempo', 'Passagem do tempo indisponível'],
    ['calendario', 'Calendário indisponível'],
    ['rotinas', 'Rotinas indisponíveis'],
    ['projetos', 'Projetos indisponíveis'],
  ])('/demo/%s explica que a demonstração não tem relógio real e não grava nada', async (path, title) => {
    const before = localStorage.length;
    renderApp(`/demo/${path}`);
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText(/nunca grava dados/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nova campanha' })).toHaveAttribute('href', '/nova-campanha');
    expect(screen.queryByRole('button', { name: 'Avançar o tempo' })).not.toBeInTheDocument();
    expect(localStorage.length).toBe(before);
    expect(useCampaignStore.getState().campaign).toBeNull();
  });
});

describe('Etapa 4 — Passagem do tempo', () => {
  it('avanço de 1 hora: prévia, execução, aviso, relógio gravado e relatório', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    const t0 = clockNow();
    renderApp('/campanha/tempo');
    expect(await screen.findByRole('heading', { level: 1, name: 'Passagem do tempo' })).toBeInTheDocument();
    const advance = screen.getByRole('button', { name: 'Avançar o tempo' });
    expect(advance).toBeDisabled();
    expect(screen.getByText('Escolha um destino para ver quando o avanço termina.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '1 hora' }));
    expect(screen.getByRole('button', { name: '1 hora' })).toHaveAttribute('aria-pressed', 'true');
    const preview = screen.getByRole('region', { name: 'Prévia do avanço' });
    expect(within(preview).getByText('Termina em')).toBeInTheDocument();
    expect(within(preview).getByText('1 hora')).toBeInTheDocument();
    expect(advance).toBeEnabled();

    await user.click(advance);
    await expectToast(/^Avanço (concluído|interrompido)$/);
    expect(clockNow()).toBe(t0 + 60);
    // Persistido: a leitura do armazenamento traz o mesmo relógio.
    expect((await stored(c.id))?.state.time.clock.now).toBe(t0 + 60);
    // O último avanço aparece com acesso ao relatório.
    const last = await screen.findByRole('region', { name: 'Último avanço do tempo' });
    await user.click(within(last).getByRole('button', { name: 'Ver relatório' }));
    expect(screen.getByRole('tab', { name: 'Relatório' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/^Tempo dedicado/)).toBeInTheDocument();
  }, 20_000);

  it('avanço longo pede confirmação; cancelar não altera o relógio nem grava nada', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    const t0 = clockNow();
    const snapshot = localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${c.id}`);
    renderApp('/campanha/tempo');
    await user.click(await screen.findByRole('button', { name: '1 mês' }));
    expect(screen.getByText(/Avanço longo \(mais de 30 dias\)/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Avançar o tempo' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Confirmar avanço longo?' });
    expect(within(dialog).getByText(/não pode ser desfeito/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(clockNow()).toBe(t0);
    expect(localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${c.id}`)).toBe(snapshot);
  });

  it('intervalo personalizado e destino inválido: a prévia mostra o erro do motor e bloqueia o botão', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/tempo');
    const until = await screen.findByRole('group', { name: 'Até uma data e hora' });
    const dateGroup = within(until).getByRole('group', { name: 'Data' });
    const year = within(dateGroup).getByLabelText('Ano');
    await user.clear(year);
    await user.type(year, '1990');
    await user.click(within(until).getByRole('button', { name: 'Usar data' }));
    const preview = screen.getByRole('region', { name: 'Prévia do avanço' });
    expect(within(preview).getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Avançar o tempo' })).toBeDisabled();

    await user.click(within(screen.getByRole('group', { name: 'Intervalo personalizado' })).getByRole('button', { name: 'Usar intervalo' }));
    expect(within(preview).getByText('Termina em')).toBeInTheDocument();
    const duration = within(preview).getByText('Duração').closest('div');
    if (!duration) throw new Error('duração não encontrada');
    expect(within(duration).getByText(/^2 dias/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Avançar o tempo' })).toBeEnabled();
  });

  it('decisão obrigatória interrompe, bloqueia novos avanços e, depois de escolhida, permite continuar', async () => {
    const user = userEvent.setup();
    const c = await startCampaign(withRequiredDecision);
    const t0 = clockNow();
    renderApp('/campanha/tempo');
    await user.click(await screen.findByRole('button', { name: '1 hora' }));
    await user.click(screen.getByRole('button', { name: 'Avançar o tempo' }));
    await expectToast('Avanço interrompido');
    expect(clockNow()).toBe(t0 + 30);

    const decisions = await screen.findByRole('region', { name: 'Decisões pendentes' });
    expect(within(decisions).getByRole('heading', { name: 'Entrar para o clube de duelos?' })).toBeInTheDocument();
    expect(within(decisions).getByText('Obrigatória')).toBeInTheDocument();
    expect(within(decisions).getByText('Irreversível')).toBeInTheDocument();

    const last = screen.getByRole('region', { name: 'Último avanço do tempo' });
    expect(within(last).getByText(/^Resolva a decisão pendente/)).toBeInTheDocument();
    expect(within(last).getByRole('button', { name: 'Continuar avanço' })).toBeDisabled();
    // Um novo avanço também fica bloqueado enquanto a decisão obrigatória estiver aberta.
    await user.click(screen.getByRole('button', { name: '15 minutos' }));
    expect(screen.getByText(/^Decisão obrigatória pendente/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Avançar o tempo' })).toBeDisabled();

    // Opção irreversível pede confirmação; cancelar não decide nada.
    const option = within(decisions).getByText('Entrar no clube').closest('li');
    if (!option) throw new Error('opção não encontrada');
    await user.click(within(option).getByRole('button', { name: 'Escolher' }));
    let confirm = await screen.findByRole('alertdialog', { name: 'Decisão irreversível' });
    expect(within(confirm).getByText(/A matrícula não pode ser desfeita/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(useCampaignStore.getState().campaign?.state.time.decisions.find((d) => d.status === 'open')).toBeTruthy();

    await user.click(within(option).getByRole('button', { name: 'Escolher' }));
    confirm = await screen.findByRole('alertdialog', { name: 'Decisão irreversível' });
    await user.click(within(confirm).getByRole('button', { name: 'Decidir' }));
    await expectToast('Decisão registrada: Entrar no clube');
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Decisões pendentes' })).not.toBeInTheDocument());
    const decided = useCampaignStore.getState().campaign?.state.time.decisions[0];
    expect(decided).toMatchObject({ status: 'resolved', choiceId: 'sim' });
    expect((await stored(c.id))?.state.time.decisions[0]).toMatchObject({ status: 'resolved', choiceId: 'sim' });

    const resume = within(screen.getByRole('region', { name: 'Último avanço do tempo' })).getByRole('button', { name: 'Continuar avanço' });
    await waitFor(() => expect(resume).toBeEnabled());
    await user.click(resume);
    await expectToast('Avanço concluído');
    expect(clockNow()).toBe(t0 + 60);
  }, 20_000);

  it('automação: alterar um interruptor e salvar grava pela mesma via de comandos', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/tempo');
    await user.click(await screen.findByRole('tab', { name: 'Automação' }));
    const save = screen.getByRole('button', { name: 'Salvar automação' });
    expect(save).toBeDisabled();
    const toggle = screen.getByRole('switch', { name: 'Priorizar descanso' });
    const before = toggle.getAttribute('aria-checked');
    await user.click(toggle);
    expect(save).toBeEnabled();
    await user.click(save);
    await expectToast('Automação salva.');
    const expected = before !== 'true';
    expect(useCampaignStore.getState().campaign?.state.time.automation.prioritizeRest).toBe(expected);
    expect((await stored(c.id))?.state.time.automation.prioritizeRest).toBe(expected);
  });

  it('histórico pessoal abre com linha do tempo, resumos e evolução', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/tempo');
    await user.click(await screen.findByRole('tab', { name: 'Histórico' }));
    for (const name of ['Linha do tempo', 'Resumos', 'Evolução']) expect(screen.getByRole('tab', { name })).toBeInTheDocument();
  });
});

describe('Etapa 4 — Calendário e agenda', () => {
  it('grade mensal: hoje é o plano real, dias futuros são previsão e as setas movem o foco', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/calendario');
    expect(await screen.findByRole('heading', { level: 1, name: 'Calendário e agenda' })).toBeInTheDocument();
    const grid = screen.getByRole('grid', { name: /^Calendário de julho de 1991/i });
    const today = within(grid).getByRole('button', { name: /^24 de julho · hoje/ });
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveAttribute('tabindex', '0');
    expect(screen.getByText('Hoje — plano real')).toBeInTheDocument();

    today.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^25 de julho/);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^1 de agosto/);

    await user.click(within(grid).getByRole('button', { name: /^26 de julho/ }));
    expect(await screen.findByText('Previsão')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByRole('grid', { name: /^Calendário de agosto de 1991/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(screen.getByRole('grid', { name: /^Calendário de julho de 1991/i })).toBeInTheDocument();
    expect(screen.getByText('Hoje — plano real')).toBeInTheDocument();
  });

  it('compromissos: marcar, ver no calendário e cancelar com confirmação', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/calendario');
    await user.click(await screen.findByRole('tab', { name: 'Compromissos e lembretes' }));
    await user.click(screen.getByRole('button', { name: 'Novo compromisso' }));
    const editor = await screen.findByRole('dialog', { name: 'Novo compromisso' });
    const submit = within(editor).getByRole('button', { name: 'Marcar compromisso' });
    expect(submit).toBeDisabled();
    await user.type(within(editor).getByRole('textbox', { name: /^Título/ }), 'Visita ao Beco Diagonal');
    await user.click(submit);
    await expectToast(/^Compromisso marcado/);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Novo compromisso' })).not.toBeInTheDocument());
    const upcoming = screen.getByRole('region', { name: 'Próximos compromissos' });
    expect(within(upcoming).getByText('Visita ao Beco Diagonal')).toBeInTheDocument();
    expect(useCampaignStore.getState().campaign?.state.time.appointments.some((a) => a.title === 'Visita ao Beco Diagonal')).toBe(true);
    expect((await stored(c.id))?.state.time.appointments.some((a) => a.title === 'Visita ao Beco Diagonal')).toBe(true);

    await user.click(within(upcoming).getByRole('button', { name: 'Cancelar' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Cancelar “Visita ao Beco Diagonal”?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancelar compromisso' }));
    await expectToast('Compromisso cancelado: Visita ao Beco Diagonal');
    const history = await screen.findByRole('region', { name: 'Histórico de compromissos' });
    expect(within(history).getByText('Visita ao Beco Diagonal')).toBeInTheDocument();
    expect(useCampaignStore.getState().campaign?.state.time.appointments.find((a) => a.title === 'Visita ao Beco Diagonal')?.status).toBe('cancelled');
  }, 20_000);

  it('lembretes: criar e cancelar', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/calendario');
    await user.click(await screen.findByRole('tab', { name: 'Compromissos e lembretes' }));
    expect(screen.getByText('Nenhum lembrete agendado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Novo lembrete' }));
    const editor = await screen.findByRole('dialog', { name: 'Novo lembrete' });
    await user.type(within(editor).getByRole('textbox', { name: /^Título/ }), 'Comprar pena nova');
    await user.click(within(editor).getByRole('button', { name: 'Criar lembrete' }));
    await expectToast('Lembrete criado: Comprar pena nova');
    const panel = screen.getByRole('region', { name: 'Lembretes' });
    expect(await within(panel).findByText('Comprar pena nova')).toBeInTheDocument();
    const reminder = useCampaignStore.getState().campaign?.state.time.events.find((e) => e.title === 'Comprar pena nova');
    expect(reminder).toMatchObject({ kind: 'personal', origin: 'player', status: 'scheduled' });

    const item = within(panel).getByText('Comprar pena nova').closest('li');
    if (!item) throw new Error('lembrete não encontrado');
    expect(within(item).getByText('Agendado')).toBeInTheDocument();
    await user.click(within(item).getByRole('button', { name: 'Cancelar' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Cancelar o lembrete “Comprar pena nova”?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancelar lembrete' }));
    await expectToast('Lembrete cancelado: Comprar pena nova');
    await waitFor(() => expect(within(panel).getByText('Nenhum lembrete agendado')).toBeInTheDocument());
    expect(useCampaignStore.getState().campaign?.state.time.events.find((e) => e.title === 'Comprar pena nova')?.status).toBe('cancelled');
  }, 20_000);

  it('calendário escolar: data canônica protegida, ajuste inválido recusado, ajuste válido e restauração', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/calendario');
    await user.click(await screen.findByRole('tab', { name: 'Calendário escolar' }));
    const section = screen.getByRole('region', { name: 'Calendário escolar' });
    expect(within(section).getByText(/ano letivo 1991–92/)).toBeInTheDocument();
    expect(within(section).getAllByText('Data canônica (não editável)').length).toBeGreaterThan(0);
    expect(within(section).queryByText('Ajustada')).not.toBeInTheDocument();

    const term1 = within(section).getByText('Primeiro período de aulas').closest('li');
    if (!term1) throw new Error('período não encontrado');
    // Início depois do fim: o motor recusa e nada é gravado.
    await user.click(within(term1).getByRole('button', { name: 'Ajustar datas' }));
    let dialog = await screen.findByRole('dialog', { name: 'Ajustar: Primeiro período de aulas' });
    const startDay = within(within(dialog).getByRole('group', { name: 'Início (inclusivo)' })).getByLabelText('Dia');
    const startMonth = within(within(dialog).getByRole('group', { name: 'Início (inclusivo)' })).getByRole('combobox');
    await user.selectOptions(startMonth, '12');
    await user.clear(startDay);
    await user.type(startDay, '28');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar datas' }));
    await expectToast('Ação não realizada');
    expect(screen.getByRole('dialog', { name: 'Ajustar: Primeiro período de aulas' })).toBeInTheDocument();
    expect(useCampaignStore.getState().campaign?.state.time.academicOverrides).toEqual(c.state.time.academicOverrides);
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    // Ajuste válido: o fim do primeiro período passa de 20 para 18 de dezembro.
    await user.click(within(term1).getByRole('button', { name: 'Ajustar datas' }));
    dialog = await screen.findByRole('dialog', { name: 'Ajustar: Primeiro período de aulas' });
    const endDay = within(within(dialog).getByRole('group', { name: 'Fim (inclusivo)' })).getByLabelText('Dia');
    await user.clear(endDay);
    await user.type(endDay, '18');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar datas' }));
    await expectToast('Datas ajustadas para esta campanha. O plano do dia foi recalculado.');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Ajustar:/ })).not.toBeInTheDocument());
    expect(within(section).getByText('Ajustada')).toBeInTheDocument();
    expect(within(term1).getByText(/02\/09\/1991 – 18\/12\/1991/)).toBeInTheDocument();
    expect((await stored(c.id))?.state.time.academicOverrides.length).toBe(1);

    await user.click(within(section).getByRole('button', { name: 'Restaurar datas do modelo' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Restaurar as datas do modelo?' });
    await user.click(within(confirm).getByRole('button', { name: 'Restaurar' }));
    await expectToast('Datas do modelo restauradas.');
    await waitFor(() => expect(within(section).queryByText('Ajustada')).not.toBeInTheDocument());
  }, 20_000);
});

describe('Etapa 4 — Rotinas', () => {
  it('criar, abandonar definitivamente (com aviso) e reativar como nova rotina', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/rotinas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Rotinas' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Necessidades básicas \([1-9]/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Nova rotina' }));
    const editor = await screen.findByRole('dialog', { name: 'Nova rotina' });
    const name = within(editor).getByRole('textbox', { name: /^Nome/ });
    await user.clear(name);
    expect(within(editor).getByRole('button', { name: 'Salvar rotina' })).toBeDisabled();
    expect(within(editor).getByText('Informe um nome.')).toBeInTheDocument();
    await user.type(name, 'Leitura de teoria');
    await user.click(within(editor).getByRole('button', { name: 'Salvar rotina' }));
    await expectToast('Rotina criada: Leitura de teoria');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nova rotina' })).not.toBeInTheDocument());
    const card = screen.getByRole('article', { name: 'Rotina Leitura de teoria' });
    expect(screen.getByRole('tab', { name: 'Atuais (1)' })).toBeInTheDocument();
    expect((await stored(c.id))?.state.time.routines.some((r) => r.name === 'Leitura de teoria')).toBe(true);

    await user.click(within(card).getByRole('button', { name: 'Abandonar definitivamente' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Abandonar “Leitura de teoria” definitivamente?' });
    expect(within(confirm).getByText(/NUNCA são retomadas automaticamente/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Abandonar definitivamente' }));
    await expectToast('Leitura de teoria: abandonar definitivamente.');
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Encerradas (1)' })).toBeInTheDocument());
    expect(useCampaignStore.getState().campaign?.state.time.routines.find((r) => r.name === 'Leitura de teoria')?.status).toBe('abandoned');

    await user.click(screen.getByRole('tab', { name: 'Encerradas (1)' }));
    const finished = screen.getByRole('article', { name: 'Rotina Leitura de teoria' });
    expect(within(finished).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    await user.click(within(finished).getByRole('button', { name: 'Reativar (nova rotina)' }));
    const reactivate = await screen.findByRole('alertdialog', { name: 'Reativar “Leitura de teoria”?' });
    await user.click(within(reactivate).getByRole('button', { name: 'Criar nova rotina' }));
    await expectToast('Nova rotina criada a partir de “Leitura de teoria”.');
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Atuais (1)' })).toBeInTheDocument());
    const routines = useCampaignStore.getState().campaign?.state.time.routines.filter((r) => r.name === 'Leitura de teoria') ?? [];
    expect(routines.map((r) => r.status).sort()).toEqual(['abandoned', 'active']);
  }, 20_000);

  it('editar mantém a recorrência anual e as estações; pausar e retomar', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/rotinas');
    await user.click(await screen.findByRole('button', { name: 'Nova rotina' }));
    let editor = await screen.findByRole('dialog', { name: 'Nova rotina' });
    const name = within(editor).getByRole('textbox', { name: /^Nome/ });
    await user.clear(name);
    await user.type(name, 'Festa de aniversário');
    await user.selectOptions(within(editor).getByRole('combobox', { name: 'Repetição' }), 'yearly');
    const day = within(editor).getByRole('textbox', { name: 'Dia' });
    await user.clear(day);
    await user.type(day, '1');
    await user.selectOptions(within(editor).getByRole('combobox', { name: 'Mês' }), '3');
    await user.click(within(editor).getByRole('button', { name: 'Salvar rotina' }));
    await expectToast('Rotina criada: Festa de aniversário');

    const card = await screen.findByRole('article', { name: 'Rotina Festa de aniversário' });
    expect(useCampaignStore.getState().campaign?.state.time.routines.find((r) => r.name === 'Festa de aniversário')?.recurrence.pattern).toEqual({ kind: 'yearly', month: 3, day: 1 });
    await user.click(within(card).getByRole('button', { name: 'Editar' }));
    editor = await screen.findByRole('dialog', { name: 'Editar: Festa de aniversário' });
    expect(within(editor).getByRole('combobox', { name: 'Repetição' })).toHaveValue('yearly');
    expect(within(editor).getByRole('combobox', { name: 'Mês' })).toHaveValue('3');
    await user.click(within(editor).getByRole('button', { name: 'Salvar rotina' }));
    await expectToast('Rotina alterada: Festa de aniversário');
    expect(useCampaignStore.getState().campaign?.state.time.routines.find((r) => r.name === 'Festa de aniversário')?.recurrence.pattern).toEqual({ kind: 'yearly', month: 3, day: 1 });

    await user.click(within(screen.getByRole('article', { name: 'Rotina Festa de aniversário' })).getByRole('button', { name: 'Pausar' }));
    await expectToast('Festa de aniversário: pausar.');
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.time.routines.find((r) => r.name === 'Festa de aniversário')?.status).toBe('paused'));
    await user.click(within(screen.getByRole('article', { name: 'Rotina Festa de aniversário' })).getByRole('button', { name: 'Retomar' }));
    await waitFor(() => expect(useCampaignStore.getState().campaign?.state.time.routines.find((r) => r.name === 'Festa de aniversário')?.status).toBe('active'));
  }, 20_000);

  it('modelos: aplicar pede confirmação e cria as rotinas do modelo', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/rotinas');
    await user.click(await screen.findByRole('tab', { name: 'Modelos' }));
    const apply = screen.getAllByRole('button', { name: /^Aplicar modelo \(\d+ rotinas?\)$/ })[0];
    if (!apply) throw new Error('nenhum modelo');
    const count = Number(/\((\d+)/.exec(apply.textContent ?? '')?.[1] ?? 0);
    expect(count).toBeGreaterThan(0);
    const before = useCampaignStore.getState().campaign?.state.time.routines.length ?? 0;
    await user.click(apply);
    const confirm = await screen.findByRole('alertdialog', { name: /^Aplicar o modelo/ });
    await user.click(within(confirm).getByRole('button', { name: 'Aplicar modelo' }));
    await expectToast(/^Modelo aplicado/);
    expect(useCampaignStore.getState().campaign?.state.time.routines.length).toBe(before + count);
  }, 20_000);
});

describe('Etapa 4 — Projetos', () => {
  it('criar um projeto, pausar e abandonar com confirmação', async () => {
    const user = userEvent.setup();
    const c = await startCampaign();
    renderApp('/campanha/projetos');
    expect(await screen.findByRole('heading', { level: 1, name: 'Projetos' })).toBeInTheDocument();
    expect(screen.getByText('Nenhum projeto em aberto.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Novo projeto' }));
    const editor = await screen.findByRole('dialog', { name: 'Novo projeto' });
    await user.type(within(editor).getByRole('textbox', { name: /^Nome/ }), 'Dominar o Wingardium Leviosa');
    await user.click(within(editor).getByRole('button', { name: 'Adicionar etapa' }));
    // Segunda etapa sem duração definida (campo "Horas" vazio): nunca se conclui sozinha.
    const hours = within(editor).getAllByRole('textbox', { name: 'Horas' });
    expect(hours).toHaveLength(2);
    const second = hours[1];
    if (!second) throw new Error('etapa não encontrada');
    await user.clear(second);
    await user.click(within(editor).getByRole('button', { name: 'Criar projeto' }));
    await expectToast('Projeto criado: Dominar o Wingardium Leviosa. Vincule rotinas a ele para investir tempo.');
    const card = await screen.findByRole('article', { name: 'Projeto Dominar o Wingardium Leviosa' });
    expect(screen.getByRole('tab', { name: 'Em aberto (1)' })).toBeInTheDocument();
    const project = (await stored(c.id))?.state.time.projects.find((p) => p.name === 'Dominar o Wingardium Leviosa');
    expect(project?.status).toBe('active');
    expect(project?.stages.map((s) => s.requiredMinutes)).toEqual([20 * 60, null]);

    await user.click(within(card).getByRole('button', { name: 'Pausar' }));
    await expectToast('Dominar o Wingardium Leviosa: pausar.');
    await waitFor(() => expect(within(screen.getByRole('article', { name: 'Projeto Dominar o Wingardium Leviosa' })).getByText('Pausado')).toBeInTheDocument());

    await user.click(within(screen.getByRole('article', { name: 'Projeto Dominar o Wingardium Leviosa' })).getByRole('button', { name: 'Abandonar' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Abandonar “Dominar o Wingardium Leviosa”?' });
    await user.click(within(confirm).getByRole('button', { name: 'Abandonar projeto' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Encerrados (1)' })).toBeInTheDocument());
    expect(useCampaignStore.getState().campaign?.state.time.projects.find((p) => p.name === 'Dominar o Wingardium Leviosa')?.status).toBe('abandoned');
  }, 20_000);
});

describe('Etapa 4 — larguras de tela', () => {
  it.each([360, 1440])('os quatro módulos de tempo renderizam em %i px', async (w) => {
    setViewport(w);
    await startCampaign();
    for (const [path, title] of [
      ['tempo', 'Passagem do tempo'],
      ['calendario', 'Calendário e agenda'],
      ['rotinas', 'Rotinas'],
      ['projetos', 'Projetos'],
    ] as const) {
      const { unmount } = renderApp(`/campanha/${path}`);
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      unmount();
    }
  }, 20_000);
});
