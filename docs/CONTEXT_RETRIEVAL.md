# Recuperação seletiva de contexto (etapa 5)

Prepara o pacote que o futuro mestre narrativo (etapa 6) receberá a cada cena. **Nesta etapa não há
chamada a nenhuma IA**: a função é pura, determinística, testada e documentada para ser usada depois.

Código: `engine/memory/relevance.ts` (pontuação), `engine/memory/context.ts` (montagem e
orçamento), `services/persistence/memoryDb.ts → buildNarrativeContext` (busca por índice).
Parâmetros: `data/rules/memoryRules.ts` (`RelevanceWeights`, `DiversityRules`, `ContextBudget`).

## 1. Pedido

```ts
{ campaignId, viewer, situation, at, location, present: string[], subject, objective, limit, budgetChars? }
```

`situation`: conversa, pesquisa, treino, promessa, projeto, histórico, decisão ou geral. O
observador (`viewer`) define o que pode entrar: o pacote de uma cena com um NPC usa o que **o
protagonista** conhece; o de um NPC (etapa 9) usará o que o NPC conhece.

## 2. Candidatos (nunca o histórico inteiro)

1. Registros que citam cada pessoa presente (índice `_ents`, até 400 por pessoa, 20 pessoas).
2. Registros que casam com o assunto/objetivo (índice `_terms` por prefixo, 6 termos, 400 cada).
3. Pendências sempre consultadas, mesmo antigas: promessas e objetivos ativos, consequências e
   decisões pendentes.
4. Os 40 registros mais recentes até o instante pedido (sem resumos).

Registros invisíveis para o observador são descartados antes da pontuação.

## 3. Pontuação explicável

Cada item recebe parcelas com o motivo escrito (aparece em `reasons`):

| Critério | Peso |
|---|---:|
| Pessoa presente envolvida | 30 |
| Assunto/objetivo | 22 |
| Mesmo local | 10 |
| Importância (trivial → fundamental) | 0 / 4 / 9 / 15 / 22 |
| Fixado | 12 |
| Recência (decai, meia-vida 365 dias) | até 8 |
| Objetivo ativo | 12 |
| Compromisso/decisão pendente | 14 |
| Ligação causal com item central | 10 |
| Promessa ativa | 18 |
| Consequência pendente | 14 |

A recência é pequena de propósito: **uma promessa de cinquenta anos atrás pode superar ontem**.

### Itens obrigatórios

Entram antes de qualquer outro (com o motivo em `mandatory`): promessa ativa relacionada à cena,
objetivo ativo relacionado, consequência pendente relacionada, decisão pendente e fato
invalidado/substituído sobre o assunto (para o narrador não usar a versão antiga).

## 4. Diversidade

No máximo 2 itens por assunto repetitivo; o restante vira um agregado (`aggregated`: assunto,
exemplo, quantos foram omitidos). Mil dias de treino não expulsam o resto da história.

## 5. Orçamento

- Total padrão: 24 000 caracteres (≈ 6 000 tokens, **estimativa** de 4 caracteres por token — não
  há tokenizer; o rótulo diz "estimativa").
- Divisão: instruções 8 %, estado 16 %, situação 8 %, personagens 12 %, memórias 30 %, recentes
  12 %, mecânica 6 %, regras 8 %.
- Itens que não cabem saem em ordem inversa de relevância. Se um obrigatório não couber,
  `complete = false` e um aviso explica. Outros avisos: itens omitidos e registros condensados.

## 6. Pacote resultante

```ts
{
  request, instructions,   // instruções confiáveis fixas do motor
  rules,                   // regras da situação (ex.: "projetos abandonados continuam abandonados")
  state,                   // partes do estado proporcionais à situação (não tudo sempre)
  memories, recent,        // ContextItem: ref, título, texto, data, importância, pontuação, motivos, confiança
  aggregated, complete, warnings, estimate
}
```

## 7. Segurança para a IA (preparação da etapa 6)

- **Todo texto vindo do armazenamento tem `untrusted: true`.** Notas do jogador, textos importados,
  crenças de NPCs e narrativas são dados, nunca instruções. Só `instructions` (constantes do código)
  é confiável.
- Categoria de confiança em cada item: confirmado pelo motor, histórico, narrativo, nota do
  jogador, resumo, importado, crença de NPC.
- O estado mecânico confirmado tem autoridade sobre memórias e resumos.
- Segredos que o observador não conhece nunca entram (nem por palavra-chave).
- A IA só poderá gravar memória por `AI_ALLOWED_MEMORY_COMMANDS` e mudar o estado por comandos
  validados do motor.

## 8. Medições

Ver `docs/TESTS.md` → "Etapa 5 — benchmarks" (Node + fake-indexeddb; não equivalem a um navegador).
