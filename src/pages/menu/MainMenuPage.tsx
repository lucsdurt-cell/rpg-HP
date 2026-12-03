import type { ReactNode } from 'react';
import { BookOpen, Compass, FolderOpen, Info, Play, Plus, Settings, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { APP_NAME, APP_SUBTITLE, APP_VERSION, CURRENT_STAGE_TITLE, stageLabel } from '@/app/meta';
import { CastleBackdrop } from '@/components/decor/CastleBackdrop';
import { OrnamentDivider } from '@/components/decor/OrnamentDivider';
import { Button } from '@/components/ui/Button';
import { useSessionStore } from '@/stores/sessionStore';
import { cn } from '@/utils/cn';

interface MenuEntry {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  hint?: string;
}

export function MainMenuPage() {
  const navigate = useNavigate();
  const activeCampaignId = useSessionStore((s) => s.activeCampaignId);

  const entries: MenuEntry[] = [
    { id: 'new', label: 'Nova campanha', icon: <Plus />, onSelect: () => navigate('/nova-campanha') },
    {
      id: 'continue',
      label: 'Continuar campanha',
      icon: <Play />,
      onSelect: () => navigate('/campanha'),
      disabled: activeCampaignId === null,
      hint: activeCampaignId === null ? 'Nenhuma campanha existente' : undefined,
    },
    { id: 'load', label: 'Carregar campanha', icon: <FolderOpen />, onSelect: () => navigate('/carregar') },
    { id: 'import', label: 'Importar salvamento', icon: <Upload />, onSelect: () => navigate('/importar') },
    { id: 'encyclopedia', label: 'Enciclopédia', icon: <BookOpen />, onSelect: () => navigate('/enciclopedia') },
    { id: 'settings', label: 'Configurações', icon: <Settings />, onSelect: () => navigate('/configuracoes') },
    { id: 'credits', label: 'Créditos', icon: <Info />, onSelect: () => navigate('/creditos') },
  ];

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <CastleBackdrop />
      <div className="relative mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-4 py-10 text-center">
        <p className="font-display text-xs uppercase tracking-[0.45em] text-accent">Um mundo à sua espera</p>
        <h1 className="mt-4 font-display text-4xl leading-tight text-ink [text-shadow:0_0_30px_color-mix(in_srgb,var(--ww-accent)_25%,transparent)] sm:text-6xl">
          {APP_NAME}
        </h1>
        <p className="mt-3 font-literary text-xl italic text-accent-strong sm:text-2xl">{APP_SUBTITLE}</p>
        <OrnamentDivider className="my-8 w-full max-w-xs" />

        <nav aria-label="Menu principal" className="w-full max-w-sm">
          <ul className="flex flex-col gap-2">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={entry.onSelect}
                  disabled={entry.disabled}
                  aria-describedby={entry.hint ? `hint-${entry.id}` : undefined}
                  className={cn(
                    'group flex w-full items-center gap-3 rounded-ww border border-line/80 bg-surface/70 px-4 py-3 text-left backdrop-blur-sm transition-colors',
                    'hover:border-accent/70 hover:bg-surface-raised/90 active:bg-surface',
                    'disabled:border-dashed disabled:bg-bg/60 disabled:opacity-disabled',
                  )}
                >
                  <span aria-hidden className="text-accent group-disabled:text-ink-muted [&>svg]:size-[1.15rem]">{entry.icon}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-display text-[0.95rem] tracking-wider text-ink">{entry.label}</span>
                    {entry.hint && (
                      <span id={`hint-${entry.id}`} className="text-xs text-ink-muted">
                        {entry.hint}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Button variant="ghost" fullWidth leftIcon={<Compass aria-hidden className="size-4" />} onClick={() => navigate('/demo')}>
              Explorar interface (demonstração)
            </Button>
            <p className="mt-1 text-xs text-ink-muted">Mostra o painel com dados ilustrativos. Não cria nenhum salvamento.</p>
          </div>
        </nav>

        <footer className="mt-10 text-xs text-ink-muted">
          <p>
            Versão {APP_VERSION} · {stageLabel()} — {CURRENT_STAGE_TITLE}
          </p>
          <p className="mt-1">Projeto de fã, sem fins comerciais.</p>
        </footer>
      </div>

    </div>
  );
}
