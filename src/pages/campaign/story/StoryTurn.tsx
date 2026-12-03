import { RefreshCw } from 'lucide-react';
import type { StoryTurnView } from '@/engine/narrative/presentation';
import { Button } from '@/components/ui/Button';
import { StoryBlocks } from './StoryBlocks';

const INPUT_LABEL: Record<StoryTurnView['inputKind'], string> = { choice: 'Escolha', custom: 'Sua ação', master: 'Pedido ao mestre' };

/** Uma ação confirmada: o que o jogador fez, a narração e o relatório mecânico recolhível (§82). */
export function StoryTurn({ turn, busy, reportOpen = false, onRegenerate }: { turn: StoryTurnView; busy: boolean; reportOpen?: boolean; onRegenerate: (id: string) => void }) {
  return (
    <article aria-label={`${INPUT_LABEL[turn.inputKind]}: ${turn.input}`} className="border-t border-line pt-4">
      <p className="font-ui text-sm text-ink-secondary">
        <span className="font-semibold text-accent-strong">{INPUT_LABEL[turn.inputKind]}: </span>
        <span className="whitespace-pre-wrap">{turn.input}</span>
      </p>
      <StoryBlocks blocks={turn.blocks} />
      {turn.report.length > 0 && (
        <details open={reportOpen} className="my-2 rounded-ww border border-line bg-surface px-3 py-2 font-ui text-sm">
          <summary className="cursor-pointer text-ink-secondary">Relatório mecânico ({turn.report.length})</summary>
          <ul className="mt-2 list-disc pl-5 text-ink">
            {turn.report.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </details>
      )}
      {turn.canRegenerate && (
        <Button size="sm" variant="ghost" disabled={busy} leftIcon={<RefreshCw aria-hidden className="size-4" />} onClick={() => onRegenerate(turn.id)}>
          Regenerar descrição
        </Button>
      )}
    </article>
  );
}
