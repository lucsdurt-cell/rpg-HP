/**
 * Avaliação pura de compatibilidade WebLLM (etapa 7.1). Recebe o relatório coletado pelo
 * serviço `services/webllm/compat.ts` e devolve um veredito com motivos. Nunca afirma
 * certeza: o navegador não informa a memória de vídeo real, então o resultado é sempre
 * "provável", "incerto" ou "improvável", e só a carga real confirma.
 */
export interface CompatReport {
  secureContext: boolean;
  hasWebGpuApi: boolean;
  adapterFound: boolean;
  adapterError: string | null;
  vendor: string | null;
  architecture: string | null;
  description: string | null;
  isFallbackAdapter: boolean | null;
  shaderF16: boolean;
  maxBufferSize: number | null;
  maxStorageBufferBindingSize: number | null;
  /** navigator.deviceMemory (GB, arredondado pelo navegador) ou null. */
  deviceMemoryGB: number | null;
  storageQuotaBytes: number | null;
  storageUsageBytes: number | null;
  storagePersisted: boolean | null;
  crossOriginIsolated: boolean;
  userAgent: string;
}

export type Verdict = 'likely' | 'uncertain' | 'unlikely';

export const VERDICT_LABEL: Record<Verdict, string> = {
  likely: 'Provável',
  uncertain: 'Incerto',
  unlikely: 'Improvável',
};

export interface ModelRequirement {
  id: string;
  vramMB: number;
  lowResource: boolean;
  needsShaderF16: boolean;
  /** Tamanho do download em bytes, quando conhecido. */
  downloadBytes: number | null;
}

export interface Assessment {
  verdict: Verdict;
  reasons: string[];
}

const MB = 1024 * 1024;

/** Pré-requisitos gerais do WebLLM, independentes do modelo. */
export function assessPlatform(r: CompatReport): Assessment {
  const reasons: string[] = [];
  if (!r.secureContext) reasons.push('A página não está em contexto seguro (HTTPS ou localhost); o WebGPU fica indisponível.');
  if (!r.hasWebGpuApi) reasons.push('Este navegador não expõe a API WebGPU.');
  else if (!r.adapterFound) reasons.push(r.adapterError ? `Nenhum adaptador WebGPU: ${r.adapterError}` : 'O navegador não encontrou um adaptador WebGPU (placa sem suporte ou bloqueada).');
  if (reasons.length) return { verdict: 'unlikely', reasons };
  if (r.isFallbackAdapter) reasons.push('O adaptador é de software (fallback); a geração deve ser muito lenta.');
  if (!r.shaderF16) reasons.push('Sem shader-f16: modelos q4f16 (todos os desta lista) podem falhar ao carregar.');
  if (reasons.length) return { verdict: 'uncertain', reasons };
  return { verdict: 'likely', reasons: ['WebGPU disponível com adaptador de hardware.'] };
}

/** Veredito por modelo. Usa só sinais indiretos: a VRAM real não é exposta pelo navegador. */
export function assessModel(r: CompatReport, m: ModelRequirement): Assessment {
  const platform = assessPlatform(r);
  if (platform.verdict === 'unlikely') return platform;
  const reasons = platform.verdict === 'uncertain' ? [...platform.reasons] : [];
  let verdict: Verdict = platform.verdict;
  const downgrade = (to: Verdict) => {
    if (to === 'unlikely' || (to === 'uncertain' && verdict === 'likely')) verdict = to;
  };

  if (m.needsShaderF16 && !r.shaderF16) {
    reasons.push('O catálogo exige shader-f16, que este adaptador não oferece.');
    downgrade('unlikely');
  }
  if (r.maxBufferSize !== null && r.maxBufferSize < 256 * MB) {
    reasons.push('Limite de buffer do adaptador abaixo de 256 MB.');
    downgrade(m.lowResource ? 'uncertain' : 'unlikely');
  }
  if (r.deviceMemoryGB !== null) {
    const needGB = m.vramMB / 1024;
    // deviceMemory é limitado a 8 pelo navegador; só serve para descartar casos claros.
    if (r.deviceMemoryGB < needGB) {
      reasons.push(`O navegador informa cerca de ${r.deviceMemoryGB} GB de memória, abaixo dos ≈${needGB.toFixed(1)} GB pedidos pelo modelo.`);
      downgrade(r.deviceMemoryGB * 1.5 < needGB ? 'unlikely' : 'uncertain');
    }
  } else {
    reasons.push('O navegador não informa a memória do aparelho.');
    downgrade('uncertain');
  }
  if (!m.lowResource) {
    reasons.push('O catálogo não marca este modelo como adequado a aparelhos modestos.');
    downgrade('uncertain');
  }
  if (r.storageQuotaBytes !== null && m.downloadBytes !== null) {
    const free = r.storageQuotaBytes - (r.storageUsageBytes ?? 0);
    if (free < m.downloadBytes * 1.1) {
      reasons.push('Espaço de armazenamento disponível para o site parece insuficiente para o download.');
      downgrade('unlikely');
    }
  }
  reasons.push(`Pede ≈${Math.round(m.vramMB)} MB de memória de vídeo; o navegador não permite confirmar antes de carregar.`);
  return { verdict, reasons };
}

/** Formata bytes em pt-BR (ex.: "1,4 GB"). */
export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: i >= 3 ? 1 : 0 })} ${units[i]}`;
}
