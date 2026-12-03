import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from './utils';

describe('Menu principal', () => {
  it('renderiza título, subtítulo, versão e etapa', () => {
    renderApp('/');
    expect(screen.getByRole('heading', { level: 1, name: 'Wizarding World RPG' })).toBeInTheDocument();
    expect(screen.getByText('Simulador de vida bruxa')).toBeInTheDocument();
    expect(screen.getByText(/Versão 0\.7\.1-alpha\.4/)).toBeInTheDocument();
    expect(screen.getByText(/Etapa 06\/20/)).toBeInTheDocument();
  });

  it('lista todas as opções do menu e o botão de demonstração', () => {
    renderApp('/');
    const nav = screen.getByRole('navigation', { name: 'Menu principal' });
    for (const label of ['Nova campanha', 'Continuar campanha', 'Carregar campanha', 'Importar salvamento', 'Enciclopédia', 'Configurações', 'Créditos']) {
      expect(within(nav).getByRole('button', { name: new RegExp(label) })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: /Explorar interface/ })).toBeInTheDocument();
  });

  it('mantém "Continuar campanha" desabilitado sem campanha', () => {
    renderApp('/');
    const btn = screen.getByRole('button', { name: /Continuar campanha/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAccessibleDescription('Nenhuma campanha existente');
  });

  it('Importar salvamento abre a tela real de importação (etapa 5)', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: /Importar salvamento/ }));
    expect(await screen.findByRole('heading', { name: 'Importar arquivo de campanha' })).toBeInTheDocument();
    expect(screen.queryByText(/será implementada na/i)).not.toBeInTheDocument();
  });

  it('navega para Nova campanha (início da criação de personagem)', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: /Nova campanha/ }));
    expect(await screen.findByRole('heading', { name: 'Criação de personagem' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Configuração recomendada/ })).toBeInTheDocument();
  });

  it('Carregar campanha mostra estado vazio real', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: /Carregar campanha/ }));
    expect(await screen.findByText('Nenhuma campanha salva')).toBeInTheDocument();
  });

  it('abre Enciclopédia, Configurações e Créditos', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');
    await user.click(screen.getByRole('button', { name: /Enciclopédia/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Enciclopédia' })).toBeInTheDocument();
    await act(() => router.navigate('/'));
    await user.click(await screen.findByRole('button', { name: /Configurações/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Configurações' })).toBeInTheDocument();
    await act(() => router.navigate('/'));
    await user.click(await screen.findByRole('button', { name: /Créditos/ }));
    expect(await screen.findByText(/não é afiliado/)).toBeInTheDocument();
  });

  it('exibe página 404 para rota inexistente', async () => {
    renderApp('/lugar-nenhum');
    expect(await screen.findByRole('heading', { name: 'Caminho desconhecido' })).toBeInTheDocument();
  });

  it('o botão "Explorar interface" abre a demonstração', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: /Explorar interface/ }));
    expect(await screen.findByRole('heading', { name: 'As Margens do Livro Errado' })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toMatch(/Demonstração/));
  });
});
