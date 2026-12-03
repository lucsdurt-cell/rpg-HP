import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent-fill text-on-accent border-accent hover:bg-accent-fill-hover hover:border-accent-strong active:brightness-90 ' +
    // Desabilitado: estilo próprio (fundo neutro + borda tracejada) em vez de opacidade,
    // para continuar legível (≥ 4,5:1) e claramente inativo em todos os temas.
    'disabled:bg-surface-raised disabled:text-ink-disabled disabled:border-dashed disabled:border-line-control',
  secondary:
    'bg-surface-raised text-ink border-line hover:border-accent hover:text-accent-strong active:bg-surface',
  ghost: 'bg-transparent text-ink-muted border-transparent hover:text-ink hover:bg-surface-raised active:bg-surface',
  danger: 'bg-transparent text-danger border-danger/60 hover:bg-danger/15 active:bg-danger/25',
};

/** Variantes com estilo de desabilitado próprio (não recebem a opacidade padrão). */
const OWN_DISABLED: ReadonlySet<ButtonVariant> = new Set(['primary']);

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-[0.95rem] gap-2',
  lg: 'h-12 px-5 text-base gap-2.5',
};

export function buttonClasses(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', fullWidth = false) {
  return cn(
    'inline-flex items-center justify-center rounded-ww border font-ui font-medium tracking-wide',
    'transition-colors duration-150 select-none',
    'disabled:pointer-events-none',
    !OWN_DISABLED.has(variant) && 'disabled:opacity-disabled',
    VARIANTS[variant],
    SIZES[size],
    fullWidth && 'w-full',
  );
}
