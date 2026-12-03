# Etapa 7.1 — WebLLM como motor principal

Alteração oficial: o WebLLM (modelo local no navegador) passa a ser o provedor preferido do
mestre narrativo, com protótipo isolado antes da integração final. Detalhes técnicos em
[`WEBLLM_INTEGRATION.md`](WEBLLM_INTEGRATION.md).

## Estado

| Requisito | Estado |
|---|---|
| Pacote oficial `@mlc-ai/web-llm` com versão fixa e documentação conferida | ✅ 0.2.89 |
| Ids de modelos só do `prebuiltAppConfig.model_list` | ✅ conferidos em teste |
| Licenças verificadas | ⚠️ anotadas e marcadas "verificar no cartão do modelo" (sem acesso ao Hugging Face aqui) |
| Perfis Leve / Equilibrado / Avançado | ✅ candidatos definidos; **nenhum modelo final escolhido** |
| Protótipo isolado (compatibilidade, carga, velocidade, memória, qualidade PT-BR, ação livre, JSON, regras, diálogo, recuperação de contexto, sessão longa) | ✅ página `/laboratorio/webllm`; **medições reais pendentes** (rodam no navegador do usuário) |
| Worker com streaming, cancelar, liberar, falhas, perda de GPU, encerramento seguro, fila | ✅ (testado com motor simulado) |
| Gerenciador de modelos (lista, requisitos, tamanho, download autorizado com progresso, cancelar, cache, excluir, trocar, liberar memória) | ✅ protótipo e Configurações |
| Detecção de compatibilidade com incerteza declarada | ✅ |
| Armazenamento separado, cota, despejo, download interrompido | ✅ |
| Otimização de contexto com fatos críticos preservados | ✅ |
| JSON + validação + reparo (inválido, truncado, repetição; contradições e alucinações pelo validador da etapa 6) | ✅ |
| Adaptador WebLLM no contrato existente, sem alterar estado | ✅ |
| Configuração §2 (imersivo, memória, cânone, NPC, equilibrado, sem pagos/downloads automáticos) | ✅ formato 2 com migração do formato 1 |
| Download com causa precisa (CSP, 403, 404, rede), "Tentar novamente", fallback do worker, alternativas q4f32_1, teste de geração em PT-BR | ✅ v0.7.1-alpha.3; **download e inferência reais pendentes** no computador do usuário |
| Memória no contexto | ✅ recuperação seletiva da etapa 5 (v0.7.1-alpha.2) |
| Cânone no contexto | ⏳ depende da biblioteca canônica (etapa 7, pausada) |
| Provedores alternativos (OpenAI, Anthropic, Gemini, Groq, OpenRouter, Ollama, modo manual) | ⏳ hoje: narrador local, WebLLM e proxy próprio (Anthropic). Os demais dependem da especificação original da 7.1 |
| Relatório comparativo por modelo | ⏳ depende dos relatórios exportados pelo usuário |

## Como rodar o protótipo

1. `npm install` e `npm run dev` (ou `npm run build && npx vite preview`).
2. Abra `http://localhost:5173/laboratorio/webllm` no Chrome ou Edge com WebGPU.
3. Veja o relatório de compatibilidade. Em "Modelos", use "Testar acesso e tamanho" e depois
   "Baixar e carregar…" (pede confirmação). Comece por **Qwen3 0,6B** para testar com pouco download.
4. Em "Bateria de avaliação", "Rodar todos". Dê sua nota 1–5 a cada teste e use
   "Exportar relatório (JSON)". Esse arquivo é a fonte do relatório comparativo.

## Saves

Nenhuma mudança no formato das campanhas. A configuração do provedor (localStorage) foi para o
formato 2 (`wwrpg:narrative-provider:v2`); o formato 1 é migrado e mantido como backup.

## Correção do download (v0.7.1-alpha.3)

Sintoma: "Download indisponível" para `Qwen3-4B-q4f16_1-MLC` nas Configurações.
Causa: a CSP do artifact do claude.ai (`connect-src 'self' blob: …`) bloqueia huggingface.co e
raw.githubusercontent.com; a consulta de tamanho falhava e a mensagem era genérica. O id, a
versão (0.2.89) e os arquivos oficiais estão corretos. Detalhes e fluxo em
[`WEBLLM_INTEGRATION.md`](WEBLLM_INTEGRATION.md#download-diagnóstico-e-causa-do-download-indisponível-v071-alpha3).

### Testes a fazer no computador do usuário

Como abrir o RPG fora do Claude (Windows/Chrome e GitHub Pages): [`EXECUTAR_FORA_DO_CLAUDE.md`](EXECUTAR_FORA_DO_CLAUDE.md).


1. Dois cliques em `INICIAR-RPG.bat` (ou `npm install` e `npm run local`); abrir `http://localhost:5173` no Chrome ou Edge atualizado.
2. Configurações → provedor WebLLM → "Gerenciar modelos" → no Qwen3 4B, "Testar acesso e tamanho".
   Esperado: ✓ nos três arquivos e cerca de 2,3 GB.
3. (Recomendado antes do 4B) Qwen3 0,6B: "Baixar e carregar…" → confirmar. Acompanhar a barra de
   progresso; no DevTools, aba Rede, devem aparecer pedidos a huggingface.co e
   raw.githubusercontent.com com status 200, e o Console sem erros vermelhos.
4. Com o modelo pronto, "Testar geração em português": o texto deve sair em português, com tempo e
   tokens/s.
5. Repetir o passo 3 com o Qwen3 4B (≈ 2,3 GB).
6. História: jogar um turno com WebLLM ligado. O relatório do turno deve indicar a narração do
   modelo (`webllm:<id>`), com o resultado mecânico igual ao do narrador local.
7. Recarregar a página e carregar o mesmo modelo: deve vir do cache, sem baixar de novo.
8. Se aparecer erro de shader-f16 ou de dispositivo, testar `Qwen3-4B-q4f32_1-MLC` (ou o 1,7B).
9. `/laboratorio/webllm` → "Rodar todos" → notas → "Exportar relatório (JSON)" e enviar o arquivo.
