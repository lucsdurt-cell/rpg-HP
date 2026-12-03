# Instruções do mestre (etapa 6)

Arquivo: `src/data/narrative/masterInstructions.ts`. Versão atual: **0.6.0-1**.

| Versão | Mudança |
|---|---|
| 0.6.0-1 | Primeira versão: fatos confirmados invioláveis, sem números mecânicos, só presentes falam, falas do jogador literais, protagonista não é controlado, dados não confiáveis separados, mortos não voltam, segredos protegidos, JSON estrito. |

## Regras para mudar

1. Altere o texto e incremente `MASTER_INSTRUCTIONS_VERSION`.
2. Registre a mudança nesta tabela.
3. Rode `npm run test` (o validador de consistência continua sendo a autoridade final).

## Pacote enviado (`engine/narrative/aiContext.ts`)

`preferencias`, `protagonista` (nome, idade), `cena`, `presentes`, `fatos_confirmados` (ação, resumo do
motor, reações, consequências), `falas_do_jogador` e `dados_nao_confiaveis` (texto do jogador,
memórias, resumo recente). Nenhuma chave, id de armazenamento ou dado de outra campanha.

## Resposta esperada

```json
{ "blocks": [ { "speakerKind": "narrator" | "npc" | "protagonist", "speakerId": "id ou null", "text": "…" } ] }
```

Limites: até 40 blocos, 2 000 caracteres por bloco, 24 000 no total, profundidade ≤ 6.
