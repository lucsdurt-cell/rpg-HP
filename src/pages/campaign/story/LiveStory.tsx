import { useMemo, useRef, useState } from 'react';
import { BookCheck, BookOpen, CalendarDays, Clock, Forward, Glasses, MapPin, NotebookPen, ScrollText, Shuffle, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { useCampaignStore, type NarrativeOp, type NarrativeOutcome } from '@/stores/campaignStore';
import { storyView } from '@/engine/narrative/presentation';
import { choiceIndexFromText } from '@/engine/narrative/choices';
import { isContinueCommand } from '@/engine/narrative/commandWords';
import { ChoiceList } from '@/components/narrative/ChoiceList';
import { NarrativeChapter } from '@/components/narrative/NarrativeChapter';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Chapter } from '@/types/domain';
import type { InputMode } from '@/services/validation/narrativeSchemas';
import { newOpId } from '@/pages/records/opId';
import { NarrativeComposer } from './NarrativeComposer';
import { StoryBlocks } from './StoryBlocks';
import { StoryTurn } from './StoryTurn';
import { ChapterBook } from './ChapterBook';
import { useUiStore } from '@/stores/uiStore';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * História da campanha real (etapa 6). Só exibe o view model e dispara intenções: toda regra
 * está no motor narrativo; toda gravação passa pela loja da campanha.
 */
export function LiveStory({ intro }: { intro: Chapter }) {
  const campaign = useCampaignStore((s) => s.campaign);
  const readOnly = useCampaignStore((s) => s.readOnlyReason);
  const advancing = useCampaignStore((s) => !!s.advanceUi?.running);
  const narrate = useCampaignStore((s) => s.narrate);
  const stream = useCampaignStore((s) => s.storyStream);
  const cancelStoryText = useCampaignStore((s) => s.cancelStoryText);
  const readingMode = useUiStore((s) => s.readingMode);
  const setReadingMode = useUiStore((s) => s.setReadingMode);
  const hideMechanics = useSettingsStore((s) => s.preferences.readingHideMechanics) && readingMode;
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  // Reenvio após falha de gravação reaproveita o mesmo id (nada é duplicado, §111).
  const pending = useRef<{ key: string; id: string } | null>(null);
  const view = useMemo(() => (campaign ? storyView(campaign) : null), [campaign]);

  const run = async (op: NarrativeOp): Promise<NarrativeOutcome> => {
    setBusy(true);
    setStatus(null);
    try {
      const r = await narrate(op);
      setStatus({ ok: r.ok, text: r.message });
      return r;
    } finally {
      setBusy(false);
    }
  };

  const act = async (key: string, input: { mode: InputMode; text: string; choiceId: string | null }) => {
    const id = pending.current?.key === key ? pending.current.id : newOpId('act');
    pending.current = { key, id };
    const r = await run({ kind: 'turn', input: { id, ...input, stateRevision: view?.stateRevision } });
    if (r.ok || r.code !== 'save-failed') pending.current = null;
    return r.ok;
  };

  /** "Próximo": a história segue até o próximo ponto relevante (nunca escolhe pelo jogador). */
  const continueStory = async () => {
    const key = `continue:${view?.stateRevision ?? 0}`;
    const id = pending.current?.key === key ? pending.current.id : newOpId('pas');
    pending.current = { key, id };
    const r = await run({ kind: 'continue', id });
    if (r.ok || r.code !== 'save-failed') pending.current = null;
    return r.ok;
  };

  const disabled = readOnly ?? (advancing ? 'Aguarde o fim do avanço do tempo.' : null);

  if (!campaign) return null;
  if (!view) {
    return (
      <NarrativeChapter
        chapter={intro}
        footer={
          <section aria-labelledby="start-title" className="flex flex-col items-center gap-3 text-center">
            <h2 id="start-title" className="font-display text-sm uppercase tracking-[0.24em] text-accent">
              Começar a história
            </h2>
            <p className="max-w-prose text-sm text-ink-secondary">
              O mestre local abre a primeira cena a partir da sua ficha, do cenário inicial e da data atual do mundo. Nada é decidido por você.
            </p>
            <Button variant="primary" loading={busy} loadingLabel="Abrindo a primeira cena…" disabled={!!disabled} leftIcon={<Sparkles aria-hidden className="size-4" />} onClick={() => void run({ kind: 'start' })}>
              Começar a história
            </Button>
            <Link to="ficha" className={buttonClasses('secondary')}>
              <ScrollText aria-hidden className="size-4" /> Ver ficha de personagem
            </Link>
            {disabled && <p className="text-sm text-warning">{disabled}</p>}
            {status && !status.ok && (
              <p role="alert" className="text-sm text-danger">
                {status.text}
              </p>
            )}
          </section>
        }
      />
    );
  }

  return (
    <article aria-labelledby="scene-title" className="mx-auto w-full max-w-[var(--ww-reading-max)]">
      <header className="mb-6 text-center">
        <p className="font-display text-xs uppercase tracking-[0.3em] text-accent">{view.chapterLabel}</p>
        <p className="mt-1 font-literary text-base italic text-ink-secondary">{view.chapterTitle}</p>
        <h1 id="scene-title" className="mt-2 font-display text-2xl leading-tight text-ink text-balance sm:text-3xl">
          {view.sceneTitle}
        </h1>
        {!hideMechanics && (
        <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-ink-secondary" aria-label="Contexto da cena">
          <li>
            <Badge>{view.sceneKind}</Badge>
          </li>
          <li className="flex items-center gap-1.5">
            <MapPin aria-hidden className="size-4 text-accent" />
            <span className="ww-sr-only">Local: </span>
            {view.location}
          </li>
          <li className="flex items-center gap-1.5">
            <CalendarDays aria-hidden className="size-4 text-accent" />
            <span className="ww-sr-only">Quando: </span>
            {view.when}
          </li>
          {view.present.length > 0 && (
            <li className="flex items-center gap-1.5">
              <Users aria-hidden className="size-4 text-accent" />
              <span className="ww-sr-only">Presentes: </span>
              {view.present.map((p) => `${p.name} (${p.role})`).join(', ')}
            </li>
          )}
        </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" variant={readingMode ? 'primary' : 'secondary'} aria-pressed={readingMode} leftIcon={<Glasses aria-hidden className="size-4" />} onClick={() => setReadingMode(!readingMode)}>
            {readingMode ? 'Sair do modo leitura' : 'Modo leitura'}
          </Button>
        </div>
        {readingMode && (
          <nav aria-label="Atalhos do modo leitura" className="mt-3 flex flex-wrap justify-center gap-2">
            <Link to="ficha" className={buttonClasses('ghost', 'sm')}>
              <ScrollText aria-hidden className="size-4" /> Ficha
            </Link>
            <Link to="calendario" className={buttonClasses('ghost', 'sm')}>
              <CalendarDays aria-hidden className="size-4" /> Calendário
            </Link>
            <Link to="diario" className={buttonClasses('ghost', 'sm')}>
              <NotebookPen aria-hidden className="size-4" /> Diário
            </Link>
          </nav>
        )}
      </header>

      {view.mode === 'chapters' && view.book.length > 0 ? (
        <section aria-label="Texto do capítulo">
          <ChapterBook scenes={view.book} hideTimes={hideMechanics} />
          {view.pendingDecision === null && view.turns.length === 0 && <p className="my-4 font-narrative italic text-ink-secondary">{view.situation}</p>}
        </section>
      ) : (
        <section aria-label="Abertura da cena">
          <StoryBlocks blocks={view.opening} />
          <p className="my-4 font-narrative italic text-ink-secondary">{view.situation}</p>
        </section>
      )}

      {view.olderCount > 0 && <p className="text-center text-xs text-ink-muted">{view.olderCount} ações anteriores desta cena estão no corpo do capítulo.</p>}
      <section aria-label="Ações desta cena" className="flex flex-col gap-4">
        {view.turns.map((t) => (
          <StoryTurn key={t.id} turn={hideMechanics ? { ...t, report: [] } : t} reportOpen={view.reportsOpen} busy={busy || !!disabled} onRegenerate={(id) => void run({ kind: 'regenerate', interactionId: id })} />
        ))}
      </section>

      <div aria-live="polite" role="status" className="my-4 min-h-6">
        {busy && (
          <p className="flex items-center gap-2 text-sm text-ink-secondary">
            <Clock aria-hidden className="size-4" /> O mestre está resolvendo a ação…
          </p>
        )}
        {!busy && status && <p className={status.ok ? 'text-sm text-ink-secondary' : 'text-sm text-danger'}>{status.text}</p>}
      </div>

      {stream && (
        <section aria-label="Texto sendo escrito pelo modelo local" className="mb-4 rounded-ww border border-line-control px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-secondary">
              Modelo local escrevendo {stream.title ? `“${stream.title}”` : 'a passagem'} ({stream.index} de {stream.total})…
            </p>
            <Button size="sm" onClick={cancelStoryText}>
              Parar
            </Button>
          </div>
          {stream.text && <p className="mt-2 whitespace-pre-line font-narrative text-ink">{stream.text}</p>}
          <p className="mt-2 text-xs text-ink-muted">O que aconteceu já foi decidido pelo motor; o modelo só reescreve o texto. Se ele falhar, o texto do narrador local continua.</p>
        </section>
      )}

      {view.pendingDecision && <p className="mb-4 rounded-ww border border-warning px-3 py-2 text-sm text-warning">Decisão pendente: {view.pendingDecision}</p>}

      <section aria-labelledby="choices-title" className="flex flex-col gap-5">
        <h2 id="choices-title" className="text-center font-display text-sm uppercase tracking-[0.24em] text-accent">
          O que você faz?
        </h2>
        <ChoiceList choices={view.choices} busy={busy || !!disabled} onChoose={(c) => void act(`choice:${c.id}`, { mode: 'action', text: '', choiceId: c.id })} />
        <div className="flex flex-wrap justify-center gap-2">
          {!view.pendingDecision && (
            <Button size="sm" variant="primary" disabled={busy || !!disabled} leftIcon={<BookOpen aria-hidden className="size-4" />} onClick={() => void continueStory()}>
              Continuar a história
            </Button>
          )}
          <Button size="sm" disabled={busy || !!disabled || !!view.pendingDecision} leftIcon={<Shuffle aria-hidden className="size-4" />} onClick={() => void run({ kind: 'other-options' })}>
            Outras opções
          </Button>
          <Button size="sm" disabled={busy || !!disabled || !!view.pendingDecision} leftIcon={<Forward aria-hidden className="size-4" />} onClick={() => void run({ kind: 'next-scene' })}>
            Próxima cena
          </Button>
          <Button size="sm" disabled={busy || !!disabled || !!view.finishBlocked} title={view.finishBlocked ?? undefined} leftIcon={<BookCheck aria-hidden className="size-4" />} onClick={() => setConfirmFinish(true)}>
            Concluir capítulo
          </Button>
        </div>
        {view.finishBlocked && <p className="text-center text-xs text-ink-muted">Concluir capítulo: {view.finishBlocked}</p>}
        <NarrativeComposer campaignId={campaign.id} busy={busy} disabled={disabled} onSubmit={(text, mode) => {
            // "Próximo", "Continue", "Prossiga"… continuam a história (7.2 §37).
            if (isContinueCommand(text)) return continueStory();
            // Digitar só o número de uma escolha ("3") equivale a escolhê-la.
            const idx = choiceIndexFromText(text, view.choices.length);
            const picked = idx === null ? null : view.choices[idx];
            if (picked?.available) return act(`choice:${picked.id}`, { mode: 'action', text: '', choiceId: picked.id });
            return act(`text:${mode}:${text}`, { mode, text, choiceId: null });
          }} />
        <p className="text-center text-xs text-ink-muted">Narrador local (sem IA externa). O motor decide os resultados; o texto só os descreve.</p>
      </section>

      <ConfirmDialog
        open={confirmFinish}
        title="Concluir capítulo"
        description="O capítulo será guardado nas Memórias com o texto integral, e a história segue num capítulo novo. Nada do que aconteceu é apagado."
        confirmLabel="Concluir"
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => {
          setConfirmFinish(false);
          void run({ kind: 'finish-chapter' });
        }}
      />
    </article>
  );
}
