import { useMemo } from 'react';
import { diaryView } from '@/engine/npc/view';
import type { SocialState } from '@/services/validation/socialSchemas';

/** Acontecimentos sociais que o protagonista presenciou ou soube. Nada oculto aparece aqui. */
export function SocialDiarySection({ social }: { social: SocialState }) {
  const rows = useMemo(() => diaryView(social), [social]);
  if (!rows.length) return <p className="text-sm text-ink-secondary">Nada registrado ainda. O diário social mostra só o que você presenciou ou ficou sabendo.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {rows.map((e) => (
        <li key={e.id} className="border-b border-line pb-2 text-sm text-ink">
          <span className="text-ink-secondary">{e.when}:</span> {e.text}
        </li>
      ))}
    </ol>
  );
}
