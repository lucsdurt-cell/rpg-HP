import { useId, useState } from 'react';
import type { HouseId } from '@/types/domain';
import { cn } from '@/utils/cn';
import { initialsOf } from '@/utils/format';

export interface CharacterPortraitProps {
  name: string | null;
  src?: string | null;
  house?: HouseId | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = { sm: 'size-8 text-xs', md: 'size-11 text-sm', lg: 'size-16 text-lg', xl: 'size-24 text-2xl' };

/**
 * Retrato com imagem opcional e fallback em SVG/CSS (iniciais em brasão).
 * Se a imagem falhar ao carregar, o fallback é exibido — nunca quebra.
 */
export function CharacterPortrait({ name, src, house, size = 'md', className }: CharacterPortraitProps) {
  const [failed, setFailed] = useState(false);
  const gradientId = `portrait-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const label = name ? `Retrato de ${name}` : 'Sem personagem';
  const showImage = Boolean(src) && !failed;

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-accent/60 bg-surface-raised',
        'shadow-[inset_0_0_0_2px_var(--ww-bg)]',
        SIZES[size],
        className,
      )}
      data-house={house ?? undefined}
    >
      {showImage ? (
        <img src={src ?? undefined} alt={label} className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span role="img" aria-label={label} className="relative flex size-full items-center justify-center">
          <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 size-full text-house opacity-40">
            <defs>
              <radialGradient id={gradientId} cx="50%" cy="35%" r="70%">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.9" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="40" height="40" fill={`url(#${gradientId})`} />
            <path d="M20 6l11 5v8c0 8-5 13-11 15C14 32 9 27 9 19v-8z" fill="none" stroke="currentColor" strokeWidth="1" />
          </svg>
          <span className="relative font-display font-semibold text-accent-strong">{name ? initialsOf(name) : '—'}</span>
        </span>
      )}
    </span>
  );
}
