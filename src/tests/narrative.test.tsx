import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceList } from '@/components/narrative/ChoiceList';
import { CustomActionInput } from '@/components/narrative/CustomActionInput';
import { NarrativeChapter } from '@/components/narrative/NarrativeChapter';
import { DEMO_CHAPTER } from '@/data/demo/demoSession';
import type { Chapter, NarrativeChoice } from '@/types/domain';
import { renderApp } from './utils';

describe('NarrativeChapter', () => {
  it('renderiza cabeçalho, metadados e todos os tipos de bloco', () => {
    render(<NarrativeChapter chapter={DEMO_CHAPTER} />);
    expect(screen.getByRole('heading', { level: 1, name: DEMO_CHAPTER.title })).toBeInTheDocument();
    expect(screen.getByText('Capítulo 1')).toBeInTheDocument();
    expect(screen.getByText(DEMO_CHAPTER.saga as string)).toBeInTheDocument();
    expect(screen.getByText('14 de outubro de 1987')).toBeInTheDocument();
    expect(screen.getByText('Madame Pince')).toBeInTheDocument(); // diálogo
    expect(screen.getByText('Uma descoberta inesperada')).toBeInTheDocument(); // divisor
    expect(screen.getByRole('complementary', { name: /Acontecimento importante/ })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /Descoberta/ })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /Resultado — sucesso parcial/ })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Mudanças de atributos' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /Conquista/ })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /Relatório de período/ })).toBeInTheDocument();
  });

  it('suporta capítulos longos e sem metadados opcionais', () => {
    const long: Chapter = {
      id: 'long',
      schemaVersion: 1,
      number: 999,
      title: 'Capítulo longo',
      allowCustomAction: false,
      choices: [],
      blocks: Array.from({ length: 300 }, (_, i) => ({ id: `p${i}`, type: 'paragraph' as const, text: `Parágrafo ${i}` })),
    };
    render(<NarrativeChapter chapter={long} />);
    expect(screen.getByText('Parágrafo 299')).toBeInTheDocument();
    expect(screen.queryByLabelText('Contexto do capítulo')?.children.length).toBe(0);
  });
});

const choices: NarrativeChoice[] = [
  { id: 'a', title: 'Explorar a biblioteca', available: true, knownRisk: 'low', estimatedMinutes: 90 },
  { id: 'b', title: 'Seção Reservada', available: false, unavailableReason: 'Precisa de autorização.' },
  { id: 'c', title: 'Avançar o tempo', available: true, irreversible: true },
  { id: 'd', title: 'Com requisito', available: true, requirements: [{ id: 'r', label: 'Varinha', met: false }] },
];

describe('ChoiceList', () => {
  it('rotula escolhas A, B, C… e mostra informações conhecidas', () => {
    render(<ChoiceList choices={choices} onChoose={() => undefined} />);
    expect(screen.getByRole('button', { name: /Opção 1: Explorar a biblioteca/ })).toBeEnabled();
    expect(screen.getByText('Risco baixo')).toBeInTheDocument();
    expect(screen.getByText(/~1 h 30 min/)).toBeInTheDocument();
  });

  it('desabilita escolhas indisponíveis informando o motivo', () => {
    render(<ChoiceList choices={choices} onChoose={() => undefined} />);
    const unavailable = screen.getByRole('button', { name: /Seção Reservada/ });
    expect(unavailable).toBeDisabled();
    expect(unavailable).toHaveAccessibleDescription(/Precisa de autorização/);
    expect(screen.getByRole('button', { name: /Com requisito/ })).toHaveAccessibleDescription(/Requisitos não atendidos: Varinha/);
  });

  it('seleciona escolhas comuns imediatamente', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();
    render(<ChoiceList choices={choices} onChoose={onChoose} />);
    await user.click(screen.getByRole('button', { name: /Explorar a biblioteca/ }));
    expect(onChoose).toHaveBeenCalledWith(choices[0], '1');
  });

  it('pede confirmação para decisões irreversíveis', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();
    render(<ChoiceList choices={choices} onChoose={onChoose} />);
    await user.click(screen.getByRole('button', { name: /Avançar o tempo/ }));
    expect(screen.getByRole('alertdialog', { name: 'Confirmar decisão irreversível' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onChoose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Avançar o tempo/ }));
    await user.click(screen.getByRole('button', { name: 'Sim, continuar' }));
    expect(onChoose).toHaveBeenCalledWith(choices[2], '3');
  });

  it('bloqueia escolhas enquanto ocupado', () => {
    render(<ChoiceList choices={choices} onChoose={() => undefined} busy />);
    expect(screen.getByRole('button', { name: /Explorar a biblioteca/ })).toBeDisabled();
  });
});

describe('CustomActionInput', () => {
  it('conta caracteres e valida texto vazio', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<CustomActionInput onSubmit={onSubmit} maxLength={20} />);
    const box = screen.getByRole('textbox', { name: 'Ação personalizada' });
    await user.type(box, 'Olá');
    expect(screen.getByText(/3\/20 caracteres/)).toBeInTheDocument();
    await user.clear(box);
    await user.click(screen.getByRole('button', { name: 'Enviar ação' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Descreva a ação');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sinaliza limite excedido', async () => {
    const user = userEvent.setup();
    render(<CustomActionInput onSubmit={vi.fn()} maxLength={5} />);
    await user.type(screen.getByRole('textbox'), 'abcdefgh');
    expect(screen.getByText(/limite excedido/)).toBeInTheDocument();
  });

  it('envia com Ctrl+Enter, mostra carregamento e limpa o campo', async () => {
    const user = userEvent.setup();
    let resolve: () => void = () => undefined;
    const onSubmit = vi.fn(() => new Promise<void>((r) => (resolve = r)));
    render(<CustomActionInput onSubmit={onSubmit} />);
    const box = screen.getByRole('textbox');
    await user.type(box, 'Lançar Lumos');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(onSubmit).toHaveBeenCalledWith('Lançar Lumos');
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled();
    expect(box).toBeDisabled();
    await act(async () => resolve());
    expect(box).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Enviar ação' })).toBeEnabled();
  });

  it('protege contra envios duplicados', async () => {
    const onSubmit = vi.fn(() => new Promise<void>(() => undefined));
    render(<CustomActionInput onSubmit={onSubmit} />);
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'Ação repetida' } });
    const form = box.closest('form') as HTMLFormElement;
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
      fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true });
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('exibe estado de erro quando o envio falha', async () => {
    const user = userEvent.setup();
    render(<CustomActionInput onSubmit={vi.fn().mockRejectedValue(new Error('Falha do mestre.'))} />);
    await user.type(screen.getByRole('textbox'), 'Tentar algo');
    await user.click(screen.getByRole('button', { name: 'Enviar ação' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Falha do mestre.');
    expect(screen.getByRole('textbox')).toHaveValue('Tentar algo');
  });
});

describe('Ação no modo demonstração', () => {
  it('escolha mostra confirmação local sem consequências narrativas', async () => {
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    const paragraphsBefore = document.querySelectorAll('.ww-narrative p').length;
    await user.click(screen.getByRole('button', { name: /Opção 2/ }));
    expect(screen.getByText(/Componente funcionando: escolha 2/)).toBeInTheDocument();
    expect(screen.getByText(/Componente funcionando/)).toHaveTextContent('A resolução de ações será implementada na etapa 6.');
    expect(document.querySelectorAll('.ww-narrative p').length).toBe(paragraphsBefore);
  });

  it('ação personalizada é confirmada localmente', async () => {
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    await user.type(screen.getByRole('textbox', { name: 'Ação personalizada' }), 'Examinar as iniciais no rodapé');
    await user.click(screen.getByRole('button', { name: 'Enviar ação' }));
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeInTheDocument();
    expect(await screen.findByText(/Ação personalizada recebida \(30 caracteres\)/, {}, { timeout: 2000 })).toBeInTheDocument();
  });
});
