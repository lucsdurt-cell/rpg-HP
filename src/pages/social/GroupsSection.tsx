import { useMemo } from 'react';
import { Badge } from '@/components/ui/Badge';
import type { ProtagonistContext } from '@/engine/npc/simulate';
import { groupsView } from '@/engine/npc/view';
import type { SocialState } from '@/services/validation/socialSchemas';

/** Grupos que o protagonista conhece (públicos ou dos quais participa). Só leitura. */
export function GroupsSection({ social, self }: { social: SocialState; self: ProtagonistContext; now: number }) {
  const rows = useMemo(() => groupsView(social, self), [social, self]);
  if (!rows.length) return <p className="text-sm text-ink-secondary">Nenhum grupo conhecido ainda. Grupos surgem quando pessoas próximas passam tempo juntas.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((g) => (
        <li key={g.id} className="rounded-ww border border-line bg-bg-secondary p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-heading">{g.name}</h3>
            {g.mine && <Badge tone="mystic">Você participa</Badge>}
            <Badge>{g.status}</Badge>
            <Badge>{g.origin}</Badge>
          </div>
          {g.purpose && <p className="mt-1 text-sm text-ink">{g.purpose}</p>}
          <p className="mt-1 text-sm text-ink-secondary">Coesão: {g.cohesion}</p>
          <p className="mt-1 text-sm text-ink">Membros: {g.members.join(', ')}.</p>
        </li>
      ))}
    </ul>
  );
}
