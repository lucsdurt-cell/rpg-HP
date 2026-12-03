# Integração WebLLM (etapa 7.1)

O WebLLM roda modelos de linguagem **no navegador do jogador**, via WebGPU, sem servidor, sem
chave e sem custo por uso. Na etapa 7.1 ele passa a ser o provedor **preferido** do mestre
narrativo — nunca obrigatório: sem modelo carregado, o narrador local continua funcionando
exatamente como na etapa 6.

Pacote: `@mlc-ai/web-llm` **0.2.89** (versão exata, conferida em teste contra `package.json`).

## Princípios

- **Nada automático.** Nenhum modelo é baixado nem carregado sem o usuário pedir e confirmar.
  `autoDownload` e `paidAutoCalls` são `z.literal(false)` no esquema: não podem ser ligados.
- **Sem fallback pago.** Se o WebLLM falhar, o jogo volta ao narrador local, nunca a um
  provedor externo.
- **O modelo não muda o estado.** O adaptador devolve só texto; `applyAiNarration` →
  `checkNarration` decide se o texto é aceito. Resultados, tempo e memória continuam no motor.
- **App leve.** A biblioteca (≈6 MB) fica num chunk separado, carregado só por `import()` no
  protótipo, no gerenciador de modelos ou quando já existe um modelo carregado. O menu principal
  e as páginas comuns não a carregam (verificado no navegador: nenhum pedido ao chunk `lib-*`).
- **Pesos fora do repositório e do bundle.** Ficam no cache do navegador.

## Arquivos

| Camada | Arquivo | Papel |
|---|---|---|
| data | `src/data/ai/webllmModels.ts` | Candidatos avaliados (ids reais do catálogo), perfis Leve/Equilibrado/Avançado, licenças a verificar |
| data | `src/data/ai/webllmBattery.ts` | Bateria de avaliação (7 testes) e esquemas JSON enviados ao modelo |
| data | `src/data/rules/webllmRules.ts` | Orçamentos por consumo, margem da janela, tentativas de reparo, temperaturas (versionado) |
| engine | `src/engine/ai/webllmAssess.ts` | Veredito de compatibilidade (provável/incerto/improvável) com motivos |
| engine | `src/engine/ai/compactContext.ts` | Compactação do pacote de narração para a janela de 4096 tokens |
| engine | `src/engine/ai/batteryScoring.ts` | Heurísticas objetivas (português, repetição, termos obrigatórios) |
| services | `src/services/webllm/compat.ts` | Detecção: contexto seguro, `navigator.gpu`, adaptador, limites, shader-f16, cota de armazenamento |
| services | `src/services/webllm/engineClient.ts` | Cliente do worker: um modelo por vez, progresso, cancelar, fila, interromper, liberar, perda de GPU |
| services | `src/services/webllm/engineRegistry.ts` | Registro mínimo consultado pela loja: sem cliente criado, não há modelo e nada do WebLLM entra no pacote inicial |
| services | `src/services/narrative/memoryRetrieval.ts` | Memórias relevantes (recuperação da etapa 5) para o contexto do modelo local |
| services | `src/services/webllm/cache.ts` | Cache oficial (Cache API), tamanho real do download, excluir, armazenamento persistente |
| services | `src/services/webllm/battery.ts`, `json.ts` | Execução da bateria; leitura de JSON com limites e recuperação de cercas |
| services | `src/services/narrative/webllmProvider.ts` | **WebLLMProviderAdapter** (mesmo contrato `ProxyResult` do proxy) |
| workers | `src/workers/webllm.worker.ts` | `WebWorkerMLCEngineHandler` |
| interface | `src/components/webllm/ModelManager.tsx` | Gerenciador de modelos (protótipo e Configurações) |
| interface | `src/pages/lab/WebLlmLabPage.tsx` (+ `webllm/*`) | Protótipo isolado em `/laboratorio/webllm` |

## Fluxo do turno com WebLLM

1. O jogador age; `runTurn` decide tudo e grava o turno com a narração local.
2. `enhanceWithAi` lê a configuração. Se o provedor é `webllm` **e** há modelo pronto nesta aba,
   continua; caso contrário, termina (narração local fica).
3. Se `useMemory` está ligado, `retrieveNarrationMemories` usa a recuperação seletiva da etapa 5
   (presentes, assunto, pendências obrigatórias, visibilidade do jogador, sem segredos) e limita
   ao orçamento do nível de consumo. As memórias vão em `dados_nao_confiaveis.memorias`.
   `buildNarrationRequest` monta o pacote (fatos confirmados, cena, presentes, falas literais,
   dados não confiáveis separados).
4. `compactNarrationRequest` ajusta ao orçamento (ver abaixo). Se não couber, recusa.
5. O adaptador envia `system` + tarefa + `DADOS:` (JSON), com `response_format: json_object` e o
   esquema de narração; Qwen3 recebe `enable_thinking: false`.
6. A resposta passa por: truncamento (`finish_reason = length`), limites de tamanho/profundidade,
   recuperação de cercas de código, esquema Zod e repetição. Falhou → **uma** tentativa de reparo.
7. `applyAiNarration` → `checkNarration` (falas inventadas, NPC ausente, números, injeção,
   contradições com o motor). Recusado → `safe-local` com os motivos.
8. A narração aceita substitui só o texto; uso (tokens informados pelo WebLLM) é contabilizado.

## Otimização de contexto

Janela dos candidatos: 4096 tokens. Orçamento de entrada = `4096 × 0,85 − saída reservada`.
Ordem de redução: memórias (limite e recorte) → resumo recente → situação da cena → (se ainda
exceder) remover memórias, resumo, estilo personalizado, encurtar a situação. **Nunca** removidos:
resultado confirmado, consequências, falas do jogador e presentes. Tudo o que foi descartado é
devolvido em `meta.dropped`.

## Armazenamento

- Pesos, biblioteca wasm e configuração: **Cache API** do WebLLM (`cacheBackend: 'cache'`,
  o backend mais testado). Separado da base IndexedDB do jogo, do localStorage de preferências,
  da memória e do histórico.
- Excluir um modelo chama `deleteModelAllInfoInCache` e nunca toca em campanhas.
- Download interrompido: o WebLLM só grava arquivos completos; a próxima tentativa reaproveita.
- Espaço insuficiente: o erro de cota é traduzido; o protótipo mostra a cota estimada e permite
  pedir armazenamento persistente (`navigator.storage.persist()`) para reduzir despejos.
- Tamanho real do download: soma de `records[].nbytes` em `tensor-cache.json` do repositório do
  modelo (poucos KB, consultado só quando o usuário pede). Sem isso, mostra "não consultado".

## Falhas tratadas

Sem WebGPU / sem adaptador / contexto inseguro (detectado antes), shader-f16 ausente, cota
excedida, falha de rede, worker que para, **perda do dispositivo WebGPU** (worker encerrado,
estado volta a ocioso com mensagem; recarregar o modelo recria tudo), JSON inválido, resposta
truncada, repetição, esquema errado, contexto que não cabe, cancelamento.

## Limitações conhecidas

- A memória de vídeo real não é exposta pelos navegadores: compatibilidade é sempre estimativa
  até a carga real.
- O protótipo não roda dentro do Artifact do claude.ai (o sandbox pode bloquear WebGPU e
  downloads externos). Rode localmente (`npm run dev` ou `npm run build && npx vite preview`) num
  navegador com WebGPU (Chrome/Edge recentes).
- Cânone: a preferência existe, mas depende da biblioteca canônica (etapa 7, pausada).
- Nenhum modelo final escolhido: depende dos testes reais no hardware do usuário.
