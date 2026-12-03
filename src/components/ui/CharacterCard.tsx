import type { ReactNode } from 'react';
import type { HouseId } from '@/types/domain';
import { cn } from '@/utils/cn';
import { Badge } from './Badge';
import { CharacterPortrait } from './CharacterPortrait';

export interface CharacterCardProps {
  name: string;
  role?: string;
  house?: HouseId | null;
  portraitUrl?: string | null;
  disposition?: string;
  tag?: ReactNode;
  className?: string;
}

export function CharacterCard({ name, role, house, portraitUrl, disposition, tag, className }: CharacterCardProps) {
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-ww p-1.5 hover:bg-surface-raised/50', className)}>
      <CharacterPortrait name={name} src={portraitUrl} house={house} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-literary text-[1.05rem] font-semibold leading-tight text-ink">{name}</p>
        {role && <p className="truncate text-xs text-ink-muted">{role}</p>}
        {(disposition || tag) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {disposition && <Badge tone="neutral">{disposition}</Badge>}
            {tag}
          </div>
        )}
      </div>
    </div>
  );
}
