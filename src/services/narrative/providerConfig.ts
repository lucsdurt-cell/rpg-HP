/**
 * Configuração do provedor narrativo (etapa 6, §97–§99; formato 2 na etapa 7.1). Guardada no localStorage versionado,
 * SEM segredos: a chave da API fica só no servidor proxy (variável de ambiente). Endereços com
 * credenciais embutidas são recusados.
 */
import { safeLocalStorage } from '@/services/storage/safeStorage';
import { DEFAULT_PROVIDER_CONFIG, migrateProviderConfigV1, providerConfigSchema, providerConfigV1Schema, type ProviderConfig } from '@/services/validation/aiSchemas';

/** Chave do formato 2 (etapa 7.1). A chave do formato 1 é lida para migrar e nunca apagada. */
export const PROVIDER_CONFIG_KEY = 'wwrpg:narrative-provider:v2';
export const PROVIDER_CONFIG_KEY_V1 = 'wwrpg:narrative-provider:v1';

const SECRET = /(sk-[a-z0-9_-]{8,}|api[_-]?key|token=|secret|bearer\s)/i;

export function validateEndpoint(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const v = raw.trim();
  if (!v) return { ok: false, error: 'Informe o endereço do proxy.' };
  if (SECRET.test(v)) return { ok: false, error: 'O endereço parece conter uma chave. Chaves ficam só no servidor proxy, nunca no navegador.' };
  let u: URL;
  try {
    u = new URL(v, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  } catch {
    return { ok: false, error: 'Endereço inválido.' };
  }
  if (u.username || u.password) return { ok: false, error: 'O endereço não pode conter usuário ou senha.' };
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return { ok: false, error: 'Use https (ou http apenas em localhost).' };
  return { ok: true, url: u.toString() };
}

export function loadProviderConfig(): ProviderConfig {
  const ls = safeLocalStorage();
  try {
    const raw = ls?.getItem(PROVIDER_CONFIG_KEY);
    if (raw) {
      const p = providerConfigSchema.safeParse(JSON.parse(raw));
      if (!p.success) return DEFAULT_PROVIDER_CONFIG;
      return sanitize(p.data);
    }
  } catch {
    return DEFAULT_PROVIDER_CONFIG;
  }
  // Sem formato 2: tenta migrar o formato 1 (etapa 6). A cópia antiga fica como backup.
  try {
    const old = ls?.getItem(PROVIDER_CONFIG_KEY_V1);
    if (!old) return DEFAULT_PROVIDER_CONFIG;
    const p1 = providerConfigV1Schema.safeParse(JSON.parse(old));
    if (!p1.success) return DEFAULT_PROVIDER_CONFIG;
    const migrated = sanitize(migrateProviderConfigV1(p1.data));
    try {
      ls?.setItem(PROVIDER_CONFIG_KEY, JSON.stringify(migrated));
    } catch {
      // sem espaço: usa a migração só em memória
    }
    return migrated;
  } catch {
    return DEFAULT_PROVIDER_CONFIG;
  }
}

function sanitize(c: ProviderConfig): ProviderConfig {
  if (c.kind === 'proxy' && !validateEndpoint(c.endpoint).ok) return { ...c, kind: 'local' };
  return c;
}

export function saveProviderConfig(c: ProviderConfig): { ok: true } | { ok: false; error: string } {
  const p = providerConfigSchema.safeParse(c);
  if (!p.success) return { ok: false, error: 'Configuração inválida.' };
  if (p.data.kind === 'proxy') {
    const e = validateEndpoint(p.data.endpoint);
    if (!e.ok) return e;
    if (!p.data.acknowledgedCosts) return { ok: false, error: 'Confirme que entende que o provedor externo pode cobrar por uso.' };
  }
  try {
    safeLocalStorage()?.setItem(PROVIDER_CONFIG_KEY, JSON.stringify(p.data));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Não foi possível salvar neste navegador.' };
  }
}
