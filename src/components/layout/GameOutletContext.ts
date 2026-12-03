import { useOutletContext } from 'react-router-dom';
import type { GameViewModel } from '@/types/view';

export interface GameOutletContext {
  view: GameViewModel;
  /** Base das rotas da sessão: "/demo" ou "/campanha". */
  basePath: string;
}

export const useGameOutlet = () => useOutletContext<GameOutletContext>();
