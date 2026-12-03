export interface DialogueBlockProps {
  speaker: string;
  text: string;
  speakerRole?: string;
  tone?: string;
}

/** Fala de personagem: distinção visual discreta (filete lateral e nome). */
export function DialogueBlock({ speaker, text, speakerRole, tone }: DialogueBlockProps) {
  return (
    <figure className="my-5 border-l-2 border-accent/50 pl-4">
      <figcaption className="mb-1 flex flex-wrap items-baseline gap-x-2 font-ui text-sm">
        <span className="font-literary text-[1.1em] font-semibold text-accent-strong">{speaker}</span>
        {speakerRole && <span className="text-xs text-ink-muted">{speakerRole}</span>}
        {tone && <span className="text-xs italic text-ink-muted">— {tone}</span>}
      </figcaption>
      <blockquote className="italic text-ink">“{text}”</blockquote>
    </figure>
  );
}
