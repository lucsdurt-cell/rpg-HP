import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PromptDialog } from '@/components/ui/PromptDialog';
import { Select } from '@/components/ui/Select';
import type { ProtagonistContext } from '@/engine/npc/simulate';
import { npcSheet, tellableKnowledge } from '@/engine/npc/view';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { InteractionKind, SocialState } from '@/services/validation/socialSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

const ACTIONS: Array<{ kind: InteractionKind; label: string }> = [
  { kind: 'chat', label: 'Conversar' },
  { kind: 'study-together', label: 'Estudar junto' },
  { kind: 'play', label: 'Fazer algo divertido junto' },
  { kind: 'joke', label: 'Contar uma piada' },
  { kind: 'help', label: 'Oferecer ajuda' },
  { kind: 'deep-talk', label: 'Ter uma conversa séria' },
  { kind: 'compete', label: 'Desafiar para uma disputa' },
  { kind: 'tease', label: 'Provocar' },
  { kind: 'argue', label: 'Discutir' },
  { kind: 'apologize', label: 'Pedir desculpas' },
];

let seq = 0;
const opId = (kind: string) => `soc-ui:${kind}:${Date.now().toString(36)}:${(seq += 1)}`;

/** Ficha de uma pessoa: o que o protagonista percebe dela e o que pode fazer agora. */
export function NpcSheetPanel({ campaign, social, self, now, npcId, onBack }: { campaign: CampaignRecord; social: SocialState; self: ProtagonistContext; now: number; npcId: string; onBack: () => void }) {
  const dispatch = useCampaignStore((s) => s.dispatchSocial);
  const readOnly = useCampaignStore((s) => !!s.readOnlyReason);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [promiseOpen, setPromiseOpen] = useState(false);
  const known = useMemo(() => tellableKnowledge(campaign.state.history ?? null, self.id), [campaign.state.history, self.id]);
  const [tellKey, setTellKey] = useState<string>('');
  const sheet = useMemo(() => npcSheet(social, npcId, self, now, campaign.state.history ?? null), [social, npcId, self, now, campaign.state.history]);
  if (!sheet) {
    return (
      <div className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft aria-hidden className="size-4" /> Voltar</Button>
        <p className="text-ink">Pessoa não encontrada.</p>
      </div>
    );
  }
  async function run(cmd: Record<string, unknown>) {
    setBusy(true);
    const r = await dispatch({ at: now, npcId, ...cmd });
    setBusy(false);
    setMessage(r.message);
  }
  const off = readOnly || busy;
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft aria-hidden className="size-4" /> Voltar à lista</Button>
      </div>
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl text-heading">{sheet.name}</h2>
          {sheet.generated && <Badge tone="mystic">Pessoa gerada (não canônica)</Badge>}
          {sheet.derivedProfile && !sheet.generated && <Badge>Perfil básico estimado</Badge>}
        </div>
        <p className="text-sm text-ink-secondary">
          {[sheet.role, sheet.house, sheet.age !== null ? `${sheet.age} anos` : null, sheet.schoolYear ? `${sheet.schoolYear}º ano` : null].filter(Boolean).join(' · ')}
        </p>
        {sheet.summary && <p className="text-sm text-ink">{sheet.summary}</p>}
      </header>

      <section aria-labelledby="npc-rel" className="flex flex-col gap-2">
        <h3 id="npc-rel" className="font-display text-heading">Vocês dois</h3>
        <div className="flex flex-wrap gap-1">
          {sheet.categories.map((c) => <Badge key={c}>{c}</Badge>)}
        </div>
        <p className="text-sm text-ink">Atitude com você: {sheet.attitude}</p>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
          {sheet.dims.map((d) => (
            <div key={d.id} className="flex justify-between gap-2 border-b border-line py-1">
              <dt className="text-ink-secondary">{d.label}</dt>
              <dd className="text-ink">{d.band}{d.value !== null ? ` (${d.value})` : ''}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-ink-muted">Como {sheet.name.split(' ')[0]} vê você, em faixas. Os números só aparecem se você ligar essa opção na Configuração.</p>
      </section>

      {(sheet.emotion || sheet.doing || sheet.traits.length > 0) && (
        <section aria-labelledby="npc-now" className="flex flex-col gap-2">
          <h3 id="npc-now" className="font-display text-heading">O que você percebe</h3>
          {sheet.doing && <p className="text-sm text-ink">Visto por último: {sheet.doing}</p>}
          {sheet.why && <p className="text-sm text-ink-secondary">Por quê (conhecimento privado): {sheet.why}</p>}
          {sheet.emotion && <p className="text-sm text-ink">Parece estar com {sheet.emotion}.</p>}
          {sheet.traits.length > 0 && (
            <p className="text-sm text-ink">
              Jeito de ser (estimativa do sistema):{' '}
              {sheet.traits.map((t) => `${t.high ? 'muita' : 'pouca'} ${t.label.toLowerCase()}${t.value !== null ? ` (${t.value})` : ''}`).join(', ')}.
            </p>
          )}
        </section>
      )}

      {sheet.goals.length > 0 && (
        <section aria-labelledby="npc-goals" className="flex flex-col gap-2">
          <h3 id="npc-goals" className="font-display text-heading">Objetivos conhecidos</h3>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {sheet.goals.map((g) => (
              <li key={g.label} className="flex flex-wrap items-center gap-2">
                {g.label} <Badge>{g.status}</Badge> {g.visibility === 'private' && <Badge tone="mystic">privado</Badge>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sheet.attributes.length > 0 && (
        <section aria-labelledby="npc-attr" className="flex flex-col gap-2">
          <h3 id="npc-attr" className="font-display text-heading">Atributos (estimativa do sistema)</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
            {sheet.attributes.map((a) => (
              <div key={a.label} className="flex justify-between gap-2 border-b border-line py-1">
                <dt className="text-ink-secondary">{a.label}</dt>
                <dd className="text-ink">{a.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {(sheet.memoriesAboutYou.length > 0 || sheet.beliefs.length > 0 || sheet.needs.length > 0) && (
        <section aria-labelledby="npc-private" className="flex flex-col gap-2">
          <h3 id="npc-private" className="font-display text-heading">Conhecimento privado (opção de depuração)</h3>
          {sheet.memoriesAboutYou.map((m) => <p key={m.when + m.text} className="text-sm text-ink">{m.when}: {m.text}</p>)}
          {sheet.beliefs.map((b) => <p key={b.key} className="text-sm text-ink">Sabe ({b.level}): {b.key}</p>)}
          {sheet.needs.length > 0 && <p className="text-sm text-ink">Precisa de: {sheet.needs.map((n) => n.label.toLowerCase()).join(', ')}.</p>}
        </section>
      )}

      <section aria-labelledby="npc-actions" className="flex flex-col gap-3">
        <h3 id="npc-actions" className="font-display text-heading">Fazer algo agora</h3>
        <p className="text-xs text-ink-muted">Cada ação acontece no momento atual da campanha, sem passar o tempo. A reação vem do jeito de ser de {sheet.name.split(' ')[0]}: repetir a mesma coisa rende cada vez menos.</p>
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map((a) => (
            <Button key={a.kind} size="sm" variant={a.kind === 'argue' || a.kind === 'tease' ? 'ghost' : 'secondary'} disabled={off} onClick={() => void run({ type: 'interact', operationId: opId(a.kind), kind: a.kind })}>
              {a.label}
            </Button>
          ))}
          <Button size="sm" variant="secondary" disabled={off} onClick={() => setPromiseOpen(true)}>Fazer uma promessa</Button>
          <Button size="sm" variant="secondary" disabled={off} onClick={() => void run({ type: 'ask-out', operationId: opId('ask-out') })}>Convidar para sair</Button>
        </div>
        {known.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Select
              label="Contar algo que você sabe"
              value={tellKey}
              options={[{ value: '', label: 'Escolha um assunto' }, ...known.map((k) => ({ value: k.key, label: k.label }))]}
              onChange={setTellKey}
              className="sm:flex-1"
            />
            <Button size="sm" variant="secondary" disabled={off || !tellKey} onClick={() => void run({ type: 'tell', operationId: opId('tell'), key: tellKey })}>Contar</Button>
          </div>
        )}
        {message && <p role="status" className="rounded-ww border border-line bg-bg-secondary p-3 text-sm text-ink">{message}</p>}
      </section>

      {sheet.sharedEvents.length > 0 && (
        <section aria-labelledby="npc-shared" className="flex flex-col gap-2">
          <h3 id="npc-shared" className="font-display text-heading">Momentos que você presenciou</h3>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {sheet.sharedEvents.map((e) => <li key={e.when + e.text}><span className="text-ink-secondary">{e.when}:</span> {e.text}</li>)}
          </ul>
        </section>
      )}
      {sheet.groups.length > 0 && <p className="text-sm text-ink">Grupos: {sheet.groups.join(', ')}.</p>}
      <p className="text-xs text-ink-muted">Nível de simulação: {sheet.level}.</p>

      <PromptDialog
        open={promiseOpen}
        title={`Promessa a ${sheet.name}`}
        description="Promessas não expiram sozinhas. Cumprir ou quebrar muda a confiança de forma proporcional."
        label="O que você promete?"
        maxLength={240}
        confirmLabel="Prometer"
        busy={busy}
        onCancel={() => setPromiseOpen(false)}
        onConfirm={(text) => {
          setPromiseOpen(false);
          void run({ type: 'promise', operationId: opId('promise'), text, importance: 2, dueDays: null });
        }}
      />
    </div>
  );
}
