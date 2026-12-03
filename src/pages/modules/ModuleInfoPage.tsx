import { Construction } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { findModule, MODULE_STATUS_LABEL } from '@/data/navigation/modules';
import { stageTitle } from '@/data/roadmap';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { EmptyState } from '@/components/feedback/EmptyState';

/** Página informativa de módulo futuro. Não simula nenhuma funcionalidade. */
export function ModuleInfoPage() {
  const { moduleId } = useParams();
  const { basePath } = useGameOutlet();
  const module = findModule(moduleId);

  if (!module) {
    return (
      <EmptyState
        title="Módulo não encontrado"
        description="Este endereço não corresponde a nenhum módulo do jogo."
        action={<Link to={basePath} className={buttonClasses('secondary')}>Voltar à história</Link>}
      />
    );
  }
  const Icon = module.icon;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="ww-frame rounded-ww p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full border border-accent/50 text-accent">
            <Icon className="size-6" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl text-ink">{module.label}</h1>
              <Badge tone={module.status === 'planned' ? 'neutral' : 'accent'}>{MODULE_STATUS_LABEL[module.status]}</Badge>
            </div>
            <p className="mt-2 text-ink-muted">{module.description}</p>
          </div>
        </div>
        <div className="mt-6 flex items-start gap-3 rounded-ww border border-dashed border-line px-4 py-3 text-sm">
          <Construction aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <p>
            <strong className="text-ink">Módulo ainda não implementado.</strong>{' '}
            <span className="text-ink-muted">
              Previsto para a etapa {module.stage} — {stageTitle(module.stage)}. Nenhuma ação está disponível nesta página.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
