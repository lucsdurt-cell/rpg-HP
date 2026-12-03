import { Link } from 'react-router-dom';
import { STEP_INFO } from '@/data/creation/options';
import type { CreationIssue } from '@/engine/creation/issues';
import { SEVERITY_INFO } from './issueSeverity';
import { cn } from '@/utils/cn';



/** Lista de problemas com severidade em texto + ícone (nunca só cor). */
export function IssueList({ issues, linkSteps = false, className }: { issues: readonly CreationIssue[]; linkSteps?: boolean; className?: string }) {
  if (issues.length === 0) return null;
  return (
    <ul className={cn('flex flex-col gap-2', className)}>
      {issues.map((i, idx) => {
        const info = SEVERITY_INFO[i.severity];
        const Icon = info.icon;
        return (
          <li key={`${i.code}-${idx}`} className={cn('flex items-start gap-2 rounded-ww border bg-bg-secondary/60 px-3 py-2 text-sm', info.cls)}>
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 text-ink">
              <strong className="mr-1 font-semibold">{info.label}:</strong>
              {i.message}
              {linkSteps && (
                <>
                  {' '}
                  <Link to={`/nova-campanha/${i.step}`} className="whitespace-nowrap text-accent-strong underline underline-offset-2">
                    Ir para {STEP_INFO[i.step].label}
                  </Link>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
