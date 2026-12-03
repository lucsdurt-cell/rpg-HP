/**
 * Modelos de visualização: dados já preparados para a interface.
 * A interface nunca calcula regras; recebe valores formatados por seletores,
 * pelo motor (futuro) ou pelos dados demonstrativos.
 */
import type { Chapter, GameDate, HouseId } from './domain';

export interface ResourceView {
  id: 'health' | 'magic' | 'fatigue';
  label: string;
  current: number;
  max: number;
  /** Fadiga: valores altos são ruins. */
  invert?: boolean;
}

export interface MoneyView {
  galleons: number;
  sickles: number;
  knuts: number;
}

/** Estado real de salvamento exibido na barra superior (etapa 5). */
export type SaveIndicatorState =
  | 'demo'
  | 'none'
  | 'unsaved'
  | 'saving'
  | 'saved'
  | 'pending'
  | 'error'
  | 'unavailable'
  | 'conflict'
  | 'readonly'
  | 'recovery';

export interface TopBarView {
  name: string;
  age: number | null;
  house: HouseId | null;
  rank: string | null;
  portraitUrl: string | null;
  date: GameDate | null;
  timeLabel: string | null;
  location: string | null;
  resources: ResourceView[];
  money: MoneyView | null;
  saveState: SaveIndicatorState;
  /** Detalhe do estado de salvamento (erro, conflito…), quando houver. */
  saveMessage?: string | null;
}

export interface ContextNpc {
  id: string;
  name: string;
  role: string;
  disposition?: string;
  portraitUrl?: string | null;
  canon?: boolean;
}

export interface ContextListItem {
  id: string;
  title: string;
  detail?: string;
  /** Rótulo textual de estado (nunca apenas cor). */
  status?: string;
  progress?: { value: number; max: number; label: string };
}

export interface ContextPanelView {
  npcs: ContextNpc[];
  objectives: ContextListItem[];
  projects: ContextListItem[];
  upcoming: ContextListItem[];
  relationships: ContextListItem[];
  tasks: ContextListItem[];
  routine: ContextListItem[];
  notifications: ContextListItem[];
  world: ContextListItem[];
}

export type GameMode = 'demo' | 'campaign';

export interface GameViewModel {
  mode: GameMode;
  isDemo: boolean;
  topBar: TopBarView | null;
  chapter: Chapter | null;
  context: ContextPanelView;
}

export const EMPTY_CONTEXT: ContextPanelView = Object.freeze({
  npcs: [],
  objectives: [],
  projects: [],
  upcoming: [],
  relationships: [],
  tasks: [],
  routine: [],
  notifications: [],
  world: [],
}) as ContextPanelView;
