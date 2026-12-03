import { useMemo, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { AttributePanel } from '@/components/mechanics/AttributePanel';
import { ConditionsPanel } from '@/components/mechanics/ConditionsPanel';
import { LineChart } from '@/components/mechanics/LineChart';
import { ACTIVITIES, ENVIRONMENT_LABEL, GUIDANCE_LABEL, INTENSITY_LABEL, QUALITY_LABEL, RESOURCES_LABEL } from '@/data/rules/activities';
import { GENERIC_ACTIONS } from '@/data/rules/genericActions';
import { ACTIVITY_PROFILES } from '@/data/rules/profiles';
import { TEST_FIXTURES } from '@/data/rules/testFixtures';
import { executeCommand } from '@/engine/mechanics/commands';
import { compareCharacters, INFO_LEVEL_LABEL, INFO_LEVELS, type Displayed, type InfoLevel } from '@/engine/mechanics/comparison';
import type { EngineCharacter } from '@/engine/mechanics/character';
import { breakdownView, labCharacter, LAB_MAX_YEARS, type LabSimulationSummary } from '@/engine/mechanics/lab';
import { attributeRows, fmt, rankPanel, recentEvents, vitalsView } from '@/engine/mechanics/presentation';
import type { TrainingBreakdown } from '@/engine/mechanics/training';
import { cancelSimulations, runSimulation } from '@/services/lab/simulationRunner';

const CTX = { worldDate: null };
const fixtureOptions = TEST_FIXTURES.map((f) => ({ value: f.id, label: f.name }));
const opts = <T extends string>(m: Record<T, string>) => (Object.entries(m) as Array<[T, string]>).map(([value, label]) => ({ value, label }));

/**
 * Laboratório de testes e balanceamento. Usa apenas personagens fictícios em memória:
 * nunca lê nem grava campanhas, salvamentos ou preferências.
 */
export function LabPage() {
  const [tab, setTab] = useState('train');
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <SectionHeader as="h1" eyebrow="Ferramenta de teste" title="Laboratório do motor" className="mb-3"
        description="Ambiente isolado de desenvolvimento e balanceamento. Usa somente personagens fictícios de teste em memória; nada aqui altera campanhas." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone="demo" icon={<FlaskConical aria-hidden className="size-3.5" />}>Modo de teste — resultados não são salvos</Badge>
        <Link to="/laboratorio/webllm" className={buttonClasses('ghost', 'sm')}>Protótipo WebLLM</Link>
        <Link to="/configuracoes" className={buttonClasses('ghost', 'sm')}>Voltar às configurações</Link>
      </div>
      <Tabs label="Ferramentas do laboratório" value={tab} onChange={setTab}
        items={[
          { id: 'train', label: 'Treino e ações', content: <TrainingLab /> },
          { id: 'simulation', label: 'Simulação longa', content: <SimulationLab /> },
          { id: 'compare', label: 'Comparação', content: <ComparisonLab /> },
        ]} />
    </div>
  );
}

type Intensity = keyof typeof INTENSITY_LABEL;
type Quality = keyof typeof QUALITY_LABEL;
type Guidance = keyof typeof GUIDANCE_LABEL;
type Resources = keyof typeof RESOURCES_LABEL;
type Env = keyof typeof ENVIRONMENT_LABEL;

function TrainingLab() {
  const [fixtureId, setFixtureId] = useState(TEST_FIXTURES[0]?.id ?? 'fx-beginner');
  const [character, setCharacter] = useState<EngineCharacter>(() => labCharacter(fixtureId));
  const opSeq = useRef(0);
  const [activityId, setActivityId] = useState(ACTIVITIES[0]?.id ?? 'theory-reading');
  const [hours, setHours] = useState('2');
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  const [quality, setQuality] = useState<Quality>('adequate');
  const [guidance, setGuidance] = useState<Guidance>('none');
  const [resources, setResources] = useState<Resources>('basic');
  const [environment, setEnvironment] = useState<Env>('normal');
  const [difficulty, setDifficulty] = useState('adaptive');
  const [actionId, setActionId] = useState(GENERIC_ACTIONS[0]?.id ?? 'test-light');
  const [preview, setPreview] = useState<TrainingBreakdown | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const view = useMemo(() => ({ rows: attributeRows(character), rank: rankPanel(character), vitals: vitalsView(character), events: recentEvents(character, 8) }), [character]);
  const bd = preview ? breakdownView(preview) : null;

  const reset = (id: string) => {
    setFixtureId(id);
    setCharacter(labCharacter(id));
    setPreview(null);
    setMessage('Personagem de teste restaurado ao estado inicial.');
  };
  const nextOp = () => `lab-${++opSeq.current}`;
  const trainingCommand = (type: 'train' | 'preview-training') => ({
    type, operationId: nextOp(), activityId, hours: Number(hours), intensity, quality, guidance, resources, environment,
    difficulty: difficulty === 'adaptive' ? 'adaptive' : Number(difficulty), methodId: null,
  });
  const run = (raw: unknown, success: string) => {
    const r = executeCommand(character, raw, CTX, 'test');
    if (!r.ok) {
      setMessage(`Rejeitado: ${r.message}`);
      return null;
    }
    setCharacter({ ...character, mechanics: r.mechanics });
    setMessage(success);
    return r;
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <Select label="Personagem de teste (fictício)" value={fixtureId} options={fixtureOptions} onChange={reset} />
        <Button variant="ghost" onClick={() => reset(fixtureId)}>Restaurar</Button>
      </div>
      <p className="text-sm text-ink">
        <strong>Rank:</strong> {view.rank.summary} · total {fmt(view.rank.total)}
      </p>

      <section aria-labelledby="lab-train" className="rounded-ww border border-line bg-bg-secondary/40 p-4">
        <h2 id="lab-train" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Sessão de treino</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="Atividade" value={activityId} onChange={setActivityId} options={ACTIVITIES.map((a) => ({ value: a.id, label: a.name }))} />
          <Select label="Duração (horas de jogo)" value={hours} onChange={setHours} options={['0.5', '1', '2', '3', '4', '6', '8', '12', '16'].map((h) => ({ value: h, label: `${h.replace('.', ',')} h` }))} />
          <Select label="Intensidade" value={intensity} onChange={setIntensity} options={opts(INTENSITY_LABEL)} />
          <Select label="Dificuldade" value={difficulty} onChange={setDifficulty}
            options={[{ value: 'adaptive', label: 'Adaptada ao nível atual' }, ...['5', '20', '50', '100', '200', '400', '800'].map((d) => ({ value: d, label: `Desafio ${d}` }))]} />
          <Select label="Qualidade" value={quality} onChange={setQuality} options={opts(QUALITY_LABEL)} />
          <Select label="Orientação" value={guidance} onChange={setGuidance} options={opts(GUIDANCE_LABEL)} />
          <Select label="Recursos" value={resources} onChange={setResources} options={opts(RESOURCES_LABEL)} />
          <Select label="Ambiente" value={environment} onChange={setEnvironment} options={opts(ENVIRONMENT_LABEL)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => {
            const r = executeCommand(character, trainingCommand('preview-training'), CTX, 'test');
            if (r.ok) { setPreview(r.result as TrainingBreakdown); setMessage('Prévia calculada (nada foi alterado).'); } else setMessage(`Rejeitado: ${r.message}`);
          }}>Prévia</Button>
          <Button variant="primary" onClick={() => {
            const r = run(trainingCommand('train'), 'Treino aplicado ao personagem de teste.');
            if (r) setPreview(r.result as TrainingBreakdown);
          }}>Treinar</Button>
          <Button onClick={() => run({ type: 'rest', operationId: nextOp(), hours: 8, kind: 'sleep', quality: 'adequate', environment: 'normal' }, 'Sono de 8 h: energia e fadiga recuperadas, progresso consolidado.')}>Dormir 8 h</Button>
          <Button onClick={() => run({ type: 'consolidate', operationId: nextOp(), kind: 'review', quality: 'good' }, 'Revisão realizada.')}>Revisar</Button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Select label="Ação mágica genérica (teste)" value={actionId} onChange={setActionId} options={GENERIC_ACTIONS.map((a) => ({ value: a.id, label: a.name }))} />
          <Button onClick={() => run({ type: 'perform-action', operationId: nextOp(), actionId, params: { intensity: 1, targets: 1, duration: 1, mastery: 0, adverse: false, equipment: 1 } }, 'Ação executada.')}>Executar ação</Button>
        </div>
        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-ink">{message}</p>
      </section>

      {bd && (
        <section aria-labelledby="lab-bd" className="rounded-ww border border-line p-4">
          <h2 id="lab-bd" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Detalhamento — {bd.activity}</h2>
          <p className="mt-1 text-sm">Desafio {bd.challenge} · horas produtivas {bd.productiveHours} · multiplicador total {bd.totalMultiplier} · chance de falha {bd.failureChance} · energia {bd.energyCost} PM · experiência {bd.experience}</p>
          <p className="text-sm">Fadiga: {bd.fatigue.map((f) => `${f.id} +${f.value}`).join(' · ')} · Conhecimento: {bd.knowledge}</p>
          <div className="mt-2 grid gap-4 lg:grid-cols-2">
            <div className="overflow-x-auto">
              <table className="w-full text-ink min-w-[22rem] text-left text-sm">
                <caption className="text-left text-xs uppercase tracking-wider text-ink-muted">Fatores</caption>
                <tbody>{bd.factors.map((f) => <tr key={f.id} className="border-t border-line"><th scope="row" className="py-1 pr-2 font-normal">{f.label}</th><td className="py-1 pr-2 tabular-nums">{f.value}</td><td className="py-1 text-ink-muted">{f.note}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-ink min-w-[30rem] text-left text-sm">
                <caption className="text-left text-xs uppercase tracking-wider text-ink-muted">Ganho por atributo</caption>
                <thead className="text-xs text-ink-muted"><tr><th className="pr-2">Atributo</th><th className="pr-2">Peso</th><th className="pr-2">Adeq.</th><th className="pr-2">Esforço</th><th className="pr-2">Imediato</th><th className="pr-2">Pendente</th><th>Antes → depois</th></tr></thead>
                <tbody>{bd.lines.map((l) => <tr key={l.id} className="border-t border-line tabular-nums"><th scope="row" className="py-1 pr-2 font-normal">{l.label}{l.limited ? ' (limite)' : ''}</th><td className="pr-2">{l.weight}</td><td className="pr-2">{l.adequacy}</td><td className="pr-2">{l.effort}</td><td className="pr-2">{l.immediate}</td><td className="pr-2">{l.pending}</td><td>{l.before} → {l.after}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
          {bd.notes.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm text-ink-muted">{bd.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </section>
      )}

      <ConditionsPanel vitals={view.vitals} />
      <AttributePanel rows={view.rows} />
      <section aria-labelledby="lab-ev">
        <h2 id="lab-ev" className="text-xs uppercase tracking-wider text-ink-muted">Eventos recentes</h2>
        {view.events.length === 0 ? <p className="text-sm text-ink-muted">Nenhum.</p> : <ul className="text-sm">{view.events.map((e) => <li key={e.id}>{e.label}{e.count > 1 ? ` (×${e.count})` : ''}: {e.reason}</li>)}</ul>}
      </section>
    </div>
  );
}

function SimulationLab() {
  const [fixtureId, setFixtureId] = useState('fx-beginner');
  const [profileId, setProfileId] = useState('exceptional');
  const [years, setYears] = useState('10');
  const [mode, setMode] = useState<'batched' | 'individual'>('batched');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ summary: LabSimulationSummary; ms: number; via: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const profile = ACTIVITY_PROFILES.find((p) => p.id === profileId);

  const start = async () => {
    setRunning(true);
    setError(null);
    const r = await runSimulation({ fixtureId, profileId, years: Number(years), mode });
    setRunning(false);
    if (r.ok) setResult({ summary: r.summary, ms: r.ms, via: r.via });
    else setError(r.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Personagem de teste" value={fixtureId} onChange={setFixtureId} options={fixtureOptions} />
        <Select label="Perfil de atividade" value={profileId} onChange={setProfileId} options={ACTIVITY_PROFILES.map((p) => ({ value: p.id, label: p.label }))} />
        <Select label="Duração" value={years} onChange={setYears} options={['1', '5', '7', '10', '18', '20', '30', '38', '50', String(LAB_MAX_YEARS)].map((y) => ({ value: y, label: `${y} ${y === '1' ? 'ano' : 'anos'}` }))} />
        <Select label="Modo" value={mode} onChange={setMode}
          options={[{ value: 'batched', label: 'Agrupado (rápido, tolerância 2%)' }, { value: 'individual', label: 'Individual (sessão a sessão, lento)' }]} />
      </div>
      {profile && <p className="text-sm text-ink-muted">{profile.description}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void start()} disabled={running}>{running ? 'Simulando…' : 'Simular'}</Button>
        {running && <Button variant="ghost" onClick={() => { cancelSimulations(); setRunning(false); setError('Simulação cancelada.'); }}>Cancelar</Button>}
      </div>
      <p role="status" aria-live="polite" className="text-sm text-ink">{error ?? (result ? `Concluída em ${fmt(result.ms)} ms (${result.via === 'worker' ? 'Web Worker' : 'thread principal'}).` : '')}</p>
      {result && (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <p><span className="block text-xs text-ink-muted">Total final</span>{fmt(result.summary.finalTotal)} (patamar {result.summary.finalRank})</p>
            <p><span className="block text-xs text-ink-muted">Semanas simuladas</span>{fmt(result.summary.weeksSimulated)} ({fmt(result.summary.representativeWeeks)} representativas)</p>
            <p><span className="block text-xs text-ink-muted">Sessões executadas</span>{fmt(result.summary.sessions)}</p>
            <p><span className="block text-xs text-ink-muted">Sessões puladas</span>{fmt(result.summary.skippedSessions)}{result.summary.skipReasons.length ? ` (${result.summary.skipReasons.map((s) => `${s.reason}: ${s.count}`).join(', ')})` : ''}</p>
          </div>
          <LineChart points={result.summary.points} title="Total de atributos por ano simulado" yLabel="Total consolidado ao fim de cada ano (personagem fictício, sem eventos narrativos)." />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-ink text-left text-sm">
                <caption className="text-left text-xs uppercase tracking-wider text-ink-muted">Evolução anual</caption>
                <thead className="text-xs text-ink-muted"><tr><th>Ano</th><th>Total</th><th>Patamar</th></tr></thead>
                <tbody>{result.summary.yearly.map((y) => <tr key={y.year} className="border-t border-line tabular-nums"><td>{fmt(y.year, y.year % 1 ? 1 : 0)}</td><td>{fmt(y.total)}</td><td>{y.rank}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-ink text-left text-sm">
                <caption className="text-left text-xs uppercase tracking-wider text-ink-muted">Atributos finais</caption>
                <tbody>{result.summary.finalAttributes.map((a) => <tr key={a.id} className="border-t border-line"><th scope="row" className="font-normal">{a.label}</th><td className="tabular-nums">{fmt(a.value)}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function shown(d: Displayed): string {
  if (d.kind === 'value') return fmt(d.value);
  if (d.kind === 'band') return d.text;
  return 'Desconhecido';
}

function ComparisonLab() {
  const [aId, setAId] = useState('fx-power');
  const [bId, setBId] = useState('fx-control');
  const [level, setLevel] = useState<InfoLevel>('detailed');
  const cmp = useMemo(() => compareCharacters(labCharacter(aId), labCharacter(bId), level), [aId, bId, level]);
  const aName = TEST_FIXTURES.find((f) => f.id === aId)?.name ?? aId;
  const bName = TEST_FIXTURES.find((f) => f.id === bId)?.name ?? bId;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Select label="Personagem A (conhecido)" value={aId} onChange={setAId} options={fixtureOptions} />
        <Select label="Personagem B" value={bId} onChange={setBId} options={fixtureOptions} />
        <Select label="Informação sobre B" value={level} onChange={setLevel} options={INFO_LEVELS.map((l) => ({ value: l, label: INFO_LEVEL_LABEL[l] }))} />
      </div>
      <p className="text-sm text-ink">{cmp.summary}</p>
      <p className="text-xs text-ink-muted">{cmp.disclaimer}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-ink min-w-[26rem] text-left text-sm">
          <caption className="ww-sr-only">Comparação entre personagens de teste</caption>
          <thead className="text-xs uppercase tracking-wider text-ink-muted"><tr><th className="py-2 pr-3">Medida</th><th className="py-2 pr-3">{aName}</th><th className="py-2">{bName}</th></tr></thead>
          <tbody>{cmp.rows.map((r) => <tr key={r.id} className="border-t border-line tabular-nums"><th scope="row" className="py-1 pr-3 font-normal">{r.label}</th><td className="py-1 pr-3">{shown(r.a)}</td><td className="py-1">{shown(r.b)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
