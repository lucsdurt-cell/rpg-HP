import { useState } from 'react';
import { Archive, ArchiveRestore, ChevronDown, Copy, Download, FolderOpen, GitBranch, Pencil, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PromptDialog } from '@/components/ui/PromptDialog';
import type { CampaignCardView } from '@/engine/memory/presentation';
import { formatBytes } from '@/engine/memory/presentation';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';

export interface CampaignCardProps {
  card: CampaignCardView;
  active: boolean;
  onOpen: (id: string) => void;
  onRecover: (id: string) => void;
  onChanged: () => void;
}

type Dialog = 'rename' | 'duplicate' | 'delete' | null;

/** Cartão de campanha (§100): metadados resumidos + ações secundárias recolhidas. */
export function CampaignCard({ card, active, onOpen, onRecover, onChanged }: CampaignCardProps) {
  const notify = useUiStore((s) => s.notify);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [deleteInfo, setDeleteInfo] = useState<string | null>(null);
  const menuId = `acoes-${card.id}`;

  async function run(label: string, fn: () => Promise<unknown>, success?: string) {
    setBusy(true);
    try {
      await fn();
      if (success) notify({ title: label, message: success, tone: 'success' });
      setDialog(null);
      onChanged();
    } catch (e) {
      notify({ title: `${label}: falhou`, message: e instanceof Error ? e.message : 'Erro desconhecido.', tone: 'danger' });
    } finally {
      setBusy(false);
    }
  }

  async function askDelete() {
    setDialog('delete');
    setDeleteInfo(null);
    try {
      const f = await actions.footprint(card.id);
      setDeleteInfo(`Serão apagados: o estado atual, ${f.entries} registro(s) de memória e histórico, ${f.checkpoints} salvamento(s)/checkpoint(s)/backup(s) e ${f.attachments} anexo(s)${f.meta ? ` (≈ ${formatBytes(f.meta.sizeBytes)} só no estado)` : ''}.`);
    } catch {
      setDeleteInfo('Não foi possível contar os registros; a exclusão remove todos os dados desta campanha.');
    }
  }

  const facts: [string, string][] = [
    ['Personagem', card.protagonist],
    ['Data', card.date],
    ['Idade', card.age],
    ['Rank', card.rank],
    ['Último salvamento', card.lastSaved],
    ['Tempo de jogo', card.playTime],
  ];

  return (
    <Card role="group" className="flex min-w-0 flex-col gap-3" aria-labelledby={`camp-${card.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={`camp-${card.id}`} className="break-words font-display text-lg text-heading">
            {card.name}
          </h3>
          <p className="text-xs text-ink-muted">{card.era}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {active && <Badge tone="accent">Aberta</Badge>}
          {card.archived && <Badge tone="neutral" icon={<Archive aria-hidden className="size-3" />}>Arquivada</Badge>}
          <Badge tone={card.integrity.tone} title={card.integrity.summary}>
            {card.integrity.label}
          </Badge>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm min-[420px]:grid-cols-2">
        {facts.map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-wrap gap-x-1.5">
            <dt className="shrink-0 text-ink-muted">{k}:</dt>
            <dd className="min-w-0 break-words text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {card.branchOf && (
        <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <GitBranch aria-hidden className="size-3.5" /> {card.branchOf}
        </p>
      )}
      {card.damaged && <p className="text-sm text-danger">{card.integrity.summary || 'Problemas de integridade detectados.'}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {card.damaged ? (
          <Button size="sm" variant="primary" leftIcon={<Wrench aria-hidden className="size-4" />} onClick={() => onRecover(card.id)} aria-label={`Recuperar ${card.name}`}>
            Recuperar
          </Button>
        ) : (
          <Button size="sm" variant="primary" leftIcon={<FolderOpen aria-hidden className="size-4" />} disabled={card.archived} onClick={() => onOpen(card.id)} aria-label={`Abrir ${card.name}`}>
            Abrir
          </Button>
        )}
        <Button size="sm" variant="ghost" aria-expanded={menuOpen} aria-controls={menuId} rightIcon={<ChevronDown aria-hidden className="size-4" />} onClick={() => setMenuOpen((v) => !v)}>
          Mais ações
        </Button>
      </div>
      {card.archived && !card.damaged && <p className="text-xs text-ink-muted">Campanhas arquivadas ficam fora da lista principal e não podem ser jogadas até serem desarquivadas.</p>}
      {menuOpen && (
        <ul id={menuId} aria-label={`Ações de ${card.name}`} className="grid grid-cols-1 gap-1.5 border-t border-line pt-3 min-[420px]:grid-cols-2">
          <li><Button size="sm" variant="secondary" fullWidth leftIcon={<Pencil aria-hidden className="size-4" />} onClick={() => setDialog('rename')}>Renomear</Button></li>
          <li><Button size="sm" variant="secondary" fullWidth leftIcon={<Copy aria-hidden className="size-4" />} onClick={() => setDialog('duplicate')}>Duplicar</Button></li>
          <li>
            <Button size="sm" variant="secondary" fullWidth leftIcon={<Download aria-hidden className="size-4" />} disabled={busy}
              onClick={() => void run('Exportar', () => actions.exportToFile(card.id, { includeCheckpoints: true, includeAttachments: true, compress: true }), 'Arquivo gerado. Se o download não começar, o navegador pode estar bloqueando downloads nesta página.')}>
              Exportar
            </Button>
          </li>
          <li>
            <Button size="sm" variant="secondary" fullWidth leftIcon={<ShieldCheck aria-hidden className="size-4" />} disabled={busy}
              onClick={() => void run('Verificação de integridade', async () => {
                const r = await actions.validate(card.id);
                notify({ title: 'Verificação concluída', message: r.problems.length ? `${r.problems.length} problema(s): ${r.problems[0]!.message}` : 'Nenhum problema encontrado.', tone: r.status === 'damaged' ? 'danger' : r.problems.length ? 'warning' : 'success' });
              })}>
              Verificar integridade
            </Button>
          </li>
          <li>
            {card.archived ? (
              <Button size="sm" variant="secondary" fullWidth leftIcon={<ArchiveRestore aria-hidden className="size-4" />} onClick={() => void run('Desarquivar', () => actions.setArchived(card.id, false), 'Campanha de volta à lista ativa.')}>Desarquivar</Button>
            ) : (
              <Button size="sm" variant="secondary" fullWidth leftIcon={<Archive aria-hidden className="size-4" />} onClick={() => void run('Arquivar', () => actions.setArchived(card.id, true), 'Campanha arquivada (somente leitura).')}>Arquivar</Button>
            )}
          </li>
          <li><Button size="sm" variant="danger" fullWidth leftIcon={<Trash2 aria-hidden className="size-4" />} onClick={() => void askDelete()}>Excluir</Button></li>
        </ul>
      )}

      <PromptDialog open={dialog === 'rename'} title="Renomear campanha" label="Nome da campanha" initialValue={card.name} confirmLabel="Renomear" busy={busy}
        onCancel={() => setDialog(null)} onConfirm={(name) => void run('Renomear', () => actions.rename(card.id, name), 'Nome atualizado.')} />
      <PromptDialog open={dialog === 'duplicate'} title="Duplicar campanha" description="A cópia é uma trajetória independente: o que acontecer em uma não afeta a outra."
        label="Nome da cópia" initialValue={`${card.name} (cópia)`} confirmLabel="Duplicar" busy={busy}
        onCancel={() => setDialog(null)} onConfirm={(name) => void run('Duplicar', () => actions.duplicate(card.id, name), 'Cópia criada.')} />
      <ConfirmDialog open={dialog === 'delete'} tone="danger" title={`Excluir "${card.name}"?`} confirmLabel="Excluir definitivamente"
        description={
          <span className="flex flex-col gap-2">
            <span>Esta ação não pode ser desfeita. {deleteInfo ?? 'Contando registros…'}</span>
            <span>Se quiser guardar uma cópia, cancele e use “Exportar” antes.</span>
          </span>
        }
        onCancel={() => setDialog(null)} onConfirm={() => void run('Excluir', () => actions.remove(card.id), 'Campanha excluída.')} />
    </Card>
  );
}
