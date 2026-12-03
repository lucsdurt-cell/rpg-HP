import { useState } from 'react';
import { Save } from 'lucide-react';
import { NumberField } from '@/components/forms/NumberField';
import { TimeField } from '@/components/forms/TimeField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { ProfileView } from '@/engine/time/presentation/profileView';

export interface TimeProfilePatch {
  sleepNeedHours: number | null;
  wakeMinute: number;
  baseLocationId: string;
  transports: string[];
}

export interface TimeProfilePanelProps {
  profile: ProfileView;
  onSave: (patch: TimeProfilePatch) => void;
  busy: boolean;
}

const fromProfile = (p: ProfileView): TimeProfilePatch => ({
  sleepNeedHours: p.sleepNeedConfigured,
  wakeMinute: p.wakeMinute,
  baseLocationId: p.baseLocationId,
  transports: p.transports.filter((t) => t.enabled && !t.always).map((t) => t.id),
});

/** Aceita "8", "8,5" ou "8.5" (meias horas). */
const parseHours = (raw: string): number | null => {
  const n = Number(raw.trim().replace(',', '.'));
  return raw.trim() !== '' && Number.isFinite(n) ? Math.round(n * 2) / 2 : null;
};

/** Perfil temporal: sono, despertar, local base e meios de transporte (futuros aparecem indisponíveis). */
export function TimeProfilePanel({ profile, onSave, busy }: TimeProfilePanelProps) {
  const [draft, setDraft] = useState<TimeProfilePatch>(() => fromProfile(profile));
  const [base, setBase] = useState(profile);
  if (base !== profile) {
    setBase(profile);
    setDraft(fromProfile(profile));
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(fromProfile(profile));
  const byAge = draft.sleepNeedHours === null;
  return (
    <section aria-label="Perfil temporal" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Switch
            label="Sono pela idade"
            checked={byAge}
            onChange={(on) => setDraft({ ...draft, sleepNeedHours: on ? null : profile.sleepNeedByAge })}
            description={`Pela idade: ${profile.sleepNeedByAge.toLocaleString('pt-BR')} h por noite. Atual: ${profile.sleepNeedLabel}.`}
          />
          {!byAge && (
            <NumberField
              label="Horas de sono por noite"
              value={draft.sleepNeedHours}
              parse={parseHours}
              min={4}
              max={14}
              suffix="h"
              description="Entre 4 e 14 horas (meias horas aceitas). Dormir menos que o necessário gera dívida de sono."
              onChange={(v) => v !== null && setDraft({ ...draft, sleepNeedHours: v })}
            />
          )}
        </div>
        <TimeField
          label="Horário de despertar"
          value={draft.wakeMinute}
          onChange={(wakeMinute) => setDraft({ ...draft, wakeMinute })}
          description="O sono básico termina neste horário (o início é calculado pela duração do sono)."
        />
        <Select label="Local base (casa)" value={draft.baseLocationId} options={profile.locations} onChange={(baseLocationId) => setDraft({ ...draft, baseLocationId })} description="Onde o personagem vive fora do período letivo." />
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold text-heading">Meios de transporte</legend>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {profile.transports.map((t) => (
            <li key={t.id} className="rounded-ww border border-line p-3">
              {t.always ? (
                <p className="text-sm text-ink">
                  {t.label} <Badge tone="success" className="ml-1">Sempre disponível</Badge>
                </p>
              ) : t.implemented ? (
                <Checkbox
                  label={t.label}
                  checked={draft.transports.includes(t.id)}
                  onChange={(on) => setDraft({ ...draft, transports: on ? [...draft.transports, t.id] : draft.transports.filter((x) => x !== t.id) })}
                />
              ) : (
                <p className="text-sm text-ink-muted">
                  {t.label} <Badge className="ml-1">{t.futureStage ? `Etapa ${t.futureStage}` : 'Indisponível'}</Badge>
                </p>
              )}
              <p className="mt-1 text-xs text-ink-muted">{t.note}</p>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" leftIcon={<Save aria-hidden className="size-4" />} disabled={!dirty} loading={busy} loadingLabel="Salvando…" onClick={() => onSave(draft)}>
          Salvar perfil
        </Button>
        <Button variant="ghost" disabled={!dirty || busy} onClick={() => setDraft(fromProfile(profile))}>
          Descartar alterações
        </Button>
      </div>
    </section>
  );
}
