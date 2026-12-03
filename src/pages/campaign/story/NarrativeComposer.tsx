import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import { INPUT_MODE_INFO } from '@/data/narrative/labels';
import { CUSTOM_ACTION_MAX_LENGTH, validateCustomAction } from '@/engine/narrative/customAction';
import { loadNarrativeDraft, saveNarrativeDraft } from '@/services/storage/narrativeDraft';
import { INPUT_MODE_IDS, type InputMode } from '@/services/validation/narrativeSchemas';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

export interface NarrativeComposerProps {
  campaignId: string;
  busy: boolean;
  disabled?: string | null;
  /** Devolve `true` quando a ação foi confirmada (o rascunho é limpo); `false` preserva o texto. */
  onSubmit: (text: string, mode: InputMode) => Promise<boolean>;
}

/**
 * Ação livre da campanha real (§46, §147): modos automático/ação/fala/pedido ao mestre, rascunho
 * preservado por campanha, Ctrl+Enter, e o texto nunca se perde numa falha.
 */
export function NarrativeComposer({ campaignId, busy, disabled = null, onSubmit }: NarrativeComposerProps) {
  const id = useId();
  const [draft, setDraft] = useState(() => loadNarrativeDraft(campaignId));
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => saveNarrativeDraft(campaignId, draft), [campaignId, draft]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [draft.text]);

  const submit = async () => {
    if (inFlight.current || busy || disabled) return;
    const v = validateCustomAction(draft.text);
    if (!v.ok) {
      setError(v.error);
      return;
    }
    inFlight.current = true;
    setError(null);
    try {
      const ok = await onSubmit(v.text, draft.mode);
      if (ok) setDraft((d) => ({ ...d, text: '' }));
    } finally {
      inFlight.current = false;
    }
  };

  const onForm = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submit();
    }
  };
  const info = INPUT_MODE_INFO[draft.mode];
  const over = draft.text.length > CUSTOM_ACTION_MAX_LENGTH;

  return (
    <form onSubmit={onForm} className="rounded-ww border border-line bg-surface p-3 sm:p-4" aria-busy={busy}>
      <fieldset>
        <legend className="font-display text-sm uppercase tracking-[0.16em] text-accent">Ação personalizada</legend>
        <div role="radiogroup" aria-label="Tipo de entrada" className="mt-2 flex flex-wrap gap-1.5">
          {INPUT_MODE_IDS.map((m) => (
            <label
              key={m}
              className={cn(
                'cursor-pointer rounded-ww border px-2.5 py-1 font-ui text-sm',
                draft.mode === m ? 'border-accent bg-accent-fill text-on-accent' : 'border-line-control text-ink hover:border-accent',
              )}
            >
              <input type="radio" name={`${id}-mode`} value={m} checked={draft.mode === m} onChange={() => setDraft((d) => ({ ...d, mode: m }))} className="ww-sr-only" />
              {INPUT_MODE_INFO[m].label}
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={id} className="mt-3 block text-sm text-ink-secondary">
        {info.help}
      </label>
      <textarea
        ref={ref}
        id={id}
        rows={3}
        value={draft.text}
        disabled={busy || !!disabled}
        aria-invalid={!!error || over}
        aria-describedby={cn(`${id}-count`, error && `${id}-error`, disabled && `${id}-disabled`) || undefined}
        onChange={(e) => {
          setDraft((d) => ({ ...d, text: e.target.value }));
          if (error) setError(null);
        }}
        onKeyDown={onKey}
        placeholder={info.placeholder}
        className={cn(
          'mt-1 block w-full resize-none rounded-ww border bg-bg-secondary px-3 py-2 font-narrative text-ink placeholder:text-placeholder',
          'hover:border-ink-muted focus:border-accent disabled:opacity-disabled',
          error || over ? 'border-danger' : 'border-line-control',
        )}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-count`} className={cn('text-xs tabular-nums', over ? 'text-danger' : 'text-ink-muted')}>
          {draft.text.length}/{CUSTOM_ACTION_MAX_LENGTH} caracteres{over ? ' — limite excedido' : ''}
          <span className="hidden sm:inline"> · Ctrl+Enter para enviar · o rascunho fica salvo neste navegador</span>
        </p>
        <Button type="submit" variant="primary" size="sm" loading={busy} loadingLabel="Processando…" leftIcon={<Send aria-hidden className="size-4" />} disabled={!!disabled}>
          Enviar
        </Button>
      </div>
      {disabled && (
        <p id={`${id}-disabled`} className="mt-2 text-sm text-warning">
          {disabled}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
