/**
 * Diagnóstico de acesso aos arquivos oficiais do modelo (etapa 7.1, correção do download).
 *
 * Faz só pedidos pequenos (manifesto de pesos e configuração, poucos KB; HEAD na biblioteca
 * WASM) aos mesmos endereços que o WebLLM usará, e classifica cada falha com precisão:
 * bloqueio pela política de segurança da página (CSP), HTTP 403, HTTP 404, outro HTTP,
 * ou rede/CORS. Não baixa pesos e não usa nenhum serviço pago.
 */
import { modelRecord } from './cache';

export type AccessKind = 'ok' | 'csp' | 'http-403' | 'http-404' | 'http' | 'network';

export interface AccessCheck {
  label: string;
  url: string;
  kind: AccessKind;
  status: number | null;
  detail: string;
}

export interface AccessReport {
  modelId: string;
  ok: boolean;
  checks: AccessCheck[];
  /** Explicação única, em português, da causa principal (null quando tudo está acessível). */
  cause: string | null;
  /** Primeiro manifesto lido com sucesso (para calcular o tamanho sem novo pedido). */
  manifest: unknown;
}

const HOST = (u: string) => {
  try {
    return new URL(u).host;
  } catch {
    return u;
  }
};

export function modelFileUrls(rec: { model: string; model_lib: string }) {
  const base = new URL('resolve/main/', rec.model.endsWith('/') ? rec.model : `${rec.model}/`);
  return {
    manifest: new URL('tensor-cache.json', base).href,
    config: new URL('mlc-chat-config.json', base).href,
    wasm: rec.model_lib,
  };
}

/** Explicação da causa a partir das verificações (pura, testada). */
export function explainAccess(checks: AccessCheck[]): string | null {
  const bad = checks.filter((c) => c.kind !== 'ok');
  if (!bad.length) return null;
  const hosts = [...new Set(bad.map((c) => HOST(c.url)))].join(' e ');
  if (bad.some((c) => c.kind === 'csp'))
    return `Esta página não pode se conectar a ${hosts}: a política de segurança do endereço onde o jogo está aberto (Content-Security-Policy, connect-src) bloqueia esses servidores. Isso acontece, por exemplo, no artifact do claude.ai. O download funciona rodando o jogo localmente (npm run dev ou npm run build + npx vite preview) ou publicado num endereço HTTPS próprio.`;
  if (bad.some((c) => c.kind === 'http-403'))
    return `O servidor ${hosts} recusou o acesso (HTTP 403). Pode ser bloqueio da rede (firewall, proxy, filtro corporativo ou escolar) ou limite temporário do Hugging Face. Tente outra rede ou mais tarde.`;
  if (bad.some((c) => c.kind === 'http-404'))
    return `Arquivo não encontrado em ${hosts} (HTTP 404). O endereço do catálogo desta versão do WebLLM não corresponde aos arquivos publicados; escolha outro modelo e avise para atualizarmos o pacote.`;
  if (bad.some((c) => c.kind === 'http')) return `O servidor ${hosts} respondeu com erro (${bad.map((c) => c.status).filter(Boolean).join(', ')}). Tente novamente em alguns minutos.`;
  return `Sem conexão com ${hosts}. Verifique a internet, VPN, bloqueador de conteúdo ou extensão que filtre requisições (falha de rede ou CORS, sem resposta do servidor).`;
}

interface ProbeDeps {
  fetchImpl?: typeof fetch;
  /** Registro de violações de CSP (padrão: evento `securitypolicyviolation` do documento). */
  listenCsp?: (onBlocked: (uri: string) => void) => () => void;
}

const defaultListen: NonNullable<ProbeDeps['listenCsp']> = (on) => {
  if (typeof document === 'undefined') return () => undefined;
  const h = (e: SecurityPolicyViolationEvent) => on(e.blockedURI);
  document.addEventListener('securitypolicyviolation', h);
  return () => document.removeEventListener('securitypolicyviolation', h);
};

export async function probeModelAccess(modelId: string, deps: ProbeDeps = {}): Promise<AccessReport> {
  const rec = await modelRecord(modelId);
  if (!rec) return { modelId, ok: false, checks: [], cause: 'Modelo ausente do catálogo desta versão do WebLLM.', manifest: null };
  const urls = modelFileUrls(rec);
  const f = deps.fetchImpl ?? fetch;
  const blocked = new Set<string>();
  const stop = (deps.listenCsp ?? defaultListen)((u) => blocked.add(u));
  let manifest: unknown = null;
  const one = async (label: string, url: string, method: 'GET' | 'HEAD', keepJson = false): Promise<AccessCheck> => {
    try {
      const res = await f(url, { method, credentials: 'omit', cache: 'no-store' });
      if (res.ok) {
        if (keepJson) manifest = await res.json().catch(() => null);
        return { label, url, kind: 'ok', status: res.status, detail: `HTTP ${res.status}` };
      }
      const kind: AccessKind = res.status === 403 ? 'http-403' : res.status === 404 ? 'http-404' : 'http';
      return { label, url, kind, status: res.status, detail: `HTTP ${res.status}` };
    } catch (e) {
      // O evento de CSP chega logo após a rejeição; dá uma volta no laço de eventos antes de decidir.
      await new Promise((r) => setTimeout(r, 0));
      const csp = blocked.has(url) || [...blocked].some((b) => b && url.startsWith(b));
      return { label, url, kind: csp ? 'csp' : 'network', status: null, detail: csp ? 'bloqueado pela política de segurança da página' : `sem resposta (${e instanceof Error ? e.message : 'erro'})` };
    }
  };
  try {
    const checks = [
      await one('Manifesto dos pesos (tensor-cache.json)', urls.manifest, 'GET', true),
      await one('Configuração do modelo (mlc-chat-config.json)', urls.config, 'GET'),
      await one('Biblioteca WebGPU do modelo (.wasm)', urls.wasm, 'HEAD'),
    ];
    const cause = explainAccess(checks);
    return { modelId, ok: cause === null, checks, cause, manifest };
  } finally {
    stop();
  }
}

export interface ViewerEnvironment {
  /** Página aberta dentro da visualização do Claude, cuja CSP bloqueia o download de modelos. */
  restricted: boolean;
  reason: string | null;
}

/**
 * Detecta a visualização do Claude (artifact). A política de segurança desse ambiente pertence ao
 * Claude, não ao RPG, e não deve ser contornada: o download só funciona na versão independente.
 * Detecção pelo endereço e pelo build do artifact (rotas em memória); a sondagem de acesso
 * continua sendo a prova final.
 */
export function detectViewerEnvironment(
  hostname: string = typeof location !== 'undefined' ? location.hostname : '',
  routerMode: string | undefined = import.meta.env.VITE_ROUTER,
): ViewerEnvironment {
  const h = hostname.toLowerCase();
  const claudeHost = h === 'claude.ai' || h.endsWith('.claude.ai') || h.endsWith('.claudeusercontent.com') || h.endsWith('.claude.site');
  if (!claudeHost && routerMode !== 'memory') return { restricted: false, reason: null };
  return {
    restricted: true,
    reason:
      'Você está na visualização do Claude. A política de segurança desse ambiente (definida pelo Claude, não pelo RPG) bloqueia huggingface.co e raw.githubusercontent.com, então o download de modelos não funciona aqui. ' +
      'Abra a versão independente do RPG: rodando no seu computador (npm run dev, ou INICIAR-RPG.bat no Windows) ou publicada no GitHub Pages. ' +
      'Para levar sua campanha, use Salvamentos → Exportar aqui e Importar salvamento lá.',
  };
}
