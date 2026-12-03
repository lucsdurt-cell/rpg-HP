# Testes da camada de IA

## Automatizados (sem GPU, sem rede)

| Arquivo | Cobre |
|---|---|
| `webllm.test.ts` | Versão fixada; cada candidato existe no catálogo oficial com VRAM, `low_resource`, janela e shader-f16 iguais; veredito de compatibilidade (contexto inseguro, sem WebGPU, fallback, sem f16, memória desconhecida, cota); heurísticas (PT-BR × inglês × PT-PT, repetição, termos, estatística sem amostras = null); JSON direto/recuperado/inválido; manifesto de tamanho; cliente do motor simulado: modelo fora da lista, progresso + streaming + métricas + liberar, fila (uma geração por vez), cancelar carga encerra o worker, perda de dispositivo, erros traduzidos |
| `webllmProvider.test.ts` | Compactação (cabe no orçamento, informa descartes, nunca remove fatos críticos, recusa se não couber); adaptador: sem modelo não gera, contrato do proxy, JSON mode, reparo único, truncamento, repetição, dados como DADOS, contexto de NPC desligável |
| `webllmStore.test.ts` | Loja com WebLLM: sem modelo narra localmente sem carregar/baixar; resposta inválida → turno confirmado, `safe-local`, falha contabilizada, 1 reparo; promessa ativa entra nas memórias do contexto com a opção ligada e não entra com ela desligada |
| `narrativeAi.test.ts` | Padrão WebLLM sem modelo; migração 1 → 2 (proxy preservado, backup, local → webllm); recusa de download e chamadas pagas automáticas; testes da etapa 6 |

## Reais (no navegador do usuário)

Página `/laboratorio/webllm`. Mede tempo de carga (relógio do navegador), tempo até o primeiro
trecho, velocidade de pré-processamento e decodificação (`usage.extra` do WebLLM), e roda a
bateria de 7 testes com verificações objetivas + nota humana. O relatório JSON exportado é a
única fonte aceita para números de desempenho. **Nenhum benchmark foi executado neste ambiente**
(sem GPU; o Hugging Face está bloqueado pela rede do contêiner).

Verificado em Chromium sem GPU (adaptador de software SwiftShader): a página abre, o relatório
indica "Incerto" (adaptador de software, sem shader-f16) e nenhum pedido externo é feito ao abrir.

## Download de modelos (v0.7.1-alpha.3)

Automatizado: `webllmDownload.test.ts` (9 testes) cobre as URLs oficiais derivadas do catálogo,
as alternativas q4f32_1, a sondagem (tudo acessível, CSP, rede, 403, 404, 503), a tradução das
falhas da biblioteca, o fallback do worker para a thread principal e a nova tentativa.

Navegador (Chromium sem GPU, adaptador SwiftShader, `vite preview`), com respostas simuladas por
rota do Playwright, porque o contêiner não alcança o Hugging Face:

| Cenário | Resultado observado |
|---|---|
| CSP igual à do artifact (`connect-src 'self' blob:`) | Console: "violates the following Content Security Policy directive". Interface: mensagem de CSP citando o artifact e `npm run dev`, com "Tentar novamente" |
| huggingface.co responde 403 | Mensagem de 403 (firewall, proxy ou limite do Hugging Face) e "Tentar novamente" |
| Sem rede | Mensagem de falha de conexão/CORS e "Tentar novamente" |
| Arquivos acessíveis, biblioteca `.wasm` responde 404 no download | Diálogo com o tamanho real; confirmado, o próprio WebLLM pediu o `.wasm` oficial; a falha virou "Um arquivo do modelo não pôde ser baixado…" com "Tentar novamente" |

Não testado aqui (precisa do computador do usuário): download real dos pesos, carga em GPU,
geração em português e turno da História com o modelo. Roteiro em `ETAPA_07_1.md`.
