import { useState } from 'react';
import { Dices } from 'lucide-react';
import { FormSection } from '@/components/forms/FormSection';
import { OptionCards } from '@/components/forms/OptionCards';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { DATE_CERTAINTY_LABEL, ERA_CONTENT_LABEL, ERAS, findEra } from '@/data/creation/eras';
import { MODE_INFO, toOptions } from '@/data/creation/options';
import { applyEra, applyMode } from '@/engine/creation/defaults';
import { randomizeDraft } from '@/engine/creation/generator';
import { GENERATOR_VERSION } from '@/engine/creation/rng';
import { TEXT_SHORT } from '@/services/validation/creationSchemas';
import { useDraftEditor } from '../useDraftEditor';

export function CampaignStep() {
  const { draft, update, patchCampaign } = useDraftEditor();
  const { campaign } = draft;
  const era = findEra(campaign.eraId);
  const [seedText, setSeedText] = useState(draft.seed);

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Nome da campanha" description="Opcional. Sem nome, será usado “Campanha de <nome do personagem>”.">
        <TextField label="Nome da campanha" value={campaign.name} maxLength={TEXT_SHORT} onChange={(name) => patchCampaign({ name })} />
      </FormSection>

      <FormSection title="Modo de campanha"
        description={<>Os modos são predefinições editáveis de um único conjunto de regras. Você pode alterar qualquer regra na seção “Regras avançadas”.{campaign.modeModified && <strong className="text-accent-strong"> Regras do modo modificadas por você.</strong>}</>}>
        <OptionCards legend="Modo" hideLegend value={campaign.modeId} options={toOptions(MODE_INFO)} onChange={(m) => update((d) => applyMode(d, m))} />
      </FormSection>

      <FormSection title="Época histórica" description="Somente seleção e armazenamento nesta etapa; a simulação histórica chega nas etapas 7 e 8.">
        <OptionCards legend="Época" hideLegend columns={3} value={campaign.eraId}
          options={ERAS.map((e) => ({ value: e.id, label: e.label, tag: `${e.period} · ${ERA_CONTENT_LABEL[e.contentLevel]}`, description: e.summary }))}
          onChange={(id) => update((d) => applyEra(d, id))} />
        {era && (
          <div className="rounded-ww border border-line bg-bg-secondary/60 p-3 text-sm">
            <p className="text-ink"><strong>{era.label}</strong> — {era.period} ({DATE_CERTAINTY_LABEL[era.certainty].toLowerCase()})</p>
            {era.landmarks.length > 0 && (
              <ul className="mt-1 list-inside list-disc text-ink-muted">
                {era.landmarks.map((l) => <li key={l.label}>{l.year}: {l.label} <span className="text-xs">({DATE_CERTAINTY_LABEL[l.certainty]})</span></li>)}
              </ul>
            )}
            {era.contentLevel !== 'base' && <p className="mt-2 text-xs text-accent-strong">Esta época ainda não possui conteúdo jogável (apenas estrutura). Contexto político, instituições e conflitos detalhados chegam com o banco de lore (etapa 7).</p>}
          </div>
        )}
        {campaign.eraId === 'custom' && (
          <TextField label="Nome do período personalizado" value={campaign.customEraLabel} maxLength={TEXT_SHORT} onChange={(customEraLabel) => patchCampaign({ customEraLabel })} />
        )}
      </FormSection>

      <FormSection title="Semente da geração aleatória" description={`Mesma semente + versão do gerador (${GENERATOR_VERSION}) + mesmas regras e bloqueios = mesmo resultado.`}>
        <div className="flex flex-wrap items-end gap-2">
          <TextField className="min-w-48 flex-1" label="Semente" value={seedText} maxLength={64} onChange={setSeedText} />
          <Button leftIcon={<Dices aria-hidden className="size-4" />} disabled={!seedText.trim()}
            onClick={() => update((d) => randomizeDraft(d, seedText.trim()))}>Gerar com esta semente</Button>
        </div>
        <p className="text-xs text-ink-muted">Semente atual do rascunho: <code className="text-ink">{draft.seed}</code></p>
      </FormSection>
    </div>
  );
}
