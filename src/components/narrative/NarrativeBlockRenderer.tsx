import type { NarrativeBlock } from '@/types/domain';
import { AchievementBlock, AttributeChangeBlock, DiscoveryBlock, NarrativeEvent, PeriodReport, ResultBlock } from './blocks';
import { ChapterDivider } from './ChapterDivider';
import { DialogueBlock } from './DialogueBlock';
import { NarrativeParagraph } from './NarrativeParagraph';

/** Converte um bloco de dados no componente visual correspondente. */
export function NarrativeBlockRenderer({ block }: { block: NarrativeBlock }) {
  switch (block.type) {
    case 'paragraph':
      return <NarrativeParagraph text={block.text} dropCap={block.dropCap} />;
    case 'dialogue':
      return <DialogueBlock speaker={block.speaker} text={block.text} speakerRole={block.speakerRole} tone={block.tone} />;
    case 'divider':
      return <ChapterDivider title={block.title} />;
    case 'event':
      return <NarrativeEvent title={block.title} text={block.text} importance={block.importance} />;
    case 'result':
      return <ResultBlock title={block.title} text={block.text} outcome={block.outcome} />;
    case 'attributeChange':
      return <AttributeChangeBlock changes={block.changes} note={block.note} />;
    case 'discovery':
      return <DiscoveryBlock title={block.title} text={block.text} />;
    case 'achievement':
      return <AchievementBlock title={block.title} text={block.text} />;
    case 'periodReport':
      return <PeriodReport title={block.title} period={block.period} entries={block.entries} />;
    default: {
      const unknown: never = block;
      void unknown;
      return null;
    }
  }
}
