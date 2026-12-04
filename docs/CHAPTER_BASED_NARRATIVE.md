# Narrativa por capítulos (etapa 7.2)

A História deixou de ser "um clique = uma ação pequena". Uma intenção do jogador vira uma
**passagem**: uma sequência de acontecimentos validados que para no próximo ponto relevante.

## Peças

| Peça | Arquivo | Papel |
|---|---|---|
| Acontecimentos (beats) | `src/data/narrative/storyBeats.ts` | O que acontece naturalmente em cada lugar/momento (texto, presentes, duração, decisão) |
| Escolha do próximo acontecimento | `src/engine/narrative/beats.ts` | `nextBeat`: cadeia da história em ordem estrita + cotidiano (uma vez por dia) + sorteios do motor |
| Passagem | `src/engine/narrative/passage.ts` | `continuePassage`: encadeia acontecimentos, passa o tempo pelo motor temporal, abre cenas, para |
| Decisões | `src/engine/narrative/decisions.ts` | Seleção das casas e decisões comuns (ver `MEANINGFUL_DECISIONS.md`) |
| Leitura | `src/engine/narrative/chapters.ts`, `presentation.ts` (`chapterBook`) | Texto corrido do capítulo atual (até 800 blocos) |
| Interface | `src/pages/campaign/story/LiveStory.tsx`, `ChapterBook.tsx` | Livro, "Continuar a história", modo leitura |

## Fluxo de "Continuar a história" / "Próximo"

1. Recusa se houver decisão pendente (`decision-pending`) ou se o id da operação já foi usado.
2. Escolhe o próximo acontecimento válido para a data, o lugar e as marcas da campanha.
3. Se ele está no futuro, espera: tempo livre ou sono pelo motor temporal (até 18 h numa única
   continuação; além disso, para em `far` e sugere um avanço de tempo).
4. Abre a cena do acontecimento (local, presentes, texto local, linha de transição).
5. Para em: decisão significativa, decisão obrigatória da agenda, pausa natural do acontecimento,
   limite do ritmo (`PassageRules.beatsByPace`), nada relevante adiante.

Cada acontecimento é uma operação idempotente (`<id>:eN`); recarregar não cria cena nem repete.

## Capítulos

- Novo capítulo em marcos da história (ex.: "A Seleção", "A primeira semana"), toda segunda-feira
  na rotina escolar e quando o corpo passa de `PassageRules.chapterBreakLines` (700 linhas).
- Nunca termina com decisão pendente. O corpo integral vai para as Memórias, sem truncamento.
- No modo `chapters` (padrão), a página mostra o capítulo como livro; no modo `turns`, continua a
  forma por ação da etapa 6.

## Compatibilidade

Campanhas antigas ganham `flags`, `recentBeats`, `reading` vazios e cenas com `beatId: ''`
(`services/storage/narrativeMigration.ts`). Sem acontecimento registrado, a primeira continuação
escolhe pelo estado atual; nada já escrito é reescrito.
