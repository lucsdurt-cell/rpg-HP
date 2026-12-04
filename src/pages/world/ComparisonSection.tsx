import { useMemo } from 'react';
import { TriangleAlert } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { comparisonView } from '@/engine/history/view';
import type { HistoryState } from '@/services/validation/historySchemas';

/**
 * Aba "Comparar com os livros" (§61): desligada por padrão. Mostra, para o JOGADOR, o que os livros
 * contam e o que aconteceu nesta campanha — inclusive o futuro (spoilers). Nunca muda nada.
 */
export function ComparisonSection({ history, now, onOpenSettings }: { history: HistoryState; now: number; onOpenSettings: () => void }) {
  const items = useMemo(() => comparisonView(history, now), [history, now]);
  if (!items) {
    return (
      <EmptyState
        compact
        title="Comparação desligada"
        description="A comparação mostra o que acontece nos livros, inclusive o que ainda está no futuro desta campanha. Ela fica desligada para não estragar surpresas."
        action={<Button variant="secondary" size="sm" onClick={onOpenSettings}>Abrir configuração</Button>}
      />
    );
  }
  const same = items.filter((i) => i.same).length;
  return (
    <div className="flex flex-col gap-3">
      <p role="note" className="flex items-start gap-2 rounded-ww border border-warning/60 p-3 text-sm text-ink">
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
        Contém spoilers: esta lista é para você, jogador. O protagonista não sabe nada disso. {same} de {items.length} acontecimentos seguem os livros até agora.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Livros × campanha</caption>
          <thead>
            <tr className="border-b border-line text-ink-secondary">
              <th scope="col" className="py-2 pr-3 font-medium">Acontecimento</th>
              <th scope="col" className="py-2 pr-3 font-medium">Nos livros</th>
              <th scope="col" className="py-2 font-medium">Nesta campanha</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-b border-line align-top">
                <th scope="row" className="py-2 pr-3 font-medium text-ink">
                  {it.name}
                  <span className="block text-xs font-normal text-ink-muted">{it.canonDate}</span>
                </th>
                <td className="py-2 pr-3 text-ink-secondary">{it.canon}</td>
                <td className="py-2 text-ink">
                  <span className="mr-2">{it.campaign}</span>
                  {it.future ? <Badge>Futuro</Badge> : it.same ? <Badge tone="success">Igual</Badge> : <Badge tone="warning">Diferente</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
