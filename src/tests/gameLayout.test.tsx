import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, setViewport } from './utils';

describe('Interface principal (desktop 1440 px)', () => {
  it('renderiza as quatro regiões no modo demonstração', async () => {
    renderApp('/demo');
    expect(await screen.findByRole('heading', { level: 1, name: 'As Margens do Livro Errado' })).toBeInTheDocument();
    expect(screen.getByRole('banner', { name: 'Barra superior' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Painel lateral de navegação' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Painel contextual' })).toBeInTheDocument();
  });

  it('identifica visivelmente o modo demonstração', async () => {
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    expect(screen.getByText('Demo')).toBeInTheDocument();
    expect(screen.getByText(/Modo demonstração\./)).toBeInTheDocument();
  });

  it('recolhe e expande o painel esquerdo (modo trilho)', async () => {
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    const nav = screen.getByRole('navigation', { name: 'Navegação do jogo' });
    expect(within(nav).getByText('Atributos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Recolher painel lateral' }));
    // Em trilho, os rótulos visíveis somem, mas os links continuam acessíveis.
    expect(within(nav).queryByText('Atributos')).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /Grimório \(planejado para a etapa 11\)/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expandir painel lateral' }));
    expect(within(nav).getByText('Atributos')).toBeInTheDocument();
  });

  it('fecha e reabre o painel contextual', async () => {
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    await user.click(screen.getByRole('button', { name: 'Fechar painel contextual' }));
    expect(screen.queryByRole('complementary', { name: 'Painel contextual' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Abrir painel contextual' }));
    expect(screen.getByRole('complementary', { name: 'Painel contextual' })).toBeInTheDocument();
  });

  it('recolhe seções do painel contextual e categorias do menu', async () => {
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    const npcToggle = screen.getByRole('button', { name: /NPCs presentes/ });
    expect(npcToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Irma Pince')).toBeVisible();
    await user.click(npcToggle);
    expect(npcToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Irma Pince')).not.toBeVisible();

    const category = screen.getByRole('button', { name: 'Personagem' });
    await user.click(category);
    expect(category).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre página informativa de módulo futuro sem simular funcionalidade', async () => {
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    await user.click(screen.getByRole('link', { name: /Quadribol/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Quadribol' })).toBeInTheDocument();
    expect(screen.getByText('Módulo ainda não implementado.')).toBeInTheDocument();
    expect(screen.getByText(/Previsto para a etapa 14/)).toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('marca o item ativo da navegação', async () => {
    renderApp('/demo/modulo/hogwarts');
    const link = await screen.findByRole('link', { name: /^Hogwarts/ });
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('acessa salvamentos com estado vazio real a partir do painel', async () => {
    renderApp('/demo/salvamentos');
    expect(await screen.findByText('Nenhuma campanha salva')).toBeInTheDocument();
    expect(screen.getByText(/nunca cria salvamentos/)).toBeInTheDocument();
  });

  it('módulo inexistente mostra estado vazio', async () => {
    renderApp('/demo/modulo/xyz');
    expect(await screen.findByText('Módulo não encontrado')).toBeInTheDocument();
  });
});

describe('Campanha real sem dados (etapa 1)', () => {
  it('mostra traços em vez de valores inventados e estado vazio na história', async () => {
    renderApp('/campanha');
    expect(await screen.findByText('Nenhuma campanha ativa')).toBeInTheDocument();
    const banner = screen.getByRole('banner', { name: 'Barra superior' });
    expect(within(banner).getByText('Nenhum personagem')).toBeInTheDocument();
    expect(within(banner).queryByText('Demo')).not.toBeInTheDocument();
    expect(within(banner).getAllByLabelText(/sem dados/).length).toBeGreaterThanOrEqual(3);
    expect(within(banner).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(banner).getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ninguém por perto.').length).toBeGreaterThan(0);
  });
});

describe('Responsividade', () => {
  it('celular (360 px): menu em drawer e contexto por botão', async () => {
    setViewport(360);
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    expect(screen.queryByRole('complementary', { name: 'Painel lateral de navegação' })).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Painel contextual' })).not.toBeInTheDocument();

    const menuButton = screen.getByRole('button', { name: 'Abrir menu de navegação' });
    await user.click(menuButton);
    const drawer = screen.getByRole('dialog', { name: 'Navegação' });
    expect(within(drawer).getByRole('navigation')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Navegação' })).not.toBeInTheDocument();
    expect(menuButton).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Abrir painel contextual' }));
    expect(screen.getByRole('dialog', { name: 'Contexto' })).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog', { name: 'Contexto' })).getByRole('button', { name: 'Fechar painel' }));
    expect(screen.queryByRole('dialog', { name: 'Contexto' })).not.toBeInTheDocument();
  });

  it('drawer de navegação fecha ao navegar', async () => {
    setViewport(360);
    const user = userEvent.setup();
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    await user.click(screen.getByRole('button', { name: 'Abrir menu de navegação' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: /Grimório/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Grimório' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([768, 1024])('tablet/notebook (%i px): navegação lateral e contexto em drawer', async (width) => {
    setViewport(width);
    renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    expect(screen.getByRole('complementary', { name: 'Painel lateral de navegação' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Painel contextual' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir menu de navegação' })).toBeInTheDocument(); // oculto via CSS em md+
  });
});

describe('Separação entre demonstração e campanha', () => {
  it('a demonstração não cria campanha nem grava dados', async () => {
    const { useSessionStore } = await import('@/stores/sessionStore');
    const { getCampaignRepository } = await import('@/services/storage/campaignRepository');
    const user = userEvent.setup();
    const { router } = renderApp('/demo');
    await screen.findByRole('heading', { name: 'As Margens do Livro Errado' });
    expect(useSessionStore.getState().isDemo).toBe(true);

    await user.click(screen.getByRole('button', { name: /Opção A/ }));
    expect(useSessionStore.getState().activeCampaignId).toBeNull();
    expect(Object.keys(localStorage).filter((k) => k !== 'wwrpg:preferences')).toEqual([]);
    expect(await getCampaignRepository().listCampaigns()).toEqual([]);

    await act(() => router.navigate('/'));
    await waitFor(() => expect(useSessionStore.getState().isDemo).toBe(false));
    expect(screen.getByRole('button', { name: /Continuar campanha/ })).toBeDisabled();
  });
});
