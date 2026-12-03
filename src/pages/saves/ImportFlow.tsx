import { useId, useRef, useState } from 'react';
import { CheckCircle2, FileUp, TriangleAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { OptionCards } from '@/components/forms/OptionCards';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import * as actions from '@/services/persistence/actions';
import type { ImportMode, ImportPreview, ImportStage } from '@/services/persistence/transfer';
import type { CampaignMeta } from '@/services/validation/persistenceSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

const STAGE_LABEL: Record<ImportStage, string> = {
  reading: 'Lendo o arquivo…',
  decompressing: 'Descompactando…',
  parsing: 'Interpretando o conteúdo…',
  validating: 'Validando estrutura e soma de verificação…',
  migrating: 'Migrando de versões antigas, se necessário…',
  checking: 'Verificando consistência…',
  writing: 'Gravando com segurança…',
};

type Step = { kind: 'pick' } | { kind: 'busy'; stage: ImportStage } | { kind: 'preview'; p: ImportPreview } | { kind: 'done'; meta: CampaignMeta } | { kind: 'error'; message: string };

/**
 * Importação (§34): ler → validar → prévia → confirmar. Nada é gravado antes da confirmação; o
 * arquivo nunca é executado (somente dados JSON validados).
 */
export function ImportFlow() {
  const navigate = useNavigate();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: 'pick' });
  const [mode, setMode] = useState<ImportMode>('new');

  if (!actions.persistenceAvailable())
    return <p className="text-sm text-warning">O armazenamento local (IndexedDB) não está disponível neste navegador ou modo de navegação: não é possível importar campanhas aqui.</p>;

  async function read(file: File) {
    setStep({ kind: 'busy', stage: 'reading' });
    try {
      const p = await actions.readImport(file, (stage) => setStep({ kind: 'busy', stage }));
      setMode(p.existing ? 'copy' : 'new');
      setStep({ kind: 'preview', p });
    } catch (e) {
      setStep({ kind: 'error', message: e instanceof Error ? e.message : 'Falha ao ler o arquivo.' });
    }
  }

  async function commit(p: ImportPreview) {
    setStep({ kind: 'busy', stage: 'writing' });
    try {
      const meta = await actions.commitImport(p, mode, (stage) => setStep({ kind: 'busy', stage }));
      setStep({ kind: 'done', meta });
    } catch (e) {
      setStep({ kind: 'error', message: e instanceof Error ? e.message : 'Falha ao gravar. Nada foi alterado.' });
    }
  }

  if (step.kind === 'pick' || step.kind === 'error')
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm leading-relaxed text-ink-secondary">
          Escolha um arquivo exportado por este jogo (<code>.json</code> ou <code>.json.gz</code>). O conteúdo é validado (estrutura, versão e soma de verificação) e
          você vê uma prévia antes de qualquer gravação. Arquivos de versões mais novas do jogo são recusados.
        </p>
        <p className="text-sm leading-relaxed text-ink-secondary">
          Salvamentos ficam guardados só neste navegador: outro navegador, outro aparelho ou o modo anônimo não os enxergam. Para continuar em outro aparelho, exporte a
          campanha em Salvamentos, transfira o arquivo (cabo, e-mail, pen drive) e importe aqui. Não é preciso conta nem nuvem.
        </p>
        <label htmlFor={inputId} className="flex cursor-pointer flex-col items-center gap-2 rounded-ww border border-dashed border-line-control p-6 text-center hover:border-accent">
          <FileUp aria-hidden className="size-8 text-accent" />
          <span className="font-medium text-ink">Selecionar arquivo da campanha</span>
          <span className="text-xs text-ink-muted">Limite: 64 MB. Nada é enviado para servidores.</span>
        </label>
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept=".json,.gz,application/json,application/gzip"
          className="ww-sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void read(f);
          }}
        />
        {step.kind === 'error' && (
          <p role="alert" className="flex gap-2 rounded-ww border border-danger/60 p-3 text-sm text-danger">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="block">Importação recusada</strong>
              {step.message}
            </span>
          </p>
        )}
      </div>
    );

  if (step.kind === 'busy')
    return (
      <p role="status" className="text-sm text-info">
        {STAGE_LABEL[step.stage]}
      </p>
    );

  if (step.kind === 'done')
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="flex items-center gap-2 text-success">
          <CheckCircle2 aria-hidden className="size-5" /> Campanha “{step.meta.name}” importada.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void useCampaignStore.getState().load(step.meta.id).then((ok) => ok && navigate('/campanha'))}>
            Abrir campanha
          </Button>
          <Button variant="ghost" onClick={() => navigate('/carregar')}>
            Ver campanhas
          </Button>
          <Button variant="ghost" onClick={() => setStep({ kind: 'pick' })}>
            Importar outro arquivo
          </Button>
        </div>
      </div>
    );

  const p = step.p;
  const s = p.summary;
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <h2 className="font-display text-lg text-heading">{s.name}</h2>
        <dl className="mt-2 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
          {(
            [
              ['Personagem', s.protagonist],
              ['Data no mundo', s.date],
              ['Rank', s.rank],
              ['Exportada em', new Date(s.exportedAt).toLocaleString('pt-BR')],
              ['Versão do jogo no arquivo', s.appVersion],
              ...Object.entries(s.counts).map(([k, v]) => [k[0]!.toUpperCase() + k.slice(1), String(v)] as [string, string]),
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k} className="flex gap-1.5">
              <dt className="text-ink-muted">{k}:</dt>
              <dd className="text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      {p.warnings.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm text-warning">
          {p.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <OptionCards<ImportMode>
        legend="Como importar"
        value={mode}
        onChange={setMode}
        columns={1}
        options={[
          { value: 'new', label: 'Nova campanha', description: 'Usa o identificador do arquivo.', disabled: !!p.existing, disabledReason: 'Já existe uma campanha com este identificador neste navegador.' },
          { value: 'copy', label: 'Importar como cópia', description: 'Cria uma campanha independente com novo identificador. Nada existente é alterado.' },
          {
            value: 'replace',
            label: 'Substituir a existente',
            description: 'Troca o estado da campanha existente pelo do arquivo. Antes, um backup fixado é criado automaticamente.',
            disabled: !p.existing,
            disabledReason: 'Não há campanha com este identificador para substituir.',
          },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void commit(p)}>
          Confirmar importação
        </Button>
        <Button variant="ghost" onClick={() => setStep({ kind: 'pick' })}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
