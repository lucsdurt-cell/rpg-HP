/**
 * Candidatos WebLLM avaliados na etapa 7.1. Todos os identificadores vêm de
 * `prebuiltAppConfig.model_list` do pacote @mlc-ai/web-llm (versão fixada em package.json);
 * o teste `webllmModels.test.ts` falha se algum id ou requisito de VRAM divergir do catálogo.
 *
 * Nenhum modelo é escolhido como final antes dos testes reais no navegador do usuário.
 * Licenças: anotadas a partir do conhecimento prévio e marcadas como "verificar no cartão do
 * modelo" — confirme no Hugging Face antes de qualquer uso além do pessoal.
 */
export const WEBLLM_PACKAGE_VERSION = '0.2.89';

export type WebLlmProfileId = 'light' | 'balanced' | 'advanced';

export const WEBLLM_PROFILE_LABEL: Record<WebLlmProfileId, string> = {
  light: 'Leve',
  balanced: 'Equilibrado',
  advanced: 'Avançado',
};

export const WEBLLM_PROFILE_DESCRIPTION: Record<WebLlmProfileId, string> = {
  light: 'Modelos pequenos (≈1–2 GB de memória de vídeo). Rápidos, mas com narrativa mais simples e mais erros de formato.',
  balanced: 'Modelos médios (≈2–3,5 GB). Bom compromisso entre qualidade em português e velocidade em placas comuns.',
  advanced: 'Modelos de 7–8 bilhões de parâmetros (≈4,5–6 GB). Melhor qualidade esperada; exigem placa dedicada ou chip recente.',
};

export interface WebLlmCandidate {
  /** Identificador exato do catálogo WebLLM. */
  id: string;
  name: string;
  profile: WebLlmProfileId;
  /** Cópia de `vram_required_MB` do catálogo (conferida em teste). */
  vramMB: number;
  /** Cópia de `low_resource_required` do catálogo (conferida em teste). */
  lowResource: boolean;
  contextWindow: number;
  /** Cópia de `required_features` contendo 'shader-f16' (conferida em teste). */
  needsShaderF16: boolean;
  family: 'qwen3' | 'llama' | 'gemma' | 'phi' | 'mistral';
  /** Quantização: q4f16_1 (padrão, exige shader-f16 na prática) ou q4f32_1 (alternativa sem f16, mais memória). */
  quantization: 'q4f16_1' | 'q4f32_1';
  /** Qwen3 tem modo de raciocínio; desligado para narrar. */
  supportsThinkingToggle: boolean;
  license: string;
  licenseVerified: false;
  notes: string;
}

export const WEBLLM_CANDIDATES: readonly WebLlmCandidate[] = [
  { id: 'Qwen3-0.6B-q4f16_1-MLC', name: 'Qwen3 0,6B', profile: 'light', vramMB: 1403.34, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Menor candidato; serve para testar a compatibilidade com pouco download.' },
  { id: 'Qwen3-1.7B-q4f16_1-MLC', name: 'Qwen3 1,7B', profile: 'light', vramMB: 2036.66, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Multilíngue; candidato principal do perfil Leve.' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', name: 'Llama 3.2 1B Instruct', profile: 'light', vramMB: 879.04, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'llama', supportsThinkingToggle: false, license: 'Llama 3.2 Community License (verificar no cartão do modelo)', licenseVerified: false, notes: 'Muito leve; português limitado.' },
  { id: 'gemma3-1b-it-q4f16_1-MLC', name: 'Gemma 3 1B', profile: 'light', vramMB: 711.07, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'gemma', supportsThinkingToggle: false, license: 'Gemma Terms of Use (verificar no cartão do modelo)', licenseVerified: false, notes: 'O mais leve da lista.' },
  { id: 'Qwen3-4B-q4f16_1-MLC', name: 'Qwen3 4B', profile: 'balanced', vramMB: 3431.59, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Candidato principal do perfil Equilibrado.' },
  { id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC', name: 'Llama 3.2 3B Instruct', profile: 'balanced', vramMB: 2263.69, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'llama', supportsThinkingToggle: false, license: 'Llama 3.2 Community License (verificar no cartão do modelo)', licenseVerified: false, notes: 'Boa adesão a instruções; português razoável.' },
  { id: 'Phi-4-mini-instruct-q4f16_1-MLC', name: 'Phi-4 mini Instruct', profile: 'balanced', vramMB: 3437.58, lowResource: false, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'phi', supportsThinkingToggle: false, license: 'MIT (verificar no cartão do modelo)', licenseVerified: false, notes: 'Forte em formato estruturado; narrativa a avaliar.' },
  { id: 'Qwen3-8B-q4f16_1-MLC', name: 'Qwen3 8B', profile: 'advanced', vramMB: 5695.78, lowResource: false, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Candidato principal do perfil Avançado.' },
  { id: 'Llama-3.1-8B-Instruct-q4f16_1-MLC', name: 'Llama 3.1 8B Instruct', profile: 'advanced', vramMB: 5001, lowResource: false, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f16_1', family: 'llama', supportsThinkingToggle: false, license: 'Llama 3.1 Community License (verificar no cartão do modelo)', licenseVerified: false, notes: 'Referência de qualidade em inglês; português a avaliar.' },
  { id: 'Mistral-7B-Instruct-v0.3-q4f16_1-MLC', name: 'Mistral 7B Instruct v0.3', profile: 'advanced', vramMB: 4573.39, lowResource: false, contextWindow: 4096, needsShaderF16: true, quantization: 'q4f16_1', family: 'mistral', supportsThinkingToggle: false, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Exige shader-f16 segundo o catálogo.' },
  // Alternativas q4f32_1: para placas/navegadores sem shader-f16. Mais memória, mesmos pesos-base.
  { id: 'Qwen3-0.6B-q4f32_1-MLC', name: 'Qwen3 0,6B (q4f32)', profile: 'light', vramMB: 1924.98, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f32_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Alternativa sem shader-f16 ao Qwen3 0,6B.' },
  { id: 'Qwen3-1.7B-q4f32_1-MLC', name: 'Qwen3 1,7B (q4f32)', profile: 'light', vramMB: 2635.44, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f32_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Alternativa sem shader-f16 ao Qwen3 1,7B.' },
  { id: 'Qwen3-4B-q4f32_1-MLC', name: 'Qwen3 4B (q4f32)', profile: 'balanced', vramMB: 4327.71, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f32_1', family: 'qwen3', supportsThinkingToggle: true, license: 'Apache-2.0 (verificar no cartão do modelo)', licenseVerified: false, notes: 'Alternativa sem shader-f16 ao Qwen3 4B.' },
  { id: 'Llama-3.2-1B-Instruct-q4f32_1-MLC', name: 'Llama 3.2 1B Instruct (q4f32)', profile: 'light', vramMB: 1128.82, lowResource: true, contextWindow: 4096, needsShaderF16: false, quantization: 'q4f32_1', family: 'llama', supportsThinkingToggle: false, license: 'Llama 3.2 Community License (verificar no cartão do modelo)', licenseVerified: false, notes: 'Alternativa sem shader-f16 mais leve.' },
];

export const DEFAULT_PROFILE_CANDIDATE: Record<WebLlmProfileId, string> = {
  light: 'Qwen3-1.7B-q4f16_1-MLC',
  balanced: 'Qwen3-4B-q4f16_1-MLC',
  advanced: 'Qwen3-8B-q4f16_1-MLC',
};

export const findCandidate = (id: string) => WEBLLM_CANDIDATES.find((c) => c.id === id) ?? null;

/** Variante q4f32_1 equivalente (mesmo modelo-base), se estiver na lista avaliada. */
export function f32Alternative(id: string): WebLlmCandidate | null {
  return id.includes('-q4f16_1-') ? findCandidate(id.replace('-q4f16_1-', '-q4f32_1-')) : null;
}
