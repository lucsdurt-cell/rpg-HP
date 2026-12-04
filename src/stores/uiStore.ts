import { create } from 'zustand';
import type { GameNotification, NotificationTone } from '@/types/domain';
import { localId } from '@/utils/cn';
import { useSettingsStore } from './settingsStore';

/**
 * Estado efêmero da interface. Não é persistido (exceto padrões de painéis,
 * que vêm das preferências). A página ativa é derivada da URL (React Router),
 * que é a fonte de verdade da navegação — não é duplicada aqui.
 */
export type ModalId = 'import-save' | null;

interface UiState {
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  mobileNavOpen: boolean;
  mobileContextOpen: boolean;
  activeModal: ModalId;
  /** Modo leitura (7.2 §33): painéis recolhidos e só o texto da história; lembra o estado anterior. */
  readingMode: boolean;
  readingRestore: { left: boolean; right: boolean } | null;
  setReadingMode: (on: boolean) => void;
  notifications: GameNotification[];
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  setLeftPanel: (open: boolean) => void;
  setRightPanel: (open: boolean) => void;
  setMobileNav: (open: boolean) => void;
  setMobileContext: (open: boolean) => void;
  openModal: (id: Exclude<ModalId, null>) => void;
  closeModal: () => void;
  notify: (input: { title: string; message?: string; tone?: NotificationTone; autoDismissMs?: number }) => string;
  dismissNotification: (id: string) => void;
  resetPanelsFromPreferences: () => void;
}

const prefs = () => useSettingsStore.getState().preferences;

export const useUiStore = create<UiState>((set) => ({
  leftPanelOpen: prefs().leftPanelDefaultOpen,
  rightPanelOpen: prefs().rightPanelDefaultOpen,
  mobileNavOpen: false,
  mobileContextOpen: false,
  activeModal: null,
  readingMode: false,
  readingRestore: null,
  setReadingMode: (on) =>
    set((s) =>
      on
        ? s.readingMode
          ? {}
          : { readingMode: true, readingRestore: { left: s.leftPanelOpen, right: s.rightPanelOpen }, leftPanelOpen: false, rightPanelOpen: false }
        : { readingMode: false, leftPanelOpen: s.readingRestore?.left ?? s.leftPanelOpen, rightPanelOpen: s.readingRestore?.right ?? s.rightPanelOpen, readingRestore: null },
    ),
  notifications: [],
  toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
  setLeftPanel: (open) => set({ leftPanelOpen: open }),
  setRightPanel: (open) => set({ rightPanelOpen: open }),
  setMobileNav: (open) => set({ mobileNavOpen: open }),
  setMobileContext: (open) => set({ mobileContextOpen: open }),
  openModal: (id) => set({ activeModal: id }),
  closeModal: () => set({ activeModal: null }),
  notify: ({ title, message, tone = 'info', autoDismissMs = 6000 }) => {
    const id = localId('notice');
    const notification: GameNotification = {
      id,
      title,
      message,
      tone,
      autoDismissMs,
      createdAt: new Date().toISOString(),
    };
    // Limita a fila para não acumular memória em sessões longas.
    set((s) => ({ notifications: [...s.notifications, notification].slice(-5) }));
    return id;
  },
  dismissNotification: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
  resetPanelsFromPreferences: () =>
    set({ leftPanelOpen: prefs().leftPanelDefaultOpen, rightPanelOpen: prefs().rightPanelDefaultOpen }),
}));
