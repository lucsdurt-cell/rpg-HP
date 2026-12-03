import { useState } from 'react';
import { Dices, FilePlus2, History, Sparkles, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MenuLayout } from '@/components/layout/MenuLayout';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CHARACTER_PRESETS } from '@/data/creation/characterPresets';
import { MODE_INFO, STEP_INFO } from '@/data/creation/options';
import { loadDraft } from '@/services/storage/draftStorage';
import { useCreationStore } from '@/stores/creationStore';

type Pending = { presetId?: string; random?: boolean } | null;

/** Início da criação: recuperar rascunho, configuração recomendada, predefinições ou aleatório. */
export function NewCampaignPage() {
  const navigate = useNavigate();
  const startNew = useCreationStore((s) => s.startNew);
  const resumeSaved = useCreationStore((s) => s.resumeSaved);
  const discard = useCreationStore((s) => s.discard);
  const [saved, setSaved] = useState(() => loadDraft());
  const [pending, setPending] = useState<Pending>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const begin = (opts: NonNullable<Pending>) => {
    const draft = startNew(opts);
    setSaved({ status: 'none' });
    navigate(`/nova-campanha/${draft.step}`);
  };
  const request = (opts: NonNullable<Pending>) => (saved.status === 'ok' ? setPending(opts) : begin(opts));

  return (
    <MenuLayout eyebrow="Nova campanha" title="Criação de personagem" width="lg"
      description="Configure a campanha e crie seu protagonista em 10 seções. Campos opcionais podem ficar em branco; o rascunho é salvo automaticamente neste navegador.">
      {saved.status === 'ok' && (
        <Card framed className="mb-6 flex flex-col gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg text-ink"><History aria-hidden className="size-5 text-accent" /> Rascunho encontrado</h2>
          <p className="text-sm text-ink-muted">
            {[saved.draft.identity.firstName, saved.draft.identity.lastName].filter(Boolean).join(' ') || 'Personagem sem nome'} ·{' '}
            {MODE_INFO[saved.draft.campaign.modeId].label} · última seção: {STEP_INFO[saved.draft.step].label}
            {saved.savedAt && <> · salvo em {new Date(saved.savedAt).toLocaleString('pt-BR')}</>}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => resumeSaved() && navigate(`/nova-campanha/${saved.draft.step}`)}>Continuar rascunho</Button>
            <Button variant="ghost" leftIcon={<Trash2 aria-hidden className="size-4" />} onClick={() => setConfirmDiscard(true)}>Descartar rascunho</Button>
          </div>
        </Card>
      )}
      {saved.status === 'invalid' && (
        <p role="status" className="mb-6 rounded-ww border border-danger/60 bg-danger/10 px-3 py-2 text-sm text-ink">
          Havia um rascunho salvo, mas ele está corrompido ou em formato incompatível e não pôde ser recuperado. Iniciar uma nova criação o substituirá.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Button variant="primary" leftIcon={<Sparkles aria-hidden className="size-4" />} onClick={() => request({ presetId: 'recommended' })}>
          Configuração recomendada
        </Button>
        <Button variant="secondary" leftIcon={<Dices aria-hidden className="size-4" />} onClick={() => request({ random: true })}>
          Gerar aleatoriamente
        </Button>
        <Button variant="secondary" leftIcon={<FilePlus2 aria-hidden className="size-4" />} onClick={() => request({ presetId: 'zero-to-unlimited' })}>
          Do zero ao ilimitado
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink-muted">Recomendado: modo canônico, época de Harry Potter, 11 anos em julho de 1991, perto de receber a carta.</p>

      <h2 className="mt-8 font-display text-sm uppercase tracking-[0.2em] text-accent">Predefinições de personagem</h2>
      <p className="mb-3 mt-1 text-xs text-ink-muted">Pontos de partida editáveis: tudo pode ser alterado depois.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {CHARACTER_PRESETS.filter((p) => p.id !== 'recommended').map((p) => (
          <li key={p.id}>
            <Card interactive className="flex h-full flex-col gap-2">
              <h3 className="font-literary text-lg text-ink">{p.label}</h3>
              <p className="flex-1 text-sm text-ink-muted">{p.description}</p>
              <p className="text-xs text-ink-muted">Modo: {MODE_INFO[p.modeId].label}</p>
              <Button size="sm" onClick={() => request({ presetId: p.id })} aria-label={`Começar com ${p.label}`}>Começar</Button>
            </Card>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={pending !== null}
        title="Substituir rascunho?"
        description="Já existe um rascunho salvo. Iniciar uma nova criação o substituirá definitivamente."
        confirmLabel="Substituir"
        tone="danger"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const opts = pending ?? {};
          setPending(null);
          begin(opts);
        }}
      />
      <ConfirmDialog
        open={confirmDiscard}
        title="Descartar rascunho?"
        description="O rascunho salvo será apagado. Esta ação não pode ser desfeita."
        confirmLabel="Descartar"
        tone="danger"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          discard();
          setSaved({ status: 'none' });
          setConfirmDiscard(false);
        }}
      />
    </MenuLayout>
  );
}
