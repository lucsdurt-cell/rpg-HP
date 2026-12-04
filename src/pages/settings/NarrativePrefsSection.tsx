import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { PREF_OPTIONS } from '@/data/narrative/prefLabels';
import type { NarrativePrefs } from '@/services/validation/narrativeSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

const SELECTS: { key: keyof typeof PREF_OPTIONS; label: string }[] = [
  { key: 'mode', label: 'Modo da narrativa' },
  { key: 'length', label: 'Extensão da narração' },
  { key: 'style', label: 'Estilo' },
  { key: 'dialogues', label: 'Quantidade de diálogos' },
  { key: 'perspective', label: 'Perspectiva' },
  { key: 'pace', label: 'Ritmo' },
  { key: 'choiceMode', label: 'Quantidade de escolhas' },
  { key: 'humor', label: 'Humor nas escolhas' },
  { key: 'variety', label: 'Variedade das escolhas' },
  { key: 'ordering', label: 'Ordem das escolhas' },
  { key: 'riskDisplay', label: 'Exibição de riscos' },
  { key: 'reports', label: 'Relatórios mecânicos' },
];

/** Preferências narrativas da campanha ativa (gravadas na campanha, não no navegador). */
export function NarrativePrefsSection() {
  const prefs = useCampaignStore((s) => s.campaign?.state.narrative?.prefs ?? null);
  const hasCampaign = useCampaignStore((s) => !!s.campaign);
  const readOnly = useCampaignStore((s) => s.readOnlyReason);
  const narrate = useCampaignStore((s) => s.narrate);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async (patch: Partial<NarrativePrefs>) => {
    const r = await narrate({ kind: 'set-prefs', patch });
    setMsg({ ok: r.ok, text: r.message });
  };

  return (
    <Card>
      <h2 className="mb-1 font-display text-sm uppercase tracking-[0.18em] text-accent">Narrativa da campanha</h2>
      {!prefs ? (
        <p className="text-sm text-ink-secondary">
          {hasCampaign ? 'Comece a história na página História para ajustar a narrativa desta campanha.' : 'Nenhuma campanha ativa: as preferências narrativas pertencem a cada campanha.'}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-ink-secondary">Valem para esta campanha a partir da próxima ação. O que já aconteceu não é reescrito.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {SELECTS.map(({ key, label }) => (
              <Select key={key} label={label} value={prefs[key] as string} disabled={!!readOnly} onChange={(v) => void save({ [key]: v } as Partial<NarrativePrefs>)} options={PREF_OPTIONS[key]} />
            ))}
          </div>
          <Switch label="Continuar sozinho até o próximo ponto relevante" checked={prefs.autoContinue} disabled={!!readOnly} onChange={(v) => void save({ autoContinue: v })} description="Desligado: cada continuação narra um acontecimento por vez." />
          <Switch label="Parar em decisões comuns" checked={prefs.stopOnDecision} disabled={!!readOnly} onChange={(v) => void save({ stopOnDecision: v })} description="Decisões críticas e irreversíveis (como a Seleção) sempre param." />
          <Switch label="Mostrar a duração estimada nas escolhas" checked={prefs.showDuration} disabled={!!readOnly} onChange={(v) => void save({ showDuration: v })} description="Desligado por padrão: o tempo é controlado pelo motor temporal." />
          <Switch label="Mostrar o texto do modelo local enquanto é escrito" checked={prefs.streaming} disabled={!!readOnly} onChange={(v) => void save({ streaming: v })} description="Só com um modelo WebLLM carregado." />
          <Switch label="Mostrar categorias das escolhas" checked={prefs.showCategories} disabled={!!readOnly} onChange={(v) => void save({ showCategories: v })} />
          <Switch label="Relatório mecânico recolhido" checked={prefs.collapseReports} disabled={!!readOnly} onChange={(v) => void save({ collapseReports: v })} description="O relatório continua disponível; só começa fechado." />
          <div aria-live="polite" role="status">
            {msg && <p className={msg.ok ? 'text-sm text-ink-secondary' : 'text-sm text-danger'}>{msg.text}</p>}
          </div>
        </div>
      )}
    </Card>
  );
}
