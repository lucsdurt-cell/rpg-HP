import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface PanelProps {
  title: string;
  icon?: ReactNode;
  /** Quantidade exibida ao lado do título (ex.: itens na lista). */
  count?: number;
  collapsible?: boolean;
  defaultOpen?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Seção com cabeçalho, opcionalmente recolhível (botão com aria-expanded). */
export function Panel({ title, icon, count, collapsible = false, defaultOpen = true, actions, children, className }: PanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  const isOpen = !collapsible || open;

  const heading = (
    <span className="flex min-w-0 items-center gap-2">
      {icon && <span aria-hidden className="text-accent [&>svg]:size-4">{icon}</span>}
      <span className="truncate font-display text-[0.78rem] tracking-[0.06em] text-ink uppercase">{title}</span>
      {count !== undefined && <span className="text-xs text-ink-muted tabular-nums">({count})</span>}
    </span>
  );

  return (
    <section className={cn('rounded-ww border border-line bg-surface/70', className)} aria-label={title}>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        {collapsible ? (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded text-left hover:text-accent-strong"
            aria-expanded={open}
            aria-controls={contentId}
            onClick={() => setOpen((v) => !v)}
          >
            {heading}
            <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-ink-muted transition-transform', open && 'rotate-180')} />
          </button>
        ) : (
          heading
        )}
        {actions}
      </div>
      <div id={contentId} hidden={!isOpen} className="border-t border-line/70 px-3 py-2.5">
        {children}
      </div>
    </section>
  );
}
