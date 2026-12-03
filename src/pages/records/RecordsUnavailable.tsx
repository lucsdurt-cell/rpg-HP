import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { buttonClasses } from '@/components/ui/buttonStyles';

/** Estado vazio honesto das páginas de memória (demonstração, sem campanha ou sem IndexedDB). */
export function RecordsUnavailable({ reason, title, icon }: { reason: 'demo' | 'none' | 'storage' | null; title: string; icon: ReactNode }) {
  const text =
    reason === 'demo'
      ? 'A demonstração não possui memória real. Crie ou abra uma campanha para ver registros.'
      : reason === 'storage'
        ? 'O armazenamento local (IndexedDB) não está disponível neste navegador; a memória persistente não pode ser lida.'
        : 'Nenhuma campanha ativa.';
  return <EmptyState icon={icon} title={title} description={text} action={reason !== 'storage' ? <Link to="/carregar" className={buttonClasses('primary')}>Carregar campanha</Link> : undefined} />;
}
