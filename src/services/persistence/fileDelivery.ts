/**
 * Entrega de arquivos gerados (exportação de campanha, diagnóstico) ao jogador.
 *
 * Versão independente: link de download comum do navegador.
 * Visualização do Claude (artifact): a página não pode baixar diretamente; usa a capacidade
 * oficial `downloads` (`claude.use("downloads")`), que pede confirmação ao jogador. Essa capacidade
 * só aceita algumas extensões (json sim, gz não), por isso a exportação lá sai sem compressão.
 */

interface DownloadsApi {
  save(req: { filename: string; data: Blob }): Promise<{ status: 'saved' | 'delivered' }>;
}
interface ClaudeHost {
  use(name: string): Promise<unknown>;
}

function claudeHost(): ClaudeHost | null {
  const c = (globalThis as { claude?: Partial<ClaudeHost> }).claude;
  return c && typeof c.use === 'function' ? (c as ClaudeHost) : null;
}

/** Página aberta na visualização do Claude (runtime presente ou build do artifact). */
export function inClaudeViewer(): boolean {
  return claudeHost() !== null || import.meta.env.VITE_ROUTER === 'memory';
}

const DOWNLOAD_ERRORS: Record<string, string> = {
  declined: 'Download cancelado: a confirmação foi recusada ou expirou.',
  rate_limited: 'Já há uma confirmação de download aberta. Responda a ela e tente de novo.',
  rejected_extension: 'A visualização do Claude não aceita este tipo de arquivo.',
  host_unavailable: 'Este aplicativo do Claude não consegue salvar arquivos. Abra o artifact num navegador de computador.',
};

export type DeliveryResult = { via: 'claude' | 'browser' };

/** Entrega o arquivo. Na visualização do Claude rejeita com mensagem clara se não for salvo. */
export async function deliverFile(blob: Blob, filename: string): Promise<DeliveryResult> {
  const host = claudeHost();
  if (host) {
    let api: DownloadsApi | null = null;
    try {
      api = (await host.use('downloads')) as DownloadsApi | null;
    } catch {
      api = null;
    }
    if (api) {
      try {
        await api.save({ filename, data: blob });
        return { via: 'claude' };
      } catch (e) {
        const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
        throw new Error(DOWNLOAD_ERRORS[code] ?? 'A visualização do Claude não permitiu salvar o arquivo aqui. Use a versão independente do RPG para exportar.');
      }
    }
  }
  browserDownload(blob, filename);
  return { via: 'browser' };
}

function browserDownload(blob: Blob, filename: string) {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
