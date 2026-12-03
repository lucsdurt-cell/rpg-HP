/**
 * Etapa 4 — testes de interface da reta final (§76–§83) com uma campanha real: aba "Semana",
 * navegação por dia e semana na aba "Mês", próxima ocorrência e "Duplicar" nas rotinas, painel
 * de projetos (etapa atual, próxima sessão, aviso de motor futuro, "Tempo investido") e o cartão
 * de interrupção (tempo avançado/restante, relatório parcial, "Alterar rotinas").
 * Navegar e consultar nunca avançam o relógio; criar e duplicar passam pelos comandos do motor.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createLocalCampaignRepository, setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { campaignFixture, tcmd } from './timeHelpers';
import { renderApp } from './utils';

type Campaign = ReturnType<typeof campaignFixture>;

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
const routines = () => useCampaignStore.getState().campaign?.state.time.routines ?? [];

async function expectToast(title: string | RegExp, timeout = 5000) {
  await waitFor(() => expect(within(screen.getByRole('region', { name: 'Avisos' })).getAllByText(title).length).toBeGreaterThan(0), { timeout });
}

/** Valor (dd) de um termo (dt) dentro de um bloco. */
function dd(scope: HTMLElement, term: string): string | null | undefined {
  return within(scope).getByText(term).closest('div')?.querySelector('dd')?.textContent;
}

/** Decisão obrigatória 30 minutos depois do início: o avanço é interrompido nesse instante. */
function withRequiredDecision(c: Campaign): Campaign {
  const t = c.state.time;
  const out = tcmd(t, {
    type: 'schedule-event',
    event: {
      kind: 'personal', title: 'Coruja urgente', at: t.clock.now + 30, relevance: 'relevant',
      effect: { kind: 'decision', prompt: 'Responder agora?', required: true, options: [{ id: 'sim', label: 'Responder', setFlags: {}, irreversible: false }, { id: 'nao', label: 'Ignorar', setFlags: {}, irreversible: false }] },
    },
  });
  return { ...c, state: { ...c.state, time: out.time } };
}

describe('Etapa 4 — Calendário: semana e navegação por dia (§76–§77)', () => {
  it('aba Semana: sete dias (hoje = plano real), semana seguinte/anterior e "Esta semana" sem mexer no relógio', async () => {
    const user = userEvent.setup();
    await startCampaign();
    const t0 = clockNow();
    const snapshot = JSON.stringify(useCampaignStore.getState().campaign?.state.time);
    renderApp('/campanha/calendario');
    await user.click(await screen.findByRole('tab', { name: 'Semana' }));
    // 24/07/1991 é uma quarta-feira: a semana vai de domingo, 21, a sábado, 27.
    expect(screen.getByRole('heading', { level: 3, name: 'Semana de 21/07/1991 a 27/07/1991' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Semana de 21/07/1991 a 27/07/1991' });
    expect(within(list).getAllByRole('region')).toHaveLength(7);
    const today = within(list).getByRole('region', { name: /24 de julho de 1991/ });
    expect(within(today).getByText('Hoje — plano real')).toBeInTheDocument();
    expect(within(within(list).getByRole('region', { name: /25 de julho de 1991/ })).getByText('Previsão')).toBeInTheDocument();
    expect(within(within(list).getByRole('region', { name: /23 de julho de 1991/ })).getByText('Registro')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Exibir' })).toHaveValue('no-needs');
    expect(screen.getByRole('button', { name: 'Esta semana' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Semana seguinte' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Semana de 28/07/1991 a 03/08/1991' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Esta semana' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Esta semana' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Semana de 21/07/1991 a 27/07/1991' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Semana de 14/07/1991 a 20/07/1991' })).toBeInTheDocument();

    // Filtro "Tudo" volta a mostrar sono, refeições e higiene de hoje.
    await user.click(screen.getByRole('button', { name: 'Esta semana' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Exibir' }), 'all');
    const todayAll = within(screen.getByRole('list', { name: 'Semana de 21/07/1991 a 27/07/1991' })).getByRole('region', { name: /24 de julho de 1991/ });
    expect(within(todayAll).queryByText(/oculta\(s\) pelo filtro/)).not.toBeInTheDocument();

    expect(clockNow()).toBe(t0);
    expect(JSON.stringify(useCampaignStore.getState().campaign?.state.time)).toBe(snapshot);
  });

  it('aba Mês: dia e semana seguintes trocam o dia e o mês exibidos; "Voltar a hoje" retorna', async () => {
    const user = userEvent.setup();
    await startCampaign();
    const t0 = clockNow();
    renderApp('/campanha/calendario');
    const nav = await screen.findByRole('group', { name: 'Navegar pelos dias' });
    expect(within(nav).queryByRole('button', { name: 'Voltar a hoje' })).not.toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'Dia seguinte' }));
    expect(screen.getByRole('region', { name: /, 25 de julho de 1991$/ })).toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'Semana seguinte' }));
    expect(screen.getByRole('grid', { name: /^Calendário de agosto de 1991/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /, 1 de agosto de 1991$/ })).toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'Voltar a hoje' }));
    expect(screen.getByRole('grid', { name: /^Calendário de julho de 1991/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /, 24 de julho de 1991$/ })).toBeInTheDocument();
    expect(screen.getByText('Hoje — plano real')).toBeInTheDocument();
    expect(within(nav).queryByRole('button', { name: 'Voltar a hoje' })).not.toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'Semana anterior' }));
    await user.click(within(nav).getByRole('button', { name: 'Dia anterior' }));
    expect(screen.getByRole('region', { name: /, 16 de julho de 1991$/ })).toBeInTheDocument();
    expect(clockNow()).toBe(t0);
  });
});

describe('Etapa 4 — Calendário: visão anual (§15)', () => {
  it('aba Ano: doze meses, legenda, navegação por ano sem mexer no relógio e "Abrir" leva à grade mensal', async () => {
    const user = userEvent.setup();
    await startCampaign();
    const t0 = clockNow();
    const snapshot = JSON.stringify(useCampaignStore.getState().campaign?.state.time);
    renderApp('/campanha/calendario');
    await user.click(await screen.findByRole('tab', { name: 'Ano' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Ano de 1991' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Abrir .+ de 1991$/ })).toHaveLength(12);
    const legend = screen.getByRole('list', { name: 'Legenda da visão anual' });
    for (const text of ['Período letivo (linha contínua)', 'Exames (linha dupla)', 'Férias (linha tracejada)', 'Dia com marcações (ponto)', 'Hoje (número destacado)'])
      expect(within(legend).getByText(text)).toBeInTheDocument();
    const july = screen.getByRole('region', { name: 'julho' });
    expect(within(july).getByText('Mês atual')).toBeInTheDocument();
    expect(within(july).getByText('Hoje: dia 24')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Este ano' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Ano seguinte' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Ano de 1992' })).toBeInTheDocument();
    expect(screen.queryByText('Mês atual')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Este ano' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Ano de 1991' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ano anterior' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Ano de 1990' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ano seguinte' }));

    // "Abrir" troca para a aba Mês naquele mês, com o foco no dia 1 (fora do mês atual).
    await user.click(screen.getByRole('button', { name: 'Abrir dezembro de 1991' }));
    expect(screen.getByRole('tab', { name: 'Mês' })).toHaveAttribute('aria-selected', 'true');
    const grid = screen.getByRole('grid', { name: /^Calendário de dezembro de 1991/i });
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^1 de dezembro/));
    expect(within(grid).getByRole('button', { name: /^1 de dezembro/ })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('region', { name: /, 1 de dezembro de 1991$/ })).toBeInTheDocument();

    // Sair da aba Mês esquece o mês aberto: ao voltar, a grade mostra o mês de hoje.
    await user.click(screen.getByRole('tab', { name: 'Semana' }));
    await user.click(screen.getByRole('tab', { name: 'Mês' }));
    expect(screen.getByRole('grid', { name: /^Calendário de julho de 1991/i })).toBeInTheDocument();

    expect(clockNow()).toBe(t0);
    expect(JSON.stringify(useCampaignStore.getState().campaign?.state.time)).toBe(snapshot);
  });
});

describe('Etapa 4 — Métodos de treino e sequências de fases (§32)', () => {
  it('criar um método pelo motor, escolhê-lo numa rotina e transformá-lo numa sequência de fases', async () => {
    const user = userEvent.setup();
    await startCampaign();
    const t0 = clockNow();
    renderApp('/campanha/rotinas');
    await user.click(await screen.findByRole('tab', { name: 'Métodos de treino (0)' }));
    expect(screen.getByText('Nenhum método criado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Novo método' }));
    let dialog = await screen.findByRole('dialog', { name: 'Novo método de treino' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Nome/ }), 'Método da coruja');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar método' }));
    await expectToast('Método criado: Método da coruja');
    const methods = () => useCampaignStore.getState().campaign?.state.mechanics.methods ?? [];
    expect(methods().map((m) => [m.id, m.steps.length])).toEqual([['metodo-metodo-da-coruja', 8]]);
    const list = await screen.findByRole('region', { name: 'Métodos de treino' });
    expect(within(list).getByText(/^Etapas: Observação → Estudo teórico/)).toBeInTheDocument();
    expect(within(list).getByText(/nunca pelo nome/)).toBeInTheDocument();

    // O método aparece no editor de rotina (atividade de treino).
    await user.click(screen.getByRole('button', { name: 'Nova rotina' }));
    dialog = await screen.findByRole('dialog', { name: 'Nova rotina' });
    const select = within(dialog).getByRole('combobox', { name: 'Método de treino' });
    expect(within(select).getByRole('option', { name: 'Método da coruja' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    // Sequência: uma fase por etapa, distribuídas no ciclo; criada de uma vez pelo motor.
    await user.click(within(list).getByRole('button', { name: 'Criar sequência de fases: Método da coruja' }));
    dialog = await screen.findByRole('dialog', { name: 'Sequência: Método da coruja' });
    const summary = within(dialog).getByRole('region', { name: 'Resumo da sequência' });
    expect(within(summary).getByText(/^Ciclo de 10 dia\(s\): 9 de prática e 1 de pausa/)).toBeInTheDocument();
    expect(within(summary).getByText(/^Dias 4–5 · Execução/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Criar sequência' }));
    await expectToast('Sequência criada: Método da coruja (8 fases)');
    const phases = routines().filter((r) => r.sequence);
    expect(phases).toHaveLength(8);
    expect(phases.every((r) => r.training.methodId === 'metodo-metodo-da-coruja' && r.recurrence.pattern.kind === 'cycle')).toBe(true);
    const seq = await screen.findByRole('region', { name: 'Sequências de fases' });
    expect(within(seq).getByText(/^8 fase\(s\) · 8 ativa\(s\)/)).toBeInTheDocument();
    expect(clockNow()).toBe(t0);
  });
});

describe('Etapa 4 — Compromissos: editar os futuros (§15)', () => {
  it('"Editar" abre o editor preenchido e salvar altera o mesmo compromisso pelo motor', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/calendario');
    await user.click(await screen.findByRole('tab', { name: 'Compromissos e lembretes' }));
    await user.click(screen.getByRole('button', { name: 'Novo compromisso' }));
    let editor = await screen.findByRole('dialog', { name: 'Novo compromisso' });
    await user.type(within(editor).getByRole('textbox', { name: /^Título/ }), 'Visita ao Beco Diagonal');
    await user.click(within(editor).getByRole('button', { name: 'Marcar compromisso' }));
    await expectToast(/^Compromisso marcado/);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Novo compromisso' })).not.toBeInTheDocument());

    const upcoming = screen.getByRole('region', { name: 'Próximos compromissos' });
    await user.click(within(upcoming).getByRole('button', { name: 'Editar o compromisso Visita ao Beco Diagonal' }));
    editor = await screen.findByRole('dialog', { name: 'Editar: Visita ao Beco Diagonal' });
    const title = within(editor).getByRole('textbox', { name: /^Título/ });
    expect(title).toHaveValue('Visita ao Beco Diagonal');
    await user.clear(title);
    await user.type(title, 'Visita à livraria');
    await user.click(within(editor).getByRole('button', { name: 'Salvar alterações' }));
    await expectToast('Compromisso alterado: Visita à livraria');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Editar:/ })).not.toBeInTheDocument());
    expect(within(upcoming).getByText('Visita à livraria')).toBeInTheDocument();
    const appts = useCampaignStore.getState().campaign?.state.time.appointments ?? [];
    expect(appts).toHaveLength(1);
    expect(appts[0]).toMatchObject({ title: 'Visita à livraria', version: 2, status: 'planned' });
  });
});

describe('Etapa 4 — Rotinas: próxima ocorrência e duplicar (§78)', () => {
  it('o cartão mostra a próxima ocorrência e o último resultado; "Duplicar" cria uma rotina nova', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/rotinas');
    // Necessidades básicas não podem ser duplicadas (são únicas por personagem).
    expect(await screen.findByRole('heading', { level: 1, name: 'Rotinas' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /^Necessidades básicas/ }));
    expect(screen.queryByRole('button', { name: /^Duplicar a rotina/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Nova rotina' }));
    let editor = await screen.findByRole('dialog', { name: 'Nova rotina' });
    const name = within(editor).getByRole('textbox', { name: /^Nome/ });
    await user.clear(name);
    await user.type(name, 'Leitura de teoria');
    await user.click(within(editor).getByRole('button', { name: 'Salvar rotina' }));
    await expectToast('Rotina criada: Leitura de teoria');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nova rotina' })).not.toBeInTheDocument());
    await user.click(screen.getByRole('tab', { name: /^Atuais/ }));
    const card = screen.getByRole('article', { name: 'Rotina Leitura de teoria' });
    expect(dd(card, 'Próxima ocorrência')).toMatch(/às \d{2}:\d{2}/);
    expect(dd(card, 'Último resultado')).toBe('Ainda não ocorreu');

    await user.click(within(card).getByRole('button', { name: 'Duplicar a rotina Leitura de teoria' }));
    editor = await screen.findByRole('dialog', { name: 'Duplicar: Leitura de teoria' });
    expect(within(editor).getByRole('textbox', { name: /^Nome/ })).toHaveValue('Leitura de teoria (cópia)');
    await user.click(within(editor).getByRole('button', { name: 'Salvar rotina' }));
    await expectToast('Rotina criada: Leitura de teoria (cópia)');
    await waitFor(() => expect(screen.getByRole('article', { name: 'Rotina Leitura de teoria (cópia)' })).toBeInTheDocument());
    const [original, copy] = routines().filter((r) => r.name.startsWith('Leitura de teoria'));
    expect(copy?.id).not.toBe(original?.id);
    expect(copy).toMatchObject({ name: 'Leitura de teoria (cópia)', timing: original?.timing, recurrence: original?.recurrence, durationMinutes: original?.durationMinutes });
    expect(screen.getByRole('article', { name: 'Rotina Leitura de teoria' })).toBeInTheDocument();
  });
});

describe('Etapa 4 — Projetos: painel (§79)', () => {
  it('etapa atual, próxima sessão, aviso de motor futuro e aba "Tempo investido"', async () => {
    const user = userEvent.setup();
    await startCampaign();
    renderApp('/campanha/projetos');
    await user.click(await screen.findByRole('tab', { name: 'Tempo investido' }));
    expect(screen.getByText('Nenhum projeto criado.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Novo projeto' }));
    const editor = await screen.findByRole('dialog', { name: 'Novo projeto' });
    await user.type(within(editor).getByRole('textbox', { name: /^Nome/ }), 'Tratado de runas');
    await user.selectOptions(within(editor).getByRole('combobox', { name: 'Categoria' }), 'magical-research');
    await user.click(within(editor).getByRole('button', { name: 'Criar projeto' }));
    await expectToast(/^Projeto criado: Tratado de runas/);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Novo projeto' })).not.toBeInTheDocument());

    // O gráfico da aba aberta já reflete o projeto novo.
    const bar = await screen.findByRole('progressbar', { name: /^Tratado de runas \(/ });
    expect(bar).toHaveAttribute('aria-valuetext', '0 h · meta de 20 h');
    await user.click(screen.getByRole('tab', { name: /^Em aberto/ }));
    const card = screen.getByRole('article', { name: 'Projeto Tratado de runas' });
    expect(dd(card, 'Etapa atual')).toBe('Etapa 1');
    expect(dd(card, 'Próxima sessão')).toBe('Nenhuma rotina ativa vinculada');
    expect(within(card).getByRole('note')).toHaveTextContent('Projeto planejado. Motor de resolução disponível em uma etapa futura.');
  });
});

describe('Etapa 4 — Interrupção (§81)', () => {
  it('mostra tempo avançado e restante, oferece o relatório parcial e leva às rotinas sem mexer no relógio', async () => {
    const user = userEvent.setup();
    await startCampaign(withRequiredDecision);
    const t0 = clockNow();
    renderApp('/campanha/tempo');
    await user.click(await screen.findByRole('button', { name: '1 hora' }));
    await user.click(screen.getByRole('button', { name: 'Avançar o tempo' }));
    await expectToast('Avanço interrompido');
    expect(clockNow()).toBe(t0 + 30);
    const last = screen.getByRole('region', { name: 'Último avanço do tempo' });
    expect(dd(last, 'Tempo avançado')).toBe('30 min');
    expect(dd(last, 'Tempo restante até o destino')).toBe('30 min');
    expect(within(last).getByRole('button', { name: 'Ver relatório parcial' })).toBeInTheDocument();
    const link = within(last).getByRole('link', { name: 'Alterar rotinas' });
    expect(link).toHaveAttribute('href', '/campanha/rotinas');
    await user.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: 'Rotinas' })).toBeInTheDocument();
    expect(clockNow()).toBe(t0 + 30);
  });
});
