import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import { CUSTOM_ACTION_MAX_LENGTH, validateCustomAction } from '@/engine/narrative/customAction';
import { cn } from '@/utils/cn';
import { Button } from '../ui/Button';

export interface CustomActionInputProps {
  /** Recebe o texto validado. Rejeitar a Promise exibe o estado de erro. */
  onSubmit: (text: string) => Promise<void>;
  disabled?: boolean;
  helpText?: string;
  maxLength?: number;
}

/**
 * Ação personalizada: textarea expansível, contador, envio com Ctrl/⌘+Enter,
 * estados de carregamento/erro e proteção contra envios duplicados.
 */
export function CustomActionInput({ onSubmit, disabled = false, helpText, maxLength = CUSTOM_ACTION_MAX_LENGTH }: CustomActionInputProps) {
  const id = useId();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Expansão automática até um limite; depois rola internamente.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [text]);

  const submit = async () => {
    if (inFlight.current || disabled) return; // proteção contra envio duplicado
    const result = validateCustomAction(text);
    if (!result.ok) {
      setStatus('error');
      setError(result.error);
      return;
    }
    inFlight.current = true;
    setStatus('submitting');
    setError(null);
    try {
      await onSubmit(result.text);
      setText('');
      setStatus('idle');
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Não foi possível enviar a ação.');
    } finally {
      inFlight.current = false;
    }
  };

  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void submit();
    }
  };

  const length = text.length;
  const over = length > maxLength;
  const submitting = status === 'submitting';

  return (
    <form onSubmit={onFormSubmit} className="rounded-ww border border-line bg-surface p-3 sm:p-4" aria-busy={submitting}>
      <label htmlFor={id} className="font-display text-sm uppercase tracking-[0.16em] text-accent">
        Ação personalizada
      </label>
      {helpText && (
        <p id={`${id}-help`} className="mt-1 text-sm text-ink-muted">
          {helpText}
        </p>
      )}
      <textarea
        ref={textareaRef}
        id={id}
        rows={3}
        value={text}
        disabled={disabled || submitting}
        aria-invalid={status === 'error' || over}
        aria-describedby={cn(helpText && `${id}-help`, `${id}-count`, error && `${id}-error`) || undefined}
        onChange={(e) => {
          setText(e.target.value);
          if (status === 'error') {
            setStatus('idle');
            setError(null);
          }
        }}
        onKeyDown={onKeyDown}
        placeholder="Descreva o que seu personagem faz, diz ou tenta…"
        className={cn(
          'mt-2 block w-full resize-none rounded-ww border bg-bg-secondary px-3 py-2 font-narrative text-ink placeholder:text-placeholder',
          'hover:border-ink-muted focus:border-accent disabled:opacity-disabled',
          status === 'error' || over ? 'border-danger' : 'border-line-control',
        )}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-count`} className={cn('text-xs tabular-nums', over ? 'text-danger' : 'text-ink-muted')} aria-live="polite">
          {length}/{maxLength} caracteres{over ? ' — limite excedido' : ''}
          <span className="hidden sm:inline"> · Ctrl+Enter para enviar</span>
        </p>
        <Button type="submit" variant="primary" size="sm" loading={submitting} loadingLabel="Enviando…" leftIcon={<Send aria-hidden className="size-4" />} disabled={disabled}>
          Enviar ação
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
