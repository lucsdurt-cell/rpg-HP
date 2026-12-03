import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CharacterPortrait } from '@/components/ui/CharacterPortrait';
import { DataTable } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { IconButton } from '@/components/ui/IconButton';
import { ResourceBar } from '@/components/ui/ResourceBar';
import { SearchInput } from '@/components/ui/SearchInput';
import { StatCard } from '@/components/ui/StatCard';
import { Switch } from '@/components/ui/Switch';
import { Tabs } from '@/components/ui/Tabs';
import { Tooltip } from '@/components/ui/Tooltip';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Notification } from '@/components/feedback/Notification';

describe('Componentes reutilizáveis', () => {
  it('Button: carregando e desabilitado', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Salvar</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<Button onClick={onClick} loading>Salvar</Button>);
    const busy = screen.getByRole('button', { name: 'Carregando…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
  });

  it('IconButton exige rótulo acessível', () => {
    render(<IconButton label="Fechar" icon={<span>x</span>} />);
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument();
  });

  it('Tabs: navegação por setas, Home e End', async () => {
    const user = userEvent.setup();
    function T() {
      const [v, setV] = useState('a');
      return (
        <Tabs label="Seções" value={v} onChange={setV} items={[
          { id: 'a', label: 'Alfa', content: 'Conteúdo A' },
          { id: 'b', label: 'Beta', content: 'Conteúdo B' },
          { id: 'c', label: 'Gama', content: 'Conteúdo C' },
        ]} />
      );
    }
    render(<T />);
    await user.click(screen.getByRole('tab', { name: 'Alfa' }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Conteúdo B');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Gama' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Alfa' })).toHaveAttribute('aria-selected', 'true');
  });

  it('Tooltip aparece no foco e some com Escape', async () => {
    const user = userEvent.setup();
    render(<Tooltip content="Dica útil"><button type="button">Alvo</button></Tooltip>);
    await user.tab();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Dica útil');
    expect(screen.getByRole('button', { name: 'Alvo' })).toHaveAccessibleDescription('Dica útil');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('CharacterPortrait usa fallback sem imagem e quando a imagem falha', () => {
    const { rerender } = render(<CharacterPortrait name="Ana Bell" />);
    expect(screen.getByRole('img', { name: 'Retrato de Ana Bell' })).toHaveTextContent('AB');
    rerender(<CharacterPortrait name="Ana Bell" src="/inexistente.png" />);
    const img = screen.getByRole('img', { name: 'Retrato de Ana Bell' });
    expect(img.tagName).toBe('IMG');
    fireEvent.error(img);
    expect(screen.getByRole('img', { name: 'Retrato de Ana Bell' }).tagName).toBe('SPAN');
  });

  it('ResourceBar: traço sem dados e texto de estado com dados', () => {
    const { rerender } = render(<ResourceBar id="health" label="Saúde" resource={null} />);
    expect(screen.getByLabelText('Saúde: sem dados')).toHaveTextContent('—');
    rerender(<ResourceBar id="fatigue" label="Fadiga" resource={{ id: 'fatigue', label: 'Fadiga', current: 90, max: 100, invert: true }} />);
    expect(screen.getByRole('progressbar', { name: 'Fadiga' })).toHaveAttribute('aria-valuetext', '90/100 — crítica');
  });

  it('StatCard mostra traço para valores ausentes', () => {
    render(<StatCard label="Idade" value={null} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('DataTable vazia mostra EmptyState; com dados, tabela semântica', () => {
    const cols = [{ key: 'n', header: 'Nome', render: (r: { n: string }) => r.n }];
    const { rerender } = render(<DataTable caption="Lista" columns={cols} rows={[]} rowKey={(r) => r.n} emptyTitle="Vazio" />);
    expect(screen.getByText('Vazio')).toBeInTheDocument();
    rerender(<DataTable caption="Lista" columns={cols} rows={[{ n: 'x' }]} rowKey={(r) => r.n} />);
    expect(screen.getByRole('table', { name: 'Lista' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Nome' })).toBeInTheDocument();
  });

  it('Switch alterna aria-checked e exibe estado textual', async () => {
    function S() {
      const [on, setOn] = useState(false);
      return <Switch label="Som" checked={on} onChange={setOn} />;
    }
    render(<S />);
    const sw = screen.getByRole('switch', { name: 'Som' });
    expect(screen.getByText('Desativado')).toBeInTheDocument();
    await userEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Ativado')).toBeInTheDocument();
  });

  it('SearchInput limpa a busca', async () => {
    function S() {
      const [v, setV] = useState('feitiço');
      return <SearchInput label="Buscar" value={v} onValueChange={setV} />;
    }
    render(<S />);
    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('');
  });

  it('Drawer fecha com Escape', async () => {
    const onClose = vi.fn();
    render(<Drawer open onClose={onClose} title="Painel">conteúdo</Drawer>);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('Estados de feedback têm papéis acessíveis', () => {
    render(
      <>
        <EmptyState title="Nada aqui" />
        <LoadingState label="Carregando grimório" />
        <ErrorState message="Falhou" />
        <Notification title="Perigo próximo" tone="danger" />
        <Badge tone="demo">Demo</Badge>
      </>,
    );
    expect(screen.getByText('Nada aqui')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando grimório');
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou');
    expect(screen.getByText('Perigo:')).toBeInTheDocument();
  });
});
