import { ChapterDivider } from '@/components/narrative/ChapterDivider';
import type { ReadingSceneView } from '@/engine/narrative/presentation';

/**
 * O capítulo atual como um livro (etapa 7.2 §33): prosa corrida, quebras de cena com título e hora,
 * falas destacadas por travessão E pelo nome de quem fala (nunca só por cor) e as ações do jogador
 * marcadas como tal. Só exibe o view model.
 */
export function ChapterBook({ scenes, hideTimes = false }: { scenes: ReadingSceneView[]; hideTimes?: boolean }) {
  if (scenes.length === 0) return null;
  return (
    <div className="ww-narrative">
      {scenes.map((sc, i) => (
        <section key={`${sc.sceneId}-${i}`} aria-label={sc.title || 'Continuação da cena'}>
          {sc.title && <ChapterDivider title={sc.title} />}
          {sc.title && !hideTimes && <p className="-mt-6 mb-6 text-center font-ui text-xs text-ink-muted">{sc.when}</p>}
          {sc.blocks.map((b) => {
            if (b.kind === 'player')
              return (
                <p key={b.id} className="my-5 border-l-2 border-line-control pl-4 font-ui text-base text-ink-secondary">
                  <span className="font-semibold text-accent-strong">Você: </span>
                  {b.text}
                </p>
              );
            if (b.kind === 'dialogue') {
              const text = b.text.replace(/^[—–-]\s?/, '');
              return (
                <p key={b.id} className="my-3 text-ink">
                  — {text}
                  {b.speaker && <span className="font-ui text-sm text-ink-secondary"> ({b.speaker})</span>}
                </p>
              );
            }
            if (b.kind === 'transition')
              return (
                <p key={b.id} className="my-6 text-center italic text-ink-secondary">
                  {b.text}
                </p>
              );
            return (
              <p key={b.id} className="my-4 text-ink">
                {b.text}
              </p>
            );
          })}
        </section>
      ))}
    </div>
  );
}
