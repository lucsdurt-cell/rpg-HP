import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { buttonClasses } from '@/components/ui/buttonStyles';

/** Estado vazio dos módulos de tempo: a demonstração não tem relógio real e nunca grava nada. */
export function TimeEmptyState({ isDemo, title, icon }: { isDemo: boolean; title: string; icon: ReactNode }) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      description={
        isDemo
          ? 'A demonstração não possui relógio, agenda nem rotinas reais e nunca grava dados. Crie uma campanha para usar a passagem do tempo.'
          : 'Nenhuma campanha ativa. Crie ou carregue uma campanha para usar este módulo.'
      }
      action={<Link to="/nova-campanha" className={buttonClasses('primary')}>Nova campanha</Link>}
    />
  );
}
