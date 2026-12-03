# Provedores de IA do mestre narrativo

A IA nunca decide resultados: só reescreve o texto de um turno já confirmado pelo motor, e o
texto passa pelo validador de consistência (`checkNarration`). Qualquer falha mantém a narração
local. Todos os provedores devolvem o mesmo contrato (`ProxyResult`).

| Provedor | Onde roda | Custo | Chave | Estado |
|---|---|---|---|---|
| **WebLLM** (preferido) | Navegador do jogador (WebGPU, worker) | Gratuito | Nenhuma | ✅ etapa 7.1 — [WEBLLM_INTEGRATION.md](WEBLLM_INTEGRATION.md) |
| Narrador local | Navegador, sem modelo | Gratuito | Nenhuma | ✅ etapa 6 (sempre disponível como reserva) |
| Proxy próprio | `server/narrative-proxy.mjs` (hoje chama a API da Anthropic) | Pago pelo dono da chave | Só no servidor (variável de ambiente) | ✅ etapa 6 |
| OpenAI, Gemini, Groq, OpenRouter | — | — | — | ⏳ previstos; aguardam a especificação original da etapa 7.1 |
| Ollama (local por HTTP) | — | — | — | ⏳ previsto |
| Modo manual | — | — | — | ⏳ previsto |

Regras comuns:
- Nenhum provedor pago é usado sem escolha explícita do jogador e confirmação de custos.
- Não há troca automática para provedor pago quando o WebLLM falha.
- Chaves nunca no navegador nem em `VITE_*`.
