import { Switch } from '@/components/ui/Switch';
import type { SchoolView } from '@/engine/school/view';
import type { SchoolConfigState } from '@/services/validation/schoolSchemas';
import { SchoolMessage } from './SchoolMessage';
import { useSchoolAction } from './useSchoolAction';

type BoolKey = { [K in keyof SchoolConfigState]: SchoolConfigState[K] extends boolean ? K : never }[keyof SchoolConfigState];
const SWITCHES: Array<{ key: BoolKey; label: string; description: string }> = [
  { key: 'automaticRoutineClasses', label: 'Aulas como rotinas automáticas', description: 'A grade da turma vira rotinas permanentes (você pode pausar qualquer uma).' },
  { key: 'schoolAttendanceEnabled', label: 'Frequência', description: 'Faltas contam e o conteúdo perdido precisa ser recuperado.' },
  { key: 'advancedStudyAllowed', label: 'Estudo antecipado', description: 'Estudar unidades futuras com os pré-requisitos compreendidos.' },
  { key: 'housePointsEnabled', label: 'Pontos das casas', description: 'Professores concedem e tiram pontos.' },
  { key: 'houseCupEnabled', label: 'Taça das Casas', description: 'Apuração no banquete de encerramento.' },
  { key: 'schoolClubsEnabled', label: 'Clubes', description: 'Participar de clubes da época.' },
  { key: 'independentNpcEducation', label: 'Educação dos NPCs', description: 'Colegas estudam e recebem notas pelo mesmo motor.' },
];

/** Configuração da vida escolar. Mudar a configuração não passa o tempo nem apaga rotinas. */
export function SchoolSettingsSection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  return (
    <div className="flex flex-col gap-3">
      {SWITCHES.map((s) => (
        <Switch key={s.key} label={s.label} description={s.description} checked={v.config[s.key]} disabled={act.disabled} onChange={(c) => void act.run({ type: 'set-config', patch: { [s.key]: c } })} />
      ))}
      <p className="text-xs text-ink-muted">Currículo {v.versions.curriculum} · regras {v.versions.rules}.</p>
      <SchoolMessage text={act.message} />
    </div>
  );
}
