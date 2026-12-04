import { useMemo, useState } from 'react';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { simulationView } from '@/engine/npc/view';
import type { SocialConfig, SocialState } from '@/services/validation/socialSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

type BoolKey = { [K in keyof SocialConfig]: SocialConfig[K] extends boolean ? K : never }[keyof SocialConfig];
const SWITCHES: Array<{ key: BoolKey; label: string; description: string }> = [
  { key: 'npcAutonomyEnabled', label: 'NPCs com autonomia', description: 'As pessoas tomam iniciativas (convites, pedidos, cobranças).' },
  { key: 'npcIndependentProgression', label: 'Progressão própria dos NPCs', description: 'Estudo e treino dos NPCs passam pelo mesmo motor de progressão do protagonista.' },
  { key: 'npcIndependentRelationships', label: 'Relações entre NPCs', description: 'NPCs fazem e desfazem amizades entre si.' },
  { key: 'npcIndependentGoals', label: 'Objetivos próprios', description: 'Cada NPC persegue metas de esforço próprias.' },
  { key: 'npcMemoryEnabled', label: 'Memória dos NPCs', description: 'NPCs lembram do que viveram com você.' },
  { key: 'npcEmotionsEnabled', label: 'Emoções', description: 'Humor do momento influencia escolhas e falas.' },
  { key: 'npcRumorPropagation', label: 'Rumores', description: 'Notícias se espalham pelas relações, às vezes distorcidas.' },
  { key: 'romanceEnabled', label: 'Romance', description: 'Sempre respeitando idade e relações de autoridade (regra que não pode ser desligada).' },
  { key: 'showHiddenRelationshipValues', label: 'Mostrar números das relações', description: 'Exibe os valores numéricos ao lado das faixas.' },
  { key: 'showPrivateNpcKnowledge', label: 'Mostrar conhecimento privado (depuração)', description: 'Revela memórias, crenças e motivos que o protagonista não conhece.' },
];
let seq = 0;

/** Configuração da vida social e estado da simulação. Mudar a configuração não passa o tempo. */
export function SocialSettingsSection({ social, now }: { social: SocialState; now: number }) {
  const dispatch = useCampaignStore((s) => s.dispatchSocial);
  const readOnly = useCampaignStore((s) => !!s.readOnlyReason);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const sim = useMemo(() => simulationView(social), [social]);
  const cfg = social.config;
  async function patch(p: Partial<SocialConfig>) {
    setBusy(true);
    const r = await dispatch({ type: 'set-config', operationId: `soc-ui:config:${Date.now().toString(36)}:${(seq += 1)}`, at: now, patch: p });
    setBusy(false);
    setMessage(r.message);
  }
  const off = readOnly || busy;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="soc-cfg" className="flex flex-col gap-3">
        <h3 id="soc-cfg" className="font-display text-heading">Configuração</h3>
        {SWITCHES.map((s) => (
          <Switch key={s.key} label={s.label} description={s.description} checked={cfg[s.key]} disabled={off} onChange={(v) => void patch({ [s.key]: v })} />
        ))}
        <Select
          label="Resolução da simulação"
          value={cfg.npcSimulationResolution}
          options={[{ value: 'adaptive', label: 'Adaptativa (recomendada)' }, { value: 'detailed', label: 'Mais detalhada' }, { value: 'light', label: 'Leve' }]}
          onChange={(v) => void patch({ npcSimulationResolution: v })}
          disabled={off}
        />
        <Select
          label="Relatórios sociais"
          value={cfg.socialReports}
          options={[{ value: 'milestone_based', label: 'Só marcos importantes' }, { value: 'all', label: 'Tudo que você presenciou' }, { value: 'none', label: 'Nenhum' }]}
          onChange={(v) => void patch({ socialReports: v })}
          disabled={off}
        />
        <p className="text-xs text-ink-muted">Relações apropriadas para a idade ficam sempre ativas.</p>
        {message && <p role="status" className="rounded-ww border border-line bg-bg-secondary p-3 text-sm text-ink">{message}</p>}
      </section>
      <section aria-labelledby="soc-sim" className="flex flex-col gap-2">
        <h3 id="soc-sim" className="font-display text-heading">Simulação</h3>
        <p className="text-sm text-ink">Avaliada até {sim.evaluatedUntil}{sim.backlog ? ' (ainda há dias a calcular; continue jogando)' : ''}.</p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          {sim.levels.map((l) => (
            <div key={l.id} className="flex justify-between gap-2 border-b border-line py-1">
              <dt className="text-ink-secondary">{l.label}</dt>
              <dd className="text-ink">{l.count}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-ink-secondary">{sim.edges} relações · {sim.events} acontecimentos · {sim.rumors} rumores ativos</p>
        {sim.reports.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {sim.reports.map((r) => (
              <li key={r.period}>{r.period}: {r.days} dias, modo {r.mode}, {r.decisions} decisões, {r.events} acontecimentos.</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
