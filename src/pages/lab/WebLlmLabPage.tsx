import { useCallback, useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { WEBLLM_PACKAGE_VERSION } from '@/data/ai/webllmModels';
import type { CompatReport } from '@/engine/ai/webllmAssess';
import { newReport, type BatteryReport } from '@/services/webllm/battery';
import { requestPersistentStorage } from '@/services/webllm/cache';
import { detectCompatibility } from '@/services/webllm/compat';
import { BatteryPanel } from './webllm/BatteryPanel';
import { CompatPanel } from './webllm/CompatPanel';
import { ModelManager } from '@/components/webllm/ModelManager';

/**
 * Protótipo isolado do WebLLM (etapa 7.1). Nunca lê nem grava campanhas; nenhum modelo é
 * baixado sem confirmação. Os números exibidos vêm da execução real neste navegador.
 */
export function WebLlmLabPage() {
  const [compat, setCompat] = useState<CompatReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [persistMsg, setPersistMsg] = useState<string | null>(null);
  const [report, setReport] = useState<BatteryReport | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    setCompat(await detectCompatibility());
    setChecking(false);
  }, []);
  useEffect(() => {
    void check();
  }, [check]);

  const persist = async () => {
    const r = await requestPersistentStorage();
    setPersistMsg(r === null ? 'Este navegador não oferece armazenamento persistente.' : r ? 'Concedido: o navegador não deve despejar os modelos por falta de espaço.' : 'Negado pelo navegador; os modelos podem ser removidos se faltar espaço.');
    void check();
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <SectionHeader
        as="h1"
        eyebrow="Ferramenta de teste"
        title="Protótipo WebLLM"
        className="mb-3"
        description={`Avalia modelos de linguagem rodando no seu navegador (WebGPU), com @mlc-ai/web-llm ${WEBLLM_PACKAGE_VERSION}. Nada aqui altera campanhas.`}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone="demo" icon={<FlaskConical aria-hidden className="size-3.5" />}>
          Modo de teste — resultados não são salvos
        </Badge>
        <Link to="/laboratorio" className={buttonClasses('ghost', 'sm')}>
          Laboratório do motor
        </Link>
        <Link to="/configuracoes" className={buttonClasses('ghost', 'sm')}>
          Voltar às configurações
        </Link>
      </div>
      <div className="flex flex-col gap-4">
        <CompatPanel report={compat} checking={checking} onCheck={() => void check()} onPersist={() => void persist()} persistMsg={persistMsg} />
        <ModelManager compat={compat} onLoaded={(i) => setReport(newReport(i.modelId, compat, i.loadMs, i.fromCache))} />
        <BatteryPanel report={report} onReport={setReport} />
      </div>
    </div>
  );
}
