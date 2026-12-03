import { cn } from '@/utils/cn';

/** Divisor ornamental original em SVG (decorativo). */
export function OrnamentDivider({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('flex items-center gap-3 text-accent/70', className)}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-accent/40 to-accent/60" />
      <svg viewBox="0 0 48 12" className="h-3 w-12 shrink-0" fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M0 6h14M34 6h14" />
        <path d="M24 1l5 5-5 5-5-5z" />
        <circle cx="16" cy="6" r="1.4" fill="currentColor" />
        <circle cx="32" cy="6" r="1.4" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-accent/40 to-accent/60" />
    </div>
  );
}
