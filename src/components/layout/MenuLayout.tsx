import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { APP_VERSION, stageLabel } from '@/app/meta';
import { CastleBackdrop } from '../decor/CastleBackdrop';
import { SectionHeader } from '../ui/SectionHeader';

export interface MenuLayoutProps {
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  children: ReactNode;
  width?: 'md' | 'lg';
}

/** Moldura das telas acessadas pelo menu principal (fora da campanha). */
export function MenuLayout({ title, eyebrow, description, children, width = 'md' }: MenuLayoutProps) {
  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <CastleBackdrop className="opacity-50" />
      <div className={`relative mx-auto flex min-h-dvh flex-col px-4 py-6 sm:px-6 sm:py-10 ${width === 'md' ? 'max-w-3xl' : 'max-w-5xl'}`}>
        <Link to="/" className="mb-6 inline-flex w-fit items-center gap-2 rounded px-1 text-sm text-ink-muted hover:text-accent-strong">
          <ArrowLeft aria-hidden className="size-4" /> Menu principal
        </Link>
        <main className="ww-frame ww-animate-in flex-1 rounded-ww bg-surface/90 p-5 backdrop-blur-sm sm:p-8">
          <SectionHeader as="h1" title={title} eyebrow={eyebrow} description={description} className="mb-6" />
          {children}
        </main>
        <p className="mt-4 text-center text-xs text-ink-muted">
          v{APP_VERSION} · {stageLabel()}
        </p>
      </div>
    </div>
  );
}
