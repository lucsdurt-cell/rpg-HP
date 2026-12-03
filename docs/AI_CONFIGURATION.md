# Configuração do provedor narrativo

Guardada no localStorage em `wwrpg:narrative-provider:v2` (esquema `providerConfigSchema`,
`src/services/validation/aiSchemas.ts`). Nunca contém chaves.

## Padrão (etapa 7.1, §2)

| Campo | Padrão | Observação |
|---|---|---|
| `kind` | `webllm` | Sem modelo carregado, o narrador local é usado |
| `webllm.modelId` | `null` | Nenhum modelo pré-escolhido |
| `webllm.profile` | `balanced` | Leve / Equilibrado / Avançado |
| `webllm.detail` | `immersive` | Conciso / Equilibrado / Imersivo |
| `webllm.useMemory` | `true` | Memórias relevantes (recuperação seletiva da etapa 5) vão ao modelo local como dados |
| `webllm.useCanon` | `true` | Depende da biblioteca canônica (etapa 7, pausada) |
| `webllm.useNpcContext` | `true` | Envia papel e temperamento dos presentes |
| `webllm.consumption` | `balanced` | Orçamentos em `data/rules/webllmRules.ts` |
| `webllm.paidAutoCalls` | `false` | Literal: não pode ser ligado |
| `webllm.autoDownload` | `false` | Literal: não pode ser ligado |
| `maxCallsPerSession` | 60 | Vale para qualquer provedor |

## Migração 1 → 2

- Lê `wwrpg:narrative-provider:v1` quando o formato 2 não existe; a cópia antiga fica intacta.
- `proxy` continua `proxy` (escolha explícita). `local` vira `webllm` sem modelo: comportamento
  idêntico até o jogador carregar um modelo.
- Configuração adulterada (campos extras, tipos errados) volta ao padrão; proxy com endereço
  inseguro vira `local`.

## Onde mudar

Configurações → "Narrador e inteligência artificial". O gerenciador de modelos só é carregado ao
clicar em "Gerenciar modelos".
