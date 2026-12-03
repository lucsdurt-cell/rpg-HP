import { ChipSelect } from '@/components/forms/ChipSelect';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { POLICY_OPTIONS, STOP_OPTIONS } from '@/engine/time/presentation/advanceView';
import { POLICY_SAME_MECHANICS } from '@/engine/time/presentation/labels';
import { REPORT_DETAIL_OPTIONS } from '@/engine/time/presentation/options';
import type { AutomationSettings, StopCategory } from '@/services/validation/timeSchemas';

export interface AdvanceOptionsValue {
  policy: AutomationSettings['defaultPolicy'];
  stopOn: StopCategory[];
  keepRoutines: boolean;
  report: 'summary' | 'detailed';
}

/** Política de interrupção, paradas, rotinas e detalhe do relatório de UM avanço. */
export function AdvanceOptionsForm({
  value,
  onChange,
  disabled,
  routinesAutomationOff = false,
}: {
  value: AdvanceOptionsValue;
  onChange: (v: AdvanceOptionsValue) => void;
  disabled?: boolean;
  /** Automação → "Executar rotinas automaticamente" desligada: a opção deste avanço não as religa. */
  routinesAutomationOff?: boolean;
}) {
  const policy = POLICY_OPTIONS.find((o) => o.value === value.policy);
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4">
      <legend className="mb-1 text-sm font-semibold text-heading">Como avançar</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select label="Política de interrupção" value={value.policy} options={POLICY_OPTIONS} onChange={(p) => onChange({ ...value, policy: p })} description={policy?.description} />
        <Select label="Relatório" value={value.report} options={REPORT_DETAIL_OPTIONS} onChange={(r) => onChange({ ...value, report: r })} description="Apresentação inicial do relatório deste avanço (dá para trocar depois). Não muda nenhum resultado." />
      </div>
      {value.policy === 'custom' && (
        <ChipSelect<StopCategory>
          legend="Interromper quando houver"
          values={value.stopOn}
          options={STOP_OPTIONS}
          onChange={(stopOn) => onChange({ ...value, stopOn })}
          description="Acontecimentos críticos e decisões obrigatórias sempre interrompem."
        />
      )}
      <Switch
        label="Manter as rotinas neste avanço"
        checked={value.keepRoutines}
        onChange={(keepRoutines) => onChange({ ...value, keepRoutines })}
        description={
          routinesAutomationOff
            ? 'A execução automática de rotinas está desligada na Automação: este avanço terá só necessidades básicas e compromissos.'
            : 'Desligado: só o tempo passa, com as necessidades básicas (sono, refeições, higiene); rotinas de estudo e treino ficam de fora.'
        }
      />
      <p className="text-xs text-ink-muted">{POLICY_SAME_MECHANICS}</p>
    </fieldset>
  );
}
