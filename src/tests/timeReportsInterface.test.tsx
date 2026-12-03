/**
 * Etapa 4 — interface dos relatórios: detalhe (resumido/detalhado), agrupamento por período e
 * relatório de desenvolvimento por intervalo. Componentes reais com dados reais do motor.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { HistorySection } from '@/pages/time/sections/HistorySection';
import { ReportSection } from '@/pages/time/sections/ReportSection';
import { advance, makeSim } from './timeHelpers';

const sim = advance(makeSim({ template: 'balanced-student', school: false }), { kind: 'duration', amount: 20, unit: 'day' }, { policy: 'balanced', report: 'summary' });

describe('Interface — relatório de um avanço', () => {
  it('abre com o detalhe e o agrupamento escolhidos no avanço; trocar muda só a apresentação', async () => {
    const user = userEvent.setup();
    render(<ReportSection sim={sim} selectedId={null} onSelect={() => undefined} />);
    const detail = screen.getByLabelText('Detalhe') as HTMLSelectElement;
    const group = screen.getByLabelText('Agrupar por') as HTMLSelectElement;
    expect(detail.value).toBe('summary');
    expect(group.value).toBe('week');
    expect(screen.getByRole('table', { name: /agrupado por semana/i })).toBeInTheDocument();

    await user.selectOptions(group, 'day');
    const byDay = screen.getByRole('table', { name: /agrupado por dia/i });
    expect(within(byDay).queryByRole('columnheader', { name: 'Rotinas realizadas' })).toBeNull();
    // Dias fechados: 20/ago (parcial, desde as 8h) a 8/set = 20 linhas; 9/set está em andamento (sem resumo).
    expect(within(byDay).getAllByRole('row').length - 1).toBe(20);
    expect(screen.getByText(/ainda não tem resumo/)).toBeInTheDocument();

    await user.selectOptions(detail, 'detailed');
    expect(within(screen.getByRole('table', { name: /agrupado por dia/i })).getByRole('columnheader', { name: 'Rotinas realizadas' })).toBeInTheDocument();
    expect(screen.queryByText(/Modo resumido/)).toBeNull();
  });
});

describe('Interface — relatório por período', () => {
  it('escolhe o tipo de período e mostra o intervalo calculado, sem inventar dados', async () => {
    const user = userEvent.setup();
    render(<HistorySection sim={sim} />);
    await user.click(screen.getByRole('tab', { name: 'Relatório por período' }));
    expect(screen.getByRole('heading', { name: 'setembro de 1991' })).toBeInTheDocument();
    expect(screen.getByText(/O período ainda está em andamento/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Período'), 'school-year');
    expect(screen.getByRole('heading', { name: 'Ano letivo 1991–1992' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Período'), 'decade');
    expect(screen.getByRole('heading', { name: 'Década de 1990' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Cumprimento das rotinas no período' })).toBeInTheDocument();
  });
});
