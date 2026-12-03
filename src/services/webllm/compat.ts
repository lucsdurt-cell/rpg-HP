/**
 * Detecção de compatibilidade WebLLM (etapa 7.1, §compatibilidade). Só consulta APIs do
 * navegador: não baixa nada, não cria dispositivo de GPU e não inicializa modelos.
 */
import type { CompatReport } from '@/engine/ai/webllmAssess';

interface GpuAdapterLike {
  features: { has(name: string): boolean };
  limits: { maxBufferSize?: number; maxStorageBufferBindingSize?: number };
  info?: { vendor?: string; architecture?: string; description?: string; isFallbackAdapter?: boolean };
  isFallbackAdapter?: boolean;
}
interface GpuLike {
  requestAdapter(opts?: { powerPreference?: 'high-performance' | 'low-power' }): Promise<GpuAdapterLike | null>;
}

const textOrNull = (s: string | undefined) => (s && s.trim() ? s.trim() : null);

export async function detectCompatibility(nav: Navigator = navigator, win: Window = window): Promise<CompatReport> {
  const gpu = (nav as unknown as { gpu?: GpuLike }).gpu;
  const report: CompatReport = {
    secureContext: win.isSecureContext,
    hasWebGpuApi: !!gpu,
    adapterFound: false,
    adapterError: null,
    vendor: null,
    architecture: null,
    description: null,
    isFallbackAdapter: null,
    shaderF16: false,
    maxBufferSize: null,
    maxStorageBufferBindingSize: null,
    deviceMemoryGB: typeof (nav as Navigator & { deviceMemory?: number }).deviceMemory === 'number' ? (nav as Navigator & { deviceMemory?: number }).deviceMemory! : null,
    storageQuotaBytes: null,
    storageUsageBytes: null,
    storagePersisted: null,
    crossOriginIsolated: !!win.crossOriginIsolated,
    userAgent: nav.userAgent,
  };
  if (gpu) {
    try {
      const adapter = (await gpu.requestAdapter({ powerPreference: 'high-performance' })) as GpuAdapterLike | null;
      if (adapter) {
        report.adapterFound = true;
        report.vendor = textOrNull(adapter.info?.vendor);
        report.architecture = textOrNull(adapter.info?.architecture);
        report.description = textOrNull(adapter.info?.description);
        report.isFallbackAdapter = adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter ?? null;
        report.shaderF16 = adapter.features.has('shader-f16');
        report.maxBufferSize = adapter.limits.maxBufferSize ?? null;
        report.maxStorageBufferBindingSize = adapter.limits.maxStorageBufferBindingSize ?? null;
      }
    } catch (e) {
      report.adapterError = e instanceof Error ? e.message.slice(0, 200) : 'erro desconhecido';
    }
  }
  try {
    if (nav.storage?.estimate) {
      const est = await nav.storage.estimate();
      report.storageQuotaBytes = est.quota ?? null;
      report.storageUsageBytes = est.usage ?? null;
    }
    if (nav.storage?.persisted) report.storagePersisted = await nav.storage.persisted();
  } catch {
    // estimativa indisponível: fica null ("não informado")
  }
  return report;
}
