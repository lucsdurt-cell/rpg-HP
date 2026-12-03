import { useState } from 'react';
import { GitBranch, Pencil, Pin, PinOff, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PromptDialog } from '@/components/ui/PromptDialog';
import { restoreNotice, type CheckpointView } from '@/engine/memory/presentation';
import * as actions from '@/services/persistence/actions';
import type { CampaignMeta } from '@/services/validation/persistenceSchemas';
import { useUiStore } from '@/stores/uiStore';

export interface CheckpointListProps {
  campaignId: string;
  meta: CampaignMeta;
  items: CheckpointView[];
  readOnly: string | null;
  emptyTitle: string;
  emptyText: string;
  onChanged: () => void;
  onBranched: (id: string) => void;
}

type Dlg = { kind: 'restore' | 'delete' | 'rename' | 'branch'; cp: CheckpointView } | null;

/** Lista de salvamentos/checkpoints/backups com ações e confirmações (§102). */
export function CheckpointList({ campaignId, meta, items, readOnly, emptyTitle, emptyText, onChanged, onBranched }: CheckpointListProps) {
  const notify = useUiStore((s) => s.notify);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [busy, setBusy] = useState(false);
  const notice = restoreNotice(meta, true);

  async function run(label: string, fn: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try {
      await fn();
      if (ok) notify({ title: label, message: ok, tone: 'success' });
      setDlg(null);
      onChanged();
    } catch (e) {
      notify({ title: `${label}: falhou`, message: e instanceof Error ? e.message : 'Erro desconhecido.', tone: 'danger' });
    } finally {
      setBusy(false);
    }
  }

  if (items.length === 0) return <EmptyState compact title={emptyTitle} description={emptyText} />;
  return (
    <>
      <ul className="flex flex-col gap-2">
        {items.map((cp) => (
          <li key={cp.id} className="flex flex-col gap-2 rounded-ww border border-line bg-surface p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-medium text-ink">{cp.name}</p>
                <p className="text-xs text-ink-muted">
                  {cp.kindLabel} · mundo: {cp.world} · salvo em {cp.created}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cp.pinned && <Badge tone="accent" icon={<Pin aria-hidden className="size-3" />}>Fixado</Badge>}
                {cp.backup && <Badge tone="neutral">Backup</Badge>}
              </div>
            </div>
            {cp.description && <p className="break-words text-sm text-ink-secondary">{cp.description}</p>}
            <p className="text-xs text-ink-muted">
              {cp.details} · {cp.size} · {cp.version}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="secondary" leftIcon={<RotateCcw aria-hidden className="size-4" />} disabled={!!readOnly || busy || !notice.allowed} title={!notice.allowed ? notice.text : readOnly ?? undefined} onClick={() => setDlg({ kind: 'restore', cp })}>
                Restaurar
              </Button>
              <Button size="sm" variant="ghost" leftIcon={<Pencil aria-hidden className="size-4" />} disabled={busy} onClick={() => setDlg({ kind: 'rename', cp })}>
                Renomear
              </Button>
              <Button size="sm" variant="ghost" leftIcon={cp.pinned ? <PinOff aria-hidden className="size-4" /> : <Pin aria-hidden className="size-4" />} disabled={busy}
                onClick={() => void run(cp.pinned ? 'Desafixar' : 'Fixar', () => actions.updateCheckpoint(campaignId, cp.id, { pinned: !cp.pinned }))}>
                {cp.pinned ? 'Desafixar' : 'Fixar'}
              </Button>
              <Button size="sm" variant="ghost" leftIcon={<GitBranch aria-hidden className="size-4" />} disabled={busy || !meta.policy.branches} title={!meta.policy.branches ? 'As regras desta campanha não permitem ramificações.' : undefined} onClick={() => setDlg({ kind: 'branch', cp })}>
                Criar ramificação
              </Button>
              <Button size="sm" variant="ghost" leftIcon={<ShieldCheck aria-hidden className="size-4" />} disabled={busy}
                onClick={() => void run('Verificação', async () => {
                  const r = await actions.verifyCheckpoint(campaignId, cp.id);
                  notify({ title: r.ok ? 'Checkpoint íntegro' : 'Checkpoint inválido', message: r.message, tone: r.ok ? 'success' : 'danger' });
                })}>
                Verificar
              </Button>
              <Button size="sm" variant="danger" leftIcon={<Trash2 aria-hidden className="size-4" />} disabled={busy || cp.pinned} title={cp.pinned ? 'Desafixe antes de excluir.' : undefined} onClick={() => setDlg({ kind: 'delete', cp })}>
                Excluir
              </Button>
            </div>
            {cp.pinned && <p className="text-xs text-ink-muted">Fixados nunca são removidos automaticamente; desafixe para poder excluir.</p>}
          </li>
        ))}
      </ul>
      {!notice.allowed && <p className="mt-2 text-sm text-warning">{notice.text}</p>}

      <ConfirmDialog
        open={dlg?.kind === 'restore'}
        title={`Restaurar "${dlg?.cp.name ?? ''}"?`}
        confirmLabel="Restaurar"
        description={`A campanha volta a ${dlg?.cp.world ?? ''}. Tudo o que aconteceu depois deixa de valer nesta trajetória (um backup do estado atual é criado antes). ${notice.text}`}
        onCancel={() => setDlg(null)}
        onConfirm={() => dlg && void run('Restauração', () => actions.restore(campaignId, dlg.cp.id, true), 'A campanha voltou ao ponto escolhido.')}
      />
      <ConfirmDialog
        open={dlg?.kind === 'delete'}
        tone="danger"
        title={`Excluir "${dlg?.cp.name ?? ''}"?`}
        confirmLabel="Excluir"
        description="O ponto de salvamento é apagado definitivamente. O estado atual da campanha não muda."
        onCancel={() => setDlg(null)}
        onConfirm={() => dlg && void run('Exclusão', () => actions.deleteCheckpoint(campaignId, dlg.cp.id), 'Ponto excluído.')}
      />
      <PromptDialog
        open={dlg?.kind === 'rename'}
        title="Renomear ponto de salvamento"
        label="Nome"
        initialValue={dlg?.cp.name ?? ''}
        secondary={{ label: 'Descrição', maxLength: 600, initialValue: dlg?.cp.description ?? '' }}
        confirmLabel="Salvar"
        busy={busy}
        onCancel={() => setDlg(null)}
        onConfirm={(name, description) => dlg && void run('Renomear', () => actions.updateCheckpoint(campaignId, dlg.cp.id, { name, description }))}
      />
      <PromptDialog
        open={dlg?.kind === 'branch'}
        title="Criar ramificação"
        description="Cria uma nova campanha independente a partir deste ponto. A campanha atual não muda."
        label="Nome da nova trajetória"
        initialValue={`${meta.name} — ${dlg?.cp.name ?? ''}`.slice(0, 120)}
        confirmLabel="Criar"
        busy={busy}
        onCancel={() => setDlg(null)}
        onConfirm={(name) =>
          dlg &&
          void run('Ramificação', async () => {
            const m = await actions.branch(campaignId, dlg.cp.id, name);
            onBranched(m.id);
          }, 'Nova trajetória criada. Ela aparece em Campanhas.')
        }
      />
    </>
  );
}
