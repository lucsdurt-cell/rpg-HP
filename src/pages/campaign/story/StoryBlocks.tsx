import type { StoryBlockView } from '@/engine/narrative/presentation';
import { DialogueBlock } from '@/components/narrative/DialogueBlock';

/**
 * Blocos de uma cena: narração, falas de NPC, falas do protagonista e avisos do mestre, cada um
 * com distinção visual E textual (nunca só cor, §143).
 */
export function StoryBlocks({ blocks }: { blocks: StoryBlockView[] }) {
  return (
    <>
      {blocks.map((b) => {
        if (b.kind === 'npc') return <DialogueBlock key={b.id} speaker={b.speaker} text={b.text} />;
        if (b.kind === 'protagonist') return <DialogueBlock key={b.id} speaker={b.speaker} text={b.text} speakerRole="(você)" />;
        if (b.kind === 'mechanic')
          return (
            <p key={b.id} className="my-3 rounded-ww border border-line bg-surface px-3 py-2 font-ui text-sm text-ink-secondary">
              <span className="font-semibold text-info">{b.speaker}: </span>
              {b.text}
            </p>
          );
        return (
          <p key={b.id} className="my-4 font-narrative leading-relaxed text-ink">
            {b.text}
          </p>
        );
      })}
    </>
  );
}
