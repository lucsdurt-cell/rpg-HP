import type { ReactNode } from 'react';
import { Bell, CalendarClock, CheckSquare, FolderKanban, Globe2, HeartHandshake, Repeat, Target, Users } from 'lucide-react';
import type { ContextListItem, ContextPanelView } from '@/types/view';
import { Badge } from '../ui/Badge';
import { CharacterCard } from '../ui/CharacterCard';
import { Panel } from '../ui/Panel';
import { ProgressBar } from '../ui/ProgressBar';
import { EmptyState } from '../feedback/EmptyState';

type ListKey = Exclude<keyof ContextPanelView, 'npcs'>;

const SECTIONS: Array<{ key: ListKey; title: string; icon: ReactNode; empty: string }> = [
  { key: 'objectives', title: 'Objetivos atuais', icon: <Target />, empty: 'Nenhum objetivo definido.' },
  { key: 'projects', title: 'Projetos ativos', icon: <FolderKanban />, empty: 'Nenhum projeto em andamento.' },
  { key: 'upcoming', title: 'Próximos acontecimentos', icon: <CalendarClock />, empty: 'Nenhum acontecimento conhecido.' },
  { key: 'relationships', title: 'Relacionamentos recentes', icon: <HeartHandshake />, empty: 'Nenhuma interação recente.' },
  { key: 'tasks', title: 'Tarefas', icon: <CheckSquare />, empty: 'Nenhuma tarefa pendente.' },
  { key: 'routine', title: 'Rotina permanente', icon: <Repeat />, empty: 'Nenhuma rotina configurada.' },
  { key: 'notifications', title: 'Notificações', icon: <Bell />, empty: 'Nenhuma notificação.' },
  { key: 'world', title: 'Estado do mundo', icon: <Globe2 />, empty: 'Sem informações do mundo.' },
];

function ItemList({ items }: { items: ContextListItem[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item.id} className="min-w-0 text-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 text-ink">{item.title}</span>
            {item.status && <Badge className="shrink-0">{item.status}</Badge>}
          </div>
          {item.detail && <p className="text-xs text-ink-muted">{item.detail}</p>}
          {item.progress && (
            <ProgressBar className="mt-1.5" value={item.progress.value} max={item.progress.max} label="Progresso" valueText={item.progress.label} size="xs" />
          )}
        </li>
      ))}
    </ul>
  );
}

export interface ContextPanelProps {
  data: ContextPanelView;
  isDemo: boolean;
}

/** Painel contextual: todas as listas vêm por propriedade (nada fixo aqui). */
export function ContextPanel({ data, isDemo }: ContextPanelProps) {
  return (
    <div className="flex flex-col gap-2.5 p-3" aria-label="Painel contextual">
      {isDemo && (
        <p className="rounded-ww border border-arcane/50 bg-arcane/10 px-3 py-2 text-xs text-ink">
          Conteúdo ilustrativo do modo demonstração.
        </p>
      )}
      <Panel title="NPCs presentes" icon={<Users />} count={data.npcs.length} collapsible>
        {data.npcs.length === 0 ? (
          <EmptyState compact title="Ninguém por perto." />
        ) : (
          <ul className="flex flex-col gap-1">
            {data.npcs.map((npc) => (
              <li key={npc.id}>
                <CharacterCard
                  name={npc.name}
                  role={npc.role}
                  portraitUrl={npc.portraitUrl}
                  disposition={npc.disposition}
                  tag={npc.canon !== undefined && <Badge tone={npc.canon ? 'accent' : 'mystic'}>{npc.canon ? 'Canônico' : 'Original'}</Badge>}
                />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {SECTIONS.map((section) => {
        const items = data[section.key];
        return (
          <Panel key={section.key} title={section.title} icon={section.icon} count={items.length} collapsible>
            {items.length === 0 ? <EmptyState compact title={section.empty} /> : <ItemList items={items} />}
          </Panel>
        );
      })}
    </div>
  );
}
