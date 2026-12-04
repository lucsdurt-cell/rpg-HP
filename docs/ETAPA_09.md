# Etapa 9 — Autonomia dos NPCs, personalidades, vida social e relacionamentos dinâmicos (v0.9.0)

As pessoas do mundo passam a viver por conta própria: estudam, treinam, fazem e desfazem amizades,
perseguem objetivos, sentem, lembram, espalham boatos e, quando sabem de algo importante, podem agir
e mudar a linha temporal — sem esperar o protagonista. Tudo é **determinístico** (semente da
campanha + `hashRoll`), avaliado até o relógio da etapa 4 (`state.time.clock.now`) e guardado no campo
opcional `state.social` (`SOCIAL_SCHEMA_VERSION = 1`).

## Princípios aplicados

- O jogador controla só o protagonista; a reação de cada NPC vem da personalidade, das relações e da
  memória **dele**, nunca de um pedido do mestre ou da IA.
- O cânone é uma trajetória possível: só relações **pré-existentes** são semeadas (família, colegas de
  trabalho, time de quadribol). O trio e outras amizades dos livros precisam nascer da convivência.
- Nada de passado inventado: campanhas antigas ganham a camada social na primeira sincronização, na
  data **atual**, sem migração.
- A IA só consulta (`AI_ALLOWED_SOCIAL_COMMANDS = ['query']`).
- Romance respeita idade e autoridade por regra que não pode ser desligada.

## Blocos

| Bloco | Conteúdo | Onde |
|---|---|---|
| 9A | Vocabulário (24 traços, 15 valores, 16 emoções, 10 necessidades, 14 dimensões, 15 categorias, 19 vínculos, 15 intenções de fala) | `src/data/npc/vocabulary.ts` |
| 9B | Perfis de personalidade e voz (24 escritos + perfil básico estimado para os demais) | `src/data/npc/profiles.ts`, `engine/npc/registry.ts` |
| 9C | Personalidade em fases da vida, emoções com meia-vida, necessidades | `engine/npc/personality.ts` |
| 9D | Progressão pelo mesmo motor do protagonista (etapas 3/4) | `engine/npc/progression.ts` |
| 9E | Decisão por utilidade com sorteio entre as melhores e explicação | `engine/npc/decision.ts` |
| 9F | Objetivos de esforço (22 modelos) | `src/data/npc/goals.ts` |
| 9G | Rotinas (aulas, refeições, tempo livre) e locais | `src/data/npc/schedules.ts`, `engine/npc/schedule.ts` |
| 9H | Relações direcionais com 14 dimensões e categorias derivadas | `engine/npc/relationships.ts` |
| 9I | Romance com bloqueios absolutos e consentimento | `engine/npc/romance.ts` |
| 9J | Conhecimento individual, memória, rumores, segredos, promessas, grupos | `engine/npc/knowledge.ts`, `groups.ts` |
| 9K | Interface **Relacionamentos** (Pessoas, Grupos, Promessas, Diário social, Configuração) | `src/pages/social/*` |
| 9L | Testes de aceitação, interface e desempenho | `src/tests/social*.test.ts(x)` |
| 9M | Ponte com a linha temporal: ações históricas autônomas (`npc-action`) | `src/data/history/npcActions.ts` |
| 9N | Mestre narrativo: iniciativas viram cenas, falas compostas, contexto percebido | `engine/npc/narrative.ts`, `engine/dialogue/compose.ts` |
| 9O | Documentação, versão 0.9.0 | `docs/*` |

## Guias

`NPC_AUTONOMY`, `NPC_PERSONALITY`, `NPC_DECISION_ENGINE`, `NPC_GOALS`, `NPC_SIMULATION`,
`NPC_MEMORY`, `NPC_KNOWLEDGE`, `SOCIAL_GRAPH`, `RELATIONSHIP_SYSTEM`, `ROMANCE_SYSTEM`,
`SOCIAL_GROUPS`, `RUMOR_PROPAGATION`, `DIALOGUE_SYSTEM`, `NPC_PROGRESSION`; parâmetros em
`BALANCING.md` §16.

## Fora do escopo (etapas futuras)

Escola completa (notas, provas reais, detenções), combate, economia, casamento, filhos, genealogia,
envelhecimento e morte natural, cartas e visitas fora da escola, arte definitiva. A interface diz isso
onde o jogador esbarra (por exemplo "cartas e visitas: etapas futuras").

## Limitações conhecidas

- Só 24 pessoas têm perfil escrito; as demais usam um perfil básico **estimado** (marcado na ficha).
- Colegas de turma gerados (3 por casa e ano do protagonista) são marcados como não canônicos.
- A população agregada (coortes por casa e ano) existe só como contagem; promover uma pessoa agregada
  a detalhada cria a instância na hora, sem passado individual.
- Só duas ações históricas autônomas (Hermione e Rony, sobre o rato); outras dependem de etapas futuras.
- O narrador procedural compõe falas curtas a partir de frases originais; conversas longas entre NPCs
  ainda são resumidas como acontecimentos, não diálogos completos.
- Com 10 000 NPCs sintéticos o estado social passa de 12 MB (todas as instâncias guardadas); o jogo
  real usa cerca de 40 pessoas detalhadas/intermediárias e 240 KB por ano letivo.
