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
| Memória no contexto | ✅ recuperação seletiva da etapa 5 (v0.7.1-alpha.2) |
| Cânone no contexto | ⏳ depende da biblioteca canônica (etapa 7, pausada) |
| Provedores alternativos (OpenAI, Anthropic, Gemini, Groq, OpenRouter, Ollama, modo manual) | ⏳ hoje: narrador local, WebLLM e proxy próprio (Anthropic). Os demais dependem da especificação original da 7.1 |
| Relatório comparativo por modelo | ⏳ depende dos relatórios exportados pelo usuário |

## Como rodar o protótipo

1. `npm install` e `npm run dev` (ou `npm run build && npx vite preview`).
2. Abra `http://localhost:5173/laboratorio/webllm` no Chrome ou Edge com WebGPU.
3. Veja o relatório de compatibilidade. Em "Modelos", use "Consultar tamanho" e depois
   "Baixar e carregar…" (pede confirmação). Comece por **Qwen3 0,6B** para testar com pouco download.
4. Em "Bateria de avaliação", "Rodar todos". Dê sua nota 1–5 a cada teste e use
   "Exportar relatório (JSON)". Esse arquivo é a fonte do relatório comparativo.

## Saves

Nenhuma mudança no formato das campanhas. A configuração do provedor (localStorage) foi para o
formato 2 (`wwrpg:narrative-provider:v2`); o formato 1 é migrado e mantido como backup.
