# Integração com IA (etapa 6)

**Estado honesto:** o jogo funciona inteiro com o narrador local, sem rede e sem custos. A integração
com um modelo externo está implementada (proxy + validação) e coberta por testes com respostas
**simuladas**; ela **nunca foi executada contra um modelo real** neste projeto, porque isso exige
credenciais. Não marque como concluída antes de um teste real.

## Arquitetura

```
navegador ── POST JSON (sem chave) ──► server/narrative-proxy.mjs ──► API do modelo
   ▲                                          │ (chave só no servidor)
   └──── envelope { ok, data, usage } ◄───────┘
```

- **Configuração** (`services/narrative/providerConfig.ts`, localStorage `wwrpg:narrative-provider:v1`):
  tipo (`local`/`proxy`), endereço do proxy, tempo máximo, limite de chamadas por sessão, aceite de
  custos. Endereços com chave, usuário/senha ou http fora de localhost são recusados.
- **Nada de `VITE_*` com segredos**; o navegador nunca conhece a chave.
- **Proxy** (`server/`): Node 20+, SDK oficial `@anthropic-ai/sdk`, modelo padrão `claude-opus-5-5`
  (configurável por `NARRATIVE_MODEL`), saída JSON estrita (`output_config.format`), fallback do
  servidor em recusas, origens permitidas, limite por minuto, corpo ≤ 64 KB, erros sem detalhes
  internos. Ver `server/README.md` e `server/.env.example`.
- **O que a IA faz:** só reescreve o TEXTO de um turno já confirmado. Resultado, sorteios, tempo,
  memória e atributos ficam iguais. A interpretação por IA tem contrato no motor (`proposedIntent`
  validado pelo esquema e pelo catálogo), mas o proxy desta etapa só narra.
- **Falhas** (offline, tempo esgotado, HTTP, JSON inválido, recusa, inconsistência): a narração local
  permanece, marcada como `safe-local`, e o jogador vê um aviso curto.
- **Uso:** chamadas, falhas e tokens informados pelo provedor ficam em `state.narrative.usage`. O jogo
  não estima preços (valores mudam; consulte o provedor).

## Etapa 7.2 — passagens

Só o WebLLM reescreve passagens (`services/narrative/webllmPassage.ts`), cena a cena, em segundo
plano, com streaming de texto simples ("Mostrar o texto do modelo local enquanto é escrito") e botão
"Parar". O proxy continua reescrevendo apenas turnos. Sem modelo carregado, tudo funciona com o
narrador local. Não testado com modelo real (apenas respostas simuladas).
