import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import type { ProtagonistContext } from '@/engine/npc/simulate';
import { peopleList } from '@/engine/npc/view';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { SocialState } from '@/services/validation/socialSchemas';
import { NpcSheetPanel } from './NpcSheetPanel';

const FILTERS = [
  { value: 'known', label: 'Quem você conhece' },
  { value: 'nearby', label: 'Quem está por perto' },
  { value: 'all', label: 'Todos' },
] as const;

/** Aba "Pessoas": lista de conhecidos e de quem está por perto, com a ficha de quem for escolhido. */
export function PeopleSection({ campaign, social, self, now, selected, onSelect }: { campaign: CampaignRecord; social: SocialState; self: ProtagonistContext; now: number; selected: string | null; onSelect: (id: string | null) => void }) {
  const [filter, setFilter] = useState<'known' | 'nearby' | 'all'>('known');
  const rows = useMemo(() => peopleList(social, self, now, campaign.state.history ?? null), [social, self, now, campaign.state.history]);
  const shown = rows.filter((r) => (filter === 'known' ? r.known : filter === 'nearby' ? r.nearby : true));
  if (selected) return <NpcSheetPanel campaign={campaign} social={social} self={self} now={now} npcId={selected} onBack={() => onSelect(null)} />;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Mostrar" value={filter} options={FILTERS} onChange={setFilter} />
      </div>
      {shown.length === 0 ? (
        <EmptyState
          compact
          title={filter === 'known' ? 'Ninguém conhecido ainda' : 'Ninguém por perto'}
          description={filter === 'known' ? 'Converse com alguém numa cena ou escolha uma pessoa por perto para começar.' : 'Fora da escola, só a família está por perto (cartas e visitas: etapas futuras).'}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Pessoas">
          {shown.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded-ww border border-line bg-bg-secondary p-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-heading">{r.name}</h3>
                {r.generated && <Badge tone="mystic" title="Pessoa da população gerada (não canônica)">Gerada</Badge>}
              </div>
              <p className="text-sm text-ink-secondary">
                {[r.role, r.house, r.age !== null ? `${r.age} anos` : null].filter(Boolean).join(' · ')}
              </p>
              <div className="flex flex-wrap gap-1">
                {r.categories.map((c) => (
                  <Badge key={c} tone={c === 'Inimigo' || c === 'Adversário' ? 'danger' : c === 'Rival' ? 'warning' : c.startsWith('Amigo') || c === 'Melhor amigo' ? 'success' : 'neutral'}>{c}</Badge>
                ))}
              </div>
              {r.known && <p className="text-sm text-ink">Atitude com você: {r.attitude}</p>}
              <Button variant="secondary" size="sm" onClick={() => onSelect(r.id)} aria-label={`Abrir a ficha de ${r.name}`}>
                Ver ficha
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
