import { OrnamentDivider } from '../decor/OrnamentDivider';

export function ChapterDivider({ title }: { title?: string }) {
  return (
    <div className="my-8">
      <OrnamentDivider />
      {title && <h3 className="mt-3 text-center font-display text-sm uppercase tracking-[0.22em] text-accent">{title}</h3>}
    </div>
  );
}
