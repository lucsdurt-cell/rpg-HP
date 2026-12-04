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

## Versão 0.7.2-1 (etapa 7.2)

- Regras 8–10: não repetir o que já foi apresentado, respeitar os fatos críticos, nunca resolver
  decisão pendente.
- `PASSAGE_TASK`: reescrever a cena de uma passagem em prosa corrida, texto simples (sem JSON e sem
  `<think>`), com a extensão alvo. Prompt montado por `buildPassagePrompt`
  (`engine/narrative/passageText.ts`).
- Pacote: `continuidade` (fatos críticos, nunca descartado), `dados_nao_confiaveis.resumo_hierarquico`
  e `nao_repetir` (descartados primeiro pela compactação).

## Versão 0.7.3-1 (etapa 7, lore)

- Abertura: o narrador conta histórias "no mundo bruxo dos livros, com personagens e acontecimentos
  da própria campanha".
- Regra 10 nova: `epoca` e `dados_nao_confiaveis.trechos_de_referencia` são referências do cânone
  (nomes, lugares, costumes, clima da época); não copiar frases, não antecipar o futuro, não tratar
  como acontecido na campanha o que não está em `continuidade`. A antiga regra 10 (JSON) passou a 11.
- Pacote: `epoca` (`engine/lore/canon.ts#epochFor`) e, só no WebLLM com livros importados,
  `trechos_de_referencia`. A compactação descarta primeiro os trechos e depois a época.
