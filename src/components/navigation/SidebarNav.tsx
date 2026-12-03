import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { MODULE_CATEGORIES, MODULE_STATUS_LABEL, type GameModule } from '@/data/navigation/modules';
import { cn } from '@/utils/cn';
import { Tooltip } from '../ui/Tooltip';

export interface SidebarNavProps {
  basePath: string;
  /** Modo trilho: apenas ícones (painel recolhido no desktop). */
  rail?: boolean;
  onNavigate?: () => void;
}

function statusText(m: GameModule): string {
  if (m.status === 'planned') return `Etapa ${m.stage}`;
  if (m.status === 'partial') return MODULE_STATUS_LABEL.partial;
  return '';
}

function accessibleName(m: GameModule): string {
  if (m.status === 'available') return m.label;
  if (m.status === 'partial') return `${m.label} (parcial, completo na etapa ${m.stage})`;
  return `${m.label} (planejado para a etapa ${m.stage})`;
}

function ItemContent({ m, rail }: { m: GameModule; rail: boolean }) {
  const Icon = m.icon;
  return (
    <>
      <Icon aria-hidden className="size-[1.1rem] shrink-0" />
      {!rail && (
        <>
          <span className="min-w-0 flex-1 truncate">{m.label}</span>
          {statusText(m) && (
            <span aria-hidden className={cn('shrink-0 text-[0.65rem] uppercase tracking-wider', m.status === 'planned' ? 'text-ink-muted' : 'text-accent')}>
              {statusText(m)}
            </span>
          )}
        </>
      )}
    </>
  );
}

export function SidebarNav({ basePath, rail = false, onNavigate }: SidebarNavProps) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});

  const itemClass = (active: boolean, m: GameModule) =>
    cn(
      'relative flex items-center gap-3 rounded-ww px-2.5 py-2 text-sm transition-colors',
      rail && 'justify-center px-0',
      active
        ? 'bg-accent/12 text-accent-strong before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded before:bg-accent'
        : m.status === 'planned'
          ? 'text-ink-muted hover:bg-surface-raised hover:text-ink'
          : 'text-ink hover:bg-surface-raised',
    );

  const renderItem = (m: GameModule) => {
    const link = m.absolute ? (
      <Link to={m.path} aria-label={rail ? accessibleName(m) : undefined} title={rail ? undefined : m.description} className={itemClass(false, m)} onClick={onNavigate}>
        <ItemContent m={m} rail={rail} />
      </Link>
    ) : (
      <NavLink
        to={m.path ? `${basePath}/${m.path}` : basePath}
        end
        aria-label={rail ? accessibleName(m) : undefined}
        title={rail ? undefined : m.description}
        className={({ isActive }) => itemClass(isActive, m)}
        onClick={onNavigate}
      >
        <ItemContent m={m} rail={rail} />
        {!rail && m.status !== 'available' && (
          <span className="ww-sr-only">{m.status === 'planned' ? ` (planejado para a etapa ${m.stage})` : ` (parcial, completo na etapa ${m.stage})`}</span>
        )}
      </NavLink>
    );
    return (
      <li key={m.id}>
        {rail ? (
          <Tooltip side="right" content={<><strong className="block">{m.label}</strong>{m.description}{m.status !== 'available' && <em className="mt-0.5 block not-italic text-accent">{m.status === 'planned' ? `Planejado — etapa ${m.stage}` : `Parcial — completo na etapa ${m.stage}`}</em>}</>} className="flex w-full">
            {link}
          </Tooltip>
        ) : (
          link
        )}
      </li>
    );
  };

  return (
    <nav aria-label="Navegação do jogo" className={cn('flex flex-col gap-1 py-3', rail ? 'px-2' : 'px-3')}>
      {MODULE_CATEGORIES.map((cat) => {
        const isClosed = !rail && closed[cat.id] === true;
        const listId = `nav-cat-${cat.id}`;
        return (
          <div key={cat.id} className="mb-1">
            {rail ? (
              <div aria-hidden className="mx-2 my-2 h-px bg-line" />
            ) : (
              <button
                type="button"
                aria-expanded={!isClosed}
                aria-controls={listId}
                onClick={() => setClosed((c) => ({ ...c, [cat.id]: !isClosed }))}
                className="flex w-full items-center justify-between rounded px-2 py-1.5 font-display text-[0.7rem] uppercase tracking-[0.2em] text-accent hover:text-accent-strong"
              >
                {cat.label}
                <ChevronDown aria-hidden className={cn('size-3.5 transition-transform', !isClosed && 'rotate-180')} />
              </button>
            )}
            <ul id={listId} hidden={isClosed} className="flex flex-col gap-0.5">
              {cat.modules.map(renderItem)}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
