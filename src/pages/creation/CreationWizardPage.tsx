import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { ArrowLeft, ArrowRight, Check, Dices, LogOut, RotateCcw } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { STEP_INFO } from '@/data/creation/options';
import { randomizeDraft } from '@/engine/creation/generator';
import { newSeed } from '@/engine/creation/rng';
import { errorCountByStep, issuesForStep, validateDraft } from '@/engine/creation/validation';
import { useCreationStore, type DraftSaveStatus } from '@/stores/creationStore';
import { CREATION_STEP_IDS, type CreationStepId } from '@/types/creationEnums';
import { cn } from '@/utils/cn';
import { CharacterPreview } from './CharacterPreview';
import { IssueList } from './IssueList';

const named = (loader: () => Promise<Record<string, ComponentType>>, name: string) =>
  lazy(async () => ({ default: (await loader())[name] as ComponentType }));

/** Cada seção é carregada sob demanda. */
const STEPS: Record<CreationStepId, ComponentType> = {
  campanha: named(() => import('./steps/CampaignStep'), 'CampaignStep'),
  identidade: named(() => import('./steps/IdentityStep'), 'IdentityStep'),
  aparencia: named(() => import('./steps/AppearanceStep'), 'AppearanceStep'),
  origem: named(() => import('./steps/OriginStep'), 'OriginStep'),
  personalidade: named(() => import('./steps/PersonalityStep'), 'PersonalityStep'),
  talentos: named(() => import('./steps/TalentsStep'), 'TalentsStep'),
  potencial: named(() => import('./steps/PotentialStep'), 'PotentialStep'),
  contexto: named(() => import('./steps/ContextStep'), 'ContextStep'),
  regras: named(() => import('./steps/RulesStep'), 'RulesStep'),
  revisao: named(() => import('./steps/ReviewStep'), 'ReviewStep'),
};

const SAVE_LABEL: Record<DraftSaveStatus, string> = {
  idle: 'Rascunho ainda não salvo',
  pending: 'Salvando rascunho…',
  saved: 'Rascunho salvo neste navegador',
  error: 'Falha ao salvar o rascunho (armazenamento indisponível)',
};

const isStep = (v: string | undefined): v is CreationStepId => (CREATION_STEP_IDS as readonly string[]).includes(v ?? '');

export function CreationWizardPage() {
  const { etapa } = useParams();
  const navigate = useNavigate();
  const draft = useCreationStore((s) => s.draft);
  const saveStatus = useCreationStore((s) => s.saveStatus);
  const completed = useCreationStore((s) => s.completed);
  const [checked, setChecked] = useState(draft !== null);
  const [confirm, setConfirm] = useState<'random' | 'restart' | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Recupera o rascunho salvo ao abrir a URL diretamente (ex.: após recarregar).
  useEffect(() => {
    const store = useCreationStore.getState();
    if (!store.draft) {
      // Nova visita após concluir uma campanha: o sinal "concluído" não vale mais.
      if (store.completed) useCreationStore.setState({ completed: false });
      store.resumeSaved();
    }
    setChecked(true);
  }, []);

  // Proteção contra perda: grava imediatamente ao ocultar/fechar a página.
  useEffect(() => {
    const flush = () => useCreationStore.getState().flush();
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const step = isStep(etapa) ? etapa : null;
  useEffect(() => {
    if (!step) return;
    if (useCreationStore.getState().draft?.step !== step) useCreationStore.getState().setStep(step);
    headingRef.current?.focus();
  }, [step]);

  const issues = useMemo(() => (draft ? validateDraft(draft) : []), [draft]);

  if (!checked) return <LoadingState className="min-h-dvh" label="Carregando rascunho…" />;
  if (!draft) return completed ? <LoadingState className="min-h-dvh" label="Abrindo a campanha…" /> : <Navigate to="/nova-campanha" replace />;
  if (!step) return <Navigate to={`/nova-campanha/${draft.step}`} replace />;

  const index = CREATION_STEP_IDS.indexOf(step);
  const prev = CREATION_STEP_IDS[index - 1];
  const next = CREATION_STEP_IDS[index + 1];
  const errorsByStep = errorCountByStep(issues);
  const stepIssues = issuesForStep(issues, step).filter((i) => i.severity === 'error' || i.severity === 'warning');
  const StepComponent = STEPS[step];
  const info = STEP_INFO[step];

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="ww-texture sticky top-0 z-20 border-b border-line bg-surface/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="min-w-0">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-accent">Nova campanha</p>
            <p role="status" className="text-xs text-ink-muted">{SAVE_LABEL[saveStatus]}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="ghost" leftIcon={<Dices aria-hidden className="size-4" />} onClick={() => setConfirm('random')}>Gerar aleatório</Button>
            <Button size="sm" variant="ghost" leftIcon={<RotateCcw aria-hidden className="size-4" />} onClick={() => setConfirm('restart')}>Reiniciar</Button>
            <Button size="sm" variant="ghost" leftIcon={<LogOut aria-hidden className="size-4" />}
              onClick={() => { useCreationStore.getState().flush(); navigate('/'); }}>Salvar e sair</Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-4 lg:grid-cols-[13rem_minmax(0,1fr)_17rem] lg:py-6">
        <nav aria-label="Seções da criação" className="max-lg:hidden">
          <ol className="sticky top-20 flex flex-col gap-1">
            {CREATION_STEP_IDS.map((s, i) => (
              <li key={s}>
                <Link to={`/nova-campanha/${s}`} aria-current={s === step ? 'step' : undefined}
                  className={cn('flex items-center gap-2 rounded-ww px-2 py-1.5 text-sm', s === step ? 'bg-accent/15 text-ink' : 'text-ink-muted hover:bg-surface-raised hover:text-ink')}>
                  <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border text-xs', s === step ? 'border-accent text-accent-strong' : 'border-line')}>
                    {i < index ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{STEP_INFO[s].label}</span>
                  {errorsByStep[s] > 0 && <span className="text-xs text-danger">{errorsByStep[s]} erro{errorsByStep[s] > 1 ? 's' : ''}</span>}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <main className="min-w-0">
          <div className="mb-4 lg:hidden">
            <ProgressBar value={index + 1} max={CREATION_STEP_IDS.length} label={`Seção ${index + 1} de ${CREATION_STEP_IDS.length}`} valueText={info.label} />
          </div>
          <div className="ww-frame rounded-ww bg-surface p-4 sm:p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-ink-muted max-lg:hidden">Seção {index + 1} de {CREATION_STEP_IDS.length}</p>
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-2xl text-ink outline-none">{info.label}</h1>
            {info.description && <p className="mb-5 mt-1 text-sm text-ink-muted">{info.description}</p>}
            <Suspense fallback={<LoadingState label="Carregando seção…" />}>
              <StepComponent />
            </Suspense>
            {step !== 'revisao' && stepIssues.length > 0 && (
              <section aria-label="Pendências desta seção" className="mt-6">
                <IssueList issues={stepIssues} />
              </section>
            )}
          </div>
          <details className="mt-4 rounded-ww border border-line bg-surface p-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium text-ink">Prévia do personagem</summary>
            <div className="mt-3"><CharacterPreview draft={draft} /></div>
          </details>
        </main>

        <aside aria-label="Prévia do personagem" className="max-lg:hidden">
          <div className="ww-frame sticky top-20 rounded-ww bg-surface p-4">
            <CharacterPreview draft={draft} />
          </div>
        </aside>
      </div>

      <footer className="sticky bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2">
          {prev ? (
            <Button variant="secondary" leftIcon={<ArrowLeft aria-hidden className="size-4" />} onClick={() => navigate(`/nova-campanha/${prev}`)}>
              Voltar<span className="ww-sr-only">: {STEP_INFO[prev].label}</span>
            </Button>
          ) : (
            <Button variant="ghost" leftIcon={<ArrowLeft aria-hidden className="size-4" />} onClick={() => navigate('/nova-campanha')}>Início</Button>
          )}
          <span className="text-xs text-ink-muted lg:hidden" aria-hidden>{index + 1}/{CREATION_STEP_IDS.length}</span>
          {next ? (
            <Button variant="primary" rightIcon={<ArrowRight aria-hidden className="size-4" />} onClick={() => navigate(`/nova-campanha/${next}`)}>
              Avançar<span className="ww-sr-only">: {STEP_INFO[next].label}</span>
            </Button>
          ) : <span />}
        </div>
      </footer>

      <ConfirmDialog
        open={confirm === 'random'}
        title="Gerar aleatoriamente?"
        description="Todas as seções não bloqueadas serão sorteadas com uma nova semente, respeitando as regras da campanha. Use os cadeados para preservar seções."
        confirmLabel="Gerar"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          useCreationStore.getState().update((d) => randomizeDraft(d, newSeed()));
        }}
      />
      <ConfirmDialog
        open={confirm === 'restart'}
        title="Reiniciar a criação?"
        description="O rascunho atual será substituído pela configuração recomendada. Esta ação não pode ser desfeita."
        confirmLabel="Reiniciar"
        tone="danger"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          useCreationStore.getState().startNew({ presetId: 'recommended' });
          navigate('/nova-campanha/campanha');
        }}
      />
    </div>
  );
}
