import { useId, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { NumberField } from '@/components/forms/NumberField';
import { OptionCards } from '@/components/forms/OptionCards';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import {
  BUILD_INFO, EYE_COLOR_INFO, EYE_SHAPE_INFO, FACE_SHAPE_INFO, HAIR_COLOR_INFO, HAIR_LENGTH_INFO, HAIR_STYLE_INFO,
  HAIR_TEXTURE_INFO, SKIN_TONE_INFO, toOptions,
} from '@/data/creation/options';
import { newId } from '@/engine/creation/rng';
import { deletePortrait, putPortrait, resizeImage } from '@/services/storage/portraitStore';
import { TEXT_LONG, TEXT_MEDIUM, TEXT_SHORT } from '@/services/validation/creationSchemas';
import { FANTASTIC_EYE_COLORS, FANTASTIC_HAIR_COLORS } from '@/types/creationEnums';
import { useDraftEditor } from '../useDraftEditor';

export function AppearanceStep() {
  const { draft, update, patchFeatures } = useDraftEditor();
  const f = draft.appearance.features;
  const portrait = draft.appearance.portrait;
  const fantasticAllowed = draft.campaign.rules.allowFantasticAppearance;
  const fileId = useId();
  const [portraitMsg, setPortraitMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const withFantastic = <T extends string>(info: Record<T, { label: string }>, fantastic: readonly string[]) =>
    toOptions(info).map((o) => ({ ...o, disabled: !fantasticAllowed && fantastic.includes(o.value) }));

  const setPortrait = (p: Partial<typeof portrait>) => update((d) => ({ ...d, appearance: { ...d.appearance, portrait: { ...d.appearance.portrait, ...p } } }));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setPortraitMsg(null);
    try {
      const blob = await resizeImage(file);
      const key = newId('portrait');
      const where = await putPortrait(key, blob);
      if (portrait.uploadKey) await deletePortrait(portrait.uploadKey);
      setPortrait({ kind: 'upload', uploadKey: key });
      setPortraitMsg(where === 'indexeddb' ? 'Retrato salvo neste navegador (até 512×512).' : 'Retrato mantido apenas nesta sessão: o IndexedDB não está disponível.');
    } catch (e) {
      setPortraitMsg(e instanceof Error ? e.message : 'Não foi possível importar a imagem.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Traços físicos"
        description={fantasticAllowed ? 'Características fantásticas permitidas pelas regras. Aparência nunca concede poderes.' : 'Opções marcadas como “fantástico” exigem a regra de aparência fantástica (modo sandbox ou regras avançadas).'}
        actions={<LockToggle label="Aparência" locked={draft.locks.appearance} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, appearance: v } }))} />}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Select label="Cor dos olhos" value={f.eyeColor} options={withFantastic(EYE_COLOR_INFO, FANTASTIC_EYE_COLORS)} onChange={(eyeColor) => patchFeatures({ eyeColor })} />
          <Select label="Formato dos olhos" value={f.eyeShape} options={toOptions(EYE_SHAPE_INFO)} onChange={(eyeShape) => patchFeatures({ eyeShape })} />
          <Select label="Cor do cabelo" value={f.hairColor} options={withFantastic(HAIR_COLOR_INFO, FANTASTIC_HAIR_COLORS)} onChange={(hairColor) => patchFeatures({ hairColor })} />
          <Select label="Comprimento do cabelo" value={f.hairLength} options={toOptions(HAIR_LENGTH_INFO)} onChange={(hairLength) => patchFeatures({ hairLength })} />
          <Select label="Estilo do cabelo" value={f.hairStyle} options={toOptions(HAIR_STYLE_INFO)} onChange={(hairStyle) => patchFeatures({ hairStyle })} />
          <Select label="Textura do cabelo" value={f.hairTexture} options={toOptions(HAIR_TEXTURE_INFO)} onChange={(hairTexture) => patchFeatures({ hairTexture })} />
          <Select label="Tom de pele" value={f.skinTone} options={toOptions(SKIN_TONE_INFO)} onChange={(skinTone) => patchFeatures({ skinTone })} />
          <Select label="Formato do rosto" value={f.faceShape} options={toOptions(FACE_SHAPE_INFO)} onChange={(faceShape) => patchFeatures({ faceShape })} />
          <Select label="Constituição física" value={f.build} options={toOptions(BUILD_INFO)} onChange={(build) => patchFeatures({ build })} />
          <NumberField label="Altura (cm)" value={f.heightCm} allowEmpty min={40} max={260} description="Opcional." onChange={(heightCm) => patchFeatures({ heightCm })} />
        </div>
        <div className="flex flex-col gap-3">
          <Checkbox label="Heterocromia (olhos de cores diferentes)" checked={f.heterochromia} onChange={(heterochromia) => patchFeatures({ heterochromia })} />
          {f.heterochromia && (
            <Select className="sm:max-w-xs" label="Cor do segundo olho" value={f.secondEyeColor} options={withFantastic(EYE_COLOR_INFO, FANTASTIC_EYE_COLORS)} onChange={(secondEyeColor) => patchFeatures({ secondEyeColor })} />
          )}
          <Checkbox label="Sardas" checked={f.freckles} onChange={(freckles) => patchFeatures({ freckles })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Marcas de nascença" value={f.birthmarks} maxLength={TEXT_SHORT} onChange={(birthmarks) => patchFeatures({ birthmarks })} />
          <TextField label="Cicatrizes" value={f.scars} maxLength={TEXT_SHORT} onChange={(scars) => patchFeatures({ scars })} />
        </div>
        <TextField label="Características incomuns" value={f.unusualFeatures} maxLength={TEXT_MEDIUM} onChange={(unusualFeatures) => patchFeatures({ unusualFeatures })} />
        <TextField label="Descrição livre" multiline value={f.description} maxLength={TEXT_LONG} onChange={(description) => patchFeatures({ description })} />
        <p className="text-xs text-ink-muted">A campanha registra a aparência original e a atual separadamente; mudanças temporárias e permanentes serão registradas pela história.</p>
      </FormSection>

      <FormSection title="Retrato" description="Sem modelos 3D nem IA. Imagens importadas são reduzidas para no máximo 512×512 e guardadas no IndexedDB deste navegador.">
        <OptionCards legend="Tipo de retrato" hideLegend columns={3} value={portrait.kind === 'upload' && !portrait.uploadKey ? 'initials' : portrait.kind}
          options={[
            { value: 'initials', label: 'Brasão com iniciais', description: 'Avatar procedural simples, gerado localmente.' },
            { value: 'upload', label: 'Imagem do dispositivo', description: portrait.uploadKey ? 'Imagem importada.' : 'Importe uma imagem abaixo.', disabled: !portrait.uploadKey },
            { value: 'none', label: 'Sem retrato' },
          ]}
          onChange={(kind) => setPortrait({ kind })} />
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={fileId} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-ww border border-line bg-surface-raised px-4 text-sm text-ink hover:border-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
            <ImagePlus aria-hidden className="size-4" /> {busy ? 'Processando…' : 'Importar imagem'}
            <input id={fileId} type="file" accept="image/*" className="ww-sr-only" disabled={busy} onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          {portrait.uploadKey && (
            <Button variant="ghost" leftIcon={<Trash2 aria-hidden className="size-4" />}
              onClick={() => { void deletePortrait(portrait.uploadKey); setPortrait({ kind: 'initials', uploadKey: '' }); setPortraitMsg('Retrato removido.'); }}>
              Remover imagem
            </Button>
          )}
        </div>
        <p role="status" className="text-xs text-ink-muted">{portraitMsg}</p>
      </FormSection>
    </div>
  );
}
