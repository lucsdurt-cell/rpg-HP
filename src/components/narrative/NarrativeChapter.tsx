import type { ReactNode } from 'react';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import type { Chapter } from '@/types/domain';
import { formatGameDate } from '@/utils/format';
import { OrnamentDivider } from '../decor/OrnamentDivider';
import { NarrativeBlockRenderer } from './NarrativeBlockRenderer';

export interface NarrativeChapterProps {
  chapter: Chapter;
  /** Faixa opcional exibida acima do título (ex.: aviso de demonstração). */
  banner?: ReactNode;
  /** Área de escolhas/ação, renderizada após o texto. */
  footer?: ReactNode;
}

/** Capítulo narrativo completo: cabeçalho, metadados, blocos e rodapé. */
export function NarrativeChapter({ chapter, banner, footer }: NarrativeChapterProps) {
  return (
    <article aria-labelledby={`chapter-${chapter.id}-title`} className="mx-auto w-full max-w-[var(--ww-reading-max)]">
      {banner}
      <header className="mb-8 text-center">
        {chapter.saga && <p className="font-literary text-base italic text-ink-muted sm:text-lg">{chapter.saga}</p>}
        <p className="mt-2 font-display text-xs uppercase tracking-[0.3em] text-accent">Capítulo {chapter.number}</p>
        <h1 id={`chapter-${chapter.id}-title`} className="mt-2 font-display text-2xl leading-tight text-ink text-balance sm:text-4xl">
          {chapter.title}
        </h1>
        <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-ink-muted" aria-label="Contexto do capítulo">
          {chapter.date && (
            <li className="flex items-center gap-1.5">
              <CalendarDays aria-hidden className="size-4 text-accent" />
              <span className="ww-sr-only">Data: </span>
              {formatGameDate(chapter.date)}
            </li>
          )}
          {chapter.timeLabel && (
            <li className="flex items-center gap-1.5">
              <Clock aria-hidden className="size-4 text-accent" />
              <span className="ww-sr-only">Horário: </span>
              {chapter.timeLabel}
            </li>
          )}
          {chapter.location && (
            <li className="flex items-center gap-1.5">
              <MapPin aria-hidden className="size-4 text-accent" />
              <span className="ww-sr-only">Local: </span>
              {chapter.location}
            </li>
          )}
        </ul>
        <OrnamentDivider className="mt-6" />
      </header>

      {chapter.image && (
        <img src={chapter.image.src} alt={chapter.image.alt} className="mb-8 w-full rounded-ww border border-line object-cover" loading="lazy" />
      )}

      <div className="ww-narrative">
        {chapter.blocks.map((block) => (
          <NarrativeBlockRenderer key={block.id} block={block} />
        ))}
      </div>

      {footer && <div className="mt-10">{footer}</div>}
    </article>
  );
}
