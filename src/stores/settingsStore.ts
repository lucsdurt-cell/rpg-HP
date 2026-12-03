import { create } from 'zustand';
import { loadPreferences, savePreferences } from '@/services/storage/preferencesStorage';
import { DEFAULT_PREFERENCES, type Preferences } from '@/services/validation/preferencesSchema';

interface SettingsState {
  preferences: Preferences;
  /** false quando o navegador recusou gravar (modo privado, cota…). */
  lastSaveOk: boolean;
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  resetPreferences: () => void;
  /** Recarrega do armazenamento (usado em testes e ao trocar de aba). */
  hydrate: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  preferences: loadPreferences(),
  lastSaveOk: true,
  setPreference: (key, value) => {
    const next = { ...get().preferences, [key]: value };
    const ok = savePreferences(next);
    set({ preferences: next, lastSaveOk: ok });
  },
  resetPreferences: () => {
    const next = { ...DEFAULT_PREFERENCES };
    const ok = savePreferences(next);
    set({ preferences: next, lastSaveOk: ok });
  },
  hydrate: () => set({ preferences: loadPreferences() }),
}));

/** Seletor específico: evita re-renderizações por outras preferências. */
export const usePreference = <K extends keyof Preferences>(key: K): Preferences[K] =>
  useSettingsStore((s) => s.preferences[key]);
