# Resolução de ações (etapa 6)

## Interpretação local (`engine/narrative/interpreter.ts`)

- Tabela de regras por especificidade (a primeira que casa vence), sobre texto normalizado.
- **Falas entre aspas** são preservadas literalmente (`quote`) e nunca reescritas.
- **Compostas** ("observo e depois pergunto…") viram passos ordenados; se um passo é interrompido,
  os seguintes não acontecem.
- **Condicionais** ("se X estiver aqui…, senão…") executam só o caminho válido; quem não está
  presente conta como indisponível (nunca inventado).
- **Resultado declarado** ("convenço e ela concorda") vira objetivo registrado, nunca fato.
- **Declarações de realidade** ("sou o bruxo mais poderoso") são impossíveis: nada muda.
- **Ambiguidade** (pronome sem referente, nome ausente) pede esclarecimento sem passar o tempo.
- Ações desconhecidas viram **improviso** (tentativa criativa), não erro.
- Modos: automático, ação, fala, pedido ao mestre.

## Validação (`validator.ts`)

Alvos precisam estar na cena; ações que ocupam tempo (≥ 30 min, deslocamento, avanço) são recusadas
quando o personagem está ocupado ou há decisão obrigatória; estudo e treino são recusados em exaustão;
decisões críticas pendentes bloqueiam avanço e troca de cena.

## Teste de capacidade (`mechanics/abilityCheck.ts`, comando `narrative-resolve`)

```
A = Σ peso × atributo EFETIVO (perfil do teste)
p = 0,5 + 0,42 · tanh(1,1 · ln((A + 10)/(D + 10))) + Σ modificadores,  p ∈ [0,03; 0,97]
```

Sorte desloca `p` em até 4 p.p. (etapa 3). O sorteio usa o fluxo persistido `narrative` (não afeta
o treino). Dificuldades: trivial 1, fácil 3, moderada 6, difícil 12, muito difícil 25, extrema 60,
lendária 150. Faixas: excepcional (< 0,15p), completo (< 0,5p), sucesso (< p), parcial (< p+0,10),
sucesso com custo (< p+0,16), inconclusivo (< p+0,24), falha com consequência (≥ 0,9), falha grave
(≥ 0,985, só em ações arriscadas), senão falha. Parâmetros em `data/rules/narrativeRules.ts`
(versão `NARRATIVE_RULES_VERSION`).

## Tempo e memória

- Duração pelo motor temporal: `occupyWith` cria compromisso obrigatório e aplica os efeitos reais
  (fadiga, progresso de estudo/treino) pelo `time-block`.
- Rotinas e projetos: `set-routine-status` / `set-project-status` por `executeTimeCommand`.
- Promessas e notas: `record-promise` / `create-note` por `executeMemoryCommand`.
- Decisões relevantes e consequências futuras: `record-decision` / `record-consequence`.
