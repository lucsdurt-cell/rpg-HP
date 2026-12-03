import { CalendarDays, Clock, Coins, Home, MapPin, Menu, PanelLeftClose, PanelLeftOpen, PanelRight, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ResourceView, TopBarView } from '@/types/view';
import { cn } from '@/utils/cn';
import { EMPTY_VALUE, formatGameDate, formatGameDateShort, formatHouse, formatMoney } from '@/utils/format';
import { Badge } from '../ui/Badge';
import { CharacterPortrait } from '../ui/CharacterPortrait';
import { IconButton } from '../ui/IconButton';
import { ResourceBar } from '../ui/ResourceBar';
import { SaveIndicator } from './SaveIndicator';

const RESOURCE_SLOTS: Array<{ id: ResourceView['id']; label: string }> = [
  { id: 'health', label: 'Saúde' },
  { id: 'magic', label: 'Energia mágica' },
  { id: 'fatigue', label: 'Fadiga' },
];

export interface TopBarProps {
  /** null quando não existe campanha nem demonstração: exibe traços. */
  data: TopBarView | null;
  isDemo: boolean;
  basePath: string;
  leftPanelOpen: boolean;
  onToggleLeft: () => void;
  onOpenMobileNav: () => void;
  onToggleContext: () => void;
  contextOpen: boolean;
}

function MetaItem({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span aria-hidden className="text-accent [&>svg]:size-3.5">{icon}</span>
      <span className="ww-sr-only">{label}: </span>
      <span className="truncate">{value}</span>
    </span>
  );
}

export function TopBar({ data, isDemo, basePath, leftPanelOpen, onToggleLeft, onOpenMobileNav, onToggleContext, contextOpen }: TopBarProps) {
  const resource = (id: ResourceView['id']) => data?.resources.find((r) => r.id === id) ?? null;
  const identity = data
    ? [data.age !== null ? `${data.age} anos` : EMPTY_VALUE, formatHouse(data.house), data.rank ?? EMPTY_VALUE].join(' · ')
    : `${EMPTY_VALUE} · ${EMPTY_VALUE} · ${EMPTY_VALUE}`;

  return (
    <header aria-label="Barra superior" className="relative z-30 shrink-0 border-b border-line bg-bg-secondary/95 backdrop-blur supports-[backdrop-filter]:bg-bg-secondary/85">
      <div className="flex h-[var(--ww-topbar-h)] items-center gap-2 px-2 sm:gap-3 sm:px-3">
        <IconButton className="md:hidden" label="Abrir menu de navegação" icon={<Menu />} onClick={onOpenMobileNav} />
        <IconButton
          className="max-md:hidden"
          label={leftPanelOpen ? 'Recolher painel lateral' : 'Expandir painel lateral'}
          icon={leftPanelOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
          aria-expanded={leftPanelOpen}
          onClick={onToggleLeft}
        />

        <div className="flex min-w-0 items-center gap-2.5">
          <CharacterPortrait name={data?.name ?? null} src={data?.portraitUrl} house={data?.house} size="md" />
          <div className="min-w-0">
            <p className="flex items-center gap-2 truncate font-literary text-lg font-semibold leading-tight text-ink">
              <span className="truncate">{data?.name ?? 'Nenhum personagem'}</span>
              {isDemo && (
                <Badge tone="demo" title="Dados ilustrativos — nenhuma campanha real">
                  Demo
                </Badge>
              )}
            </p>
            <p className="truncate text-xs text-ink-muted" aria-label={data ? `Idade, casa e rank: ${identity}` : 'Sem dados de personagem'}>
              {identity}
            </p>
          </div>
        </div>

        <div className="mx-2 hidden min-w-0 flex-1 flex-col gap-0.5 text-xs text-ink-muted xl:flex">
          <div className="flex min-w-0 gap-4">
            <MetaItem icon={<CalendarDays />} label="Data" value={formatGameDate(data?.date)} />
            <MetaItem icon={<Clock />} label="Horário" value={data?.timeLabel ?? EMPTY_VALUE} />
          </div>
          <MetaItem icon={<MapPin />} label="Localização" value={data?.location ?? EMPTY_VALUE} />
        </div>

        <div className="ml-auto hidden w-[clamp(15rem,24vw,22rem)] grid-cols-3 gap-3 lg:grid" aria-label="Recursos">
          {RESOURCE_SLOTS.map((slot) => (
            <ResourceBar key={slot.id} id={slot.id} label={slot.label} resource={resource(slot.id)} />
          ))}
        </div>

        <div className="ml-auto hidden items-center gap-1.5 whitespace-nowrap text-sm text-ink 2xl:flex lg:ml-0">
          <Coins aria-hidden className="size-4 text-accent" />
          <span className="ww-sr-only">Dinheiro: </span>
          <span className="tabular-nums">{formatMoney(data?.money)}</span>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:ml-0">
          <SaveIndicator
            state={data?.saveState ?? 'none'}
            message={data?.saveMessage}
            className={['error', 'conflict', 'readonly', 'unavailable', 'recovery'].includes(data?.saveState ?? 'none') ? 'mr-1 inline-flex' : 'mr-1 hidden sm:inline-flex'}
          />
          <IconButton
            label={contextOpen ? 'Fechar painel contextual' : 'Abrir painel contextual'}
            icon={<PanelRight />}
            active={contextOpen}
            aria-expanded={contextOpen}
            onClick={onToggleContext}
          />
          <Link to={`${basePath}/configuracoes`} aria-label="Configurações" title="Configurações" className="inline-flex size-10 items-center justify-center rounded-ww text-ink-muted hover:bg-surface-raised hover:text-ink max-sm:hidden">
            <Settings aria-hidden className="size-[1.15rem]" />
          </Link>
          <Link to="/" aria-label="Voltar ao menu principal" title="Menu principal" className="inline-flex size-10 items-center justify-center rounded-ww text-ink-muted hover:bg-surface-raised hover:text-ink">
            <Home aria-hidden className="size-[1.15rem]" />
          </Link>
        </div>
      </div>

      {/* Faixa compacta para telas menores (data, local, recursos, dinheiro) */}
      <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line/60 px-3 py-1.5 text-xs text-ink-muted xl:hidden')}>
        <MetaItem icon={<CalendarDays />} label="Data" value={formatGameDateShort(data?.date)} />
        <MetaItem icon={<Clock />} label="Horário" value={data?.timeLabel ?? EMPTY_VALUE} />
        <span className="min-w-0 max-w-[60vw]">
          <MetaItem icon={<MapPin />} label="Localização" value={data?.location ?? EMPTY_VALUE} />
        </span>
        <span className="flex items-center gap-1.5 2xl:hidden">
          <Coins aria-hidden className="size-3.5 text-accent" />
          <span className="ww-sr-only">Dinheiro: </span>
          <span className="tabular-nums">{formatMoney(data?.money)}</span>
        </span>
        <div className="grid w-full grid-cols-3 gap-3 lg:hidden" aria-label="Recursos">
          {RESOURCE_SLOTS.map((slot) => (
            <ResourceBar key={slot.id} id={slot.id} label={slot.label} resource={resource(slot.id)} compact />
          ))}
        </div>
      </div>
    </header>
  );
}
