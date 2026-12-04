import { useEffect } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import { NARRATIVE_SIZE_REM, READING_LINE_VALUE, READING_WIDTH_REM } from '@/services/validation/preferencesSchema';
import { useMediaQuery } from './useMediaQuery';

/**
 * Aplica as preferências visuais ao elemento <html> (atributos data-* e
 * variáveis CSS). É puramente visual: nenhuma regra de jogo depende disso.
 */
export function useApplyPreferences(): void {
  const prefs = useSettingsStore((s) => s.preferences);
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    const root = document.documentElement;
    root.lang = prefs.language;
    root.dataset.wwTheme = prefs.theme;
    root.dataset.contrast = prefs.contrast;
    root.dataset.density = prefs.density;
    root.dataset.economy = prefs.economyMode ? 'on' : 'off';
    const reduced =
      prefs.economyMode ||
      !prefs.animations || prefs.motion === 'reduced' || (prefs.motion === 'system' && systemReduced);
    root.dataset.motion = reduced ? 'reduced' : 'full';
    root.style.setProperty('--ww-ui-scale', String(Number(prefs.uiScale) / 100));
    root.style.setProperty('--ww-narrative-size', NARRATIVE_SIZE_REM[prefs.narrativeSize]);
    root.style.setProperty('--ww-reading-max', READING_WIDTH_REM[prefs.readingWidth]);
    root.style.setProperty('--ww-reading-line', READING_LINE_VALUE[prefs.readingLineHeight]);
  }, [prefs, systemReduced]);
}
