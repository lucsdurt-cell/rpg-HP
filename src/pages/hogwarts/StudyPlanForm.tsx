import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import type { SchoolView } from '@/engine/school/view';
import type { SchoolAct } from './SubjectsSection';

const TARGETS = [
  { value: 'current', label: 'Acompanhar a unidade atual' },
  { value: 'catch-up', label: 'Recuperar conteúdo perdido' },
  { value: 'review', label: 'Revisar unidades anteriores' },
  { value: 'advanced', label: 'Estudo antecipado (exige pré-requisitos)' },
] as const;
const MODES = [{ value: 'mixed', label: 'Teoria e prática' }, { value: 'theory', label: 'Só teoria' }, { value: 'practice', label: 'Só prática' }] as const;
const DAYS = [{ value: 'weekdays', label: 'Dias úteis' }, { value: 'weekend', label: 'Fim de semana' }, { value: 'daily', label: 'Todos os dias' }, { value: 'mwf', label: 'Segunda, quarta e sexta' }] as const;
const DAY_SETS: Record<string, number[]> = { weekdays: [1, 2, 3, 4, 5], weekend: [0, 6], daily: [0, 1, 2, 3, 4, 5, 6], mwf: [1, 3, 5] };
const STARTS = ['07:00', '16:00', '17:00', '19:30', '20:30'].map((h) => ({ value: h, label: h }));
const LENGTHS = ['30', '45', '60', '90', '120'].map((m) => ({ value: m, label: `${m} min` }));

/** Novo plano de estudo (vira rotina permanente pelo motor do tempo). */
export function StudyPlanForm({ v, act }: { v: SchoolView; act: SchoolAct }) {
  const [subject, setSubject] = useState<string>(v.subjects[0]?.id ?? '');
  const [target, setTarget] = useState<string>('current');
  const [mode, setMode] = useState<string>('mixed');
  const [days, setDays] = useState<string>('weekdays');
  const [start, setStart] = useState<string>('19:30');
  const [len, setLen] = useState<string>('60');
  if (!v.subjects.length) return null;
  const [h, m] = start.split(':').map(Number);
  return (
    <form
      className="grid grid-cols-1 gap-3 rounded-ww border border-line p-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        void act.run({ type: 'create-study-plan', subjectId: subject, target, unitId: null, mode, methodId: null, bookId: null, weekdays: DAY_SETS[days], startMinute: (h ?? 19) * 60 + (m ?? 0), minutes: Number(len) });
      }}
    >
      <Select label="Disciplina" value={subject} options={v.subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={setSubject} disabled={act.disabled} />
      <Select label="Objetivo" value={target} options={TARGETS} onChange={setTarget} disabled={act.disabled} />
      <Select label="Foco" value={mode} options={MODES} onChange={setMode} disabled={act.disabled} />
      <Select label="Dias" value={days} options={DAYS} onChange={setDays} disabled={act.disabled} />
      <Select label="Início" value={start} options={STARTS} onChange={setStart} disabled={act.disabled} />
      <Select label="Duração" value={len} options={LENGTHS} onChange={setLen} disabled={act.disabled} />
      <div className="sm:col-span-2">
        <Button type="submit" disabled={act.disabled}>Criar plano de estudo</Button>
      </div>
    </form>
  );
}
