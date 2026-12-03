import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { loadPreferences, PREFERENCES_STORAGE_KEY, savePreferences } from '@/services/storage/preferencesStorage';
import { DEFAULT_PREFERENCES, PREFERENCES_VERSION } from '@/services/validation/preferencesSchema';
import { useSettingsStore } from '@/stores/settingsStore';
import { renderApp } from './utils';

const stored = () => JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? 'null');

describe('Configurações', () => {
  it('altera o tema, aplica ao documento e persiste', async () => {
    const user = userEvent.setup();
    renderApp('/configuracoes');
    const select = await screen.findByLabelText('Tema visual');
    await user.selectOptions(select, 'slytherin');
    expect(document.documentElement.dataset.wwTheme).toBe('slytherin');
    expect(stored()).toMatchObject({ version: PREFERENCES_VERSION, data: { theme: 'slytherin' } });
  });

  it('aplica tamanho narrativo, escala, contraste, densidade e movimento', async () => {
    const user = userEvent.setup();
    renderApp('/configuracoes');
    await user.selectOptions(await screen.findByLabelText('Tamanho do texto narrativo'), 'xlarge');
    await user.selectOptions(screen.getByLabelText('Tamanho geral da interface'), '125');
    await user.selectOptions(screen.getByLabelText('Contraste'), 'high');
    await user.selectOptions(screen.getByLabelText('Densidade visual'), 'compact');
    const root = document.documentElement;
    expect(root.style.getPropertyValue('--ww-narrative-size')).toBe('1.4rem');
    expect(root.style.getPropertyValue('--ww-ui-scale')).toBe('1.25');
    expect(root.dataset.contrast).toBe('high');
    expect(root.dataset.density).toBe('compact');

    expect(root.dataset.motion).toBe('full');
    await user.click(screen.getByRole('switch', { name: 'Animações' }));
    expect(screen.getByRole('switch', { name: 'Animações' })).toHaveAttribute('aria-checked', 'false');
    expect(root.dataset.motion).toBe('reduced');
    await user.click(screen.getByRole('switch', { name: 'Animações' }));
    await user.selectOptions(screen.getByLabelText('Movimento reduzido'), 'reduced');
    expect(root.dataset.motion).toBe('reduced');
  });

  it('preferências sobrevivem a uma "recarga" (nova leitura do armazenamento)', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/configuracoes');
    await user.selectOptions(await screen.findByLabelText('Tema visual'), 'ravenclaw');
    await user.click(screen.getByRole('checkbox', { name: /Painel contextual aberto ao iniciar/ }));
    unmount();
    useSettingsStore.setState({ preferences: { ...DEFAULT_PREFERENCES } });
    useSettingsStore.getState().hydrate();
    expect(useSettingsStore.getState().preferences.theme).toBe('ravenclaw');
    expect(useSettingsStore.getState().preferences.rightPanelDefaultOpen).toBe(false);
  });

  it('opções futuras aparecem apenas como indisponíveis', async () => {
    renderApp('/configuracoes');
    expect(await screen.findByText('Em breve')).toBeInTheDocument();
    for (const label of ['Dificuldade', 'Regras da campanha', 'Inteligência artificial', 'Áudio', 'Salvamento', 'Notificações de acontecimentos']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.queryByRole('switch', { name: /Áudio/ })).not.toBeInTheDocument();
  });

  it('restaura padrões após confirmação', async () => {
    const user = userEvent.setup();
    renderApp('/configuracoes');
    await user.selectOptions(await screen.findByLabelText('Tema visual'), 'hufflepuff');
    await user.click(screen.getByRole('button', { name: 'Restaurar padrões' }));
    const dialog = screen.getByRole('alertdialog');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Restaurar' }));
    expect(dialog).not.toBeInTheDocument();
    expect(document.documentElement.dataset.wwTheme).toBe('arcane');
    expect(await screen.findByText('Configurações restauradas')).toBeInTheDocument();
  });

  it('configurações dentro do painel de jogo funcionam', async () => {
    const user = userEvent.setup();
    renderApp('/demo/configuracoes');
    await user.selectOptions(await screen.findByLabelText('Tema visual'), 'gryffindor');
    expect(document.documentElement.dataset.wwTheme).toBe('gryffindor');
  });
});

describe('Armazenamento versionado de preferências', () => {
  it('retorna padrões sem dados', () => {
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('ignora JSON corrompido', () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, '{quebrado');
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('ignora valores inválidos e versões futuras', () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ version: 1, savedAt: '', data: { theme: 'neon' } }));
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ version: 99, savedAt: '', data: { theme: 'slytherin' } }));
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('completa campos ausentes com padrões', () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ version: 1, savedAt: '', data: { theme: 'slytherin' } }));
    expect(loadPreferences()).toEqual({ ...DEFAULT_PREFERENCES, theme: 'slytherin' });
  });

  it('recusa gravar preferências inválidas', () => {
    expect(savePreferences({ ...DEFAULT_PREFERENCES, theme: 'x' as never })).toBe(false);
    expect(localStorage.getItem(PREFERENCES_STORAGE_KEY)).toBeNull();
  });
});
