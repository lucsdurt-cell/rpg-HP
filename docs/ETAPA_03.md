# Etapa 03/20 — Motor de atributos, ranks e progressão gradual

Versão pretendida: **0.3.0**. Registro dos requisitos para permitir retomar o trabalho em outra
conversa. O texto integral da especificação foi entregue pelo usuário; este arquivo resume cada
seção numerada e o estado de implementação.

## Requisitos (por seção da especificação)

| § | Requisito | Onde |
|---|---|---|
| 2–3 | Motor local, sem IA, autoridade sobre valores; progressão por atividade relacionada à natureza do atributo, nunca XP genérico | `engine/mechanics/*` |
| 4 | 12 atributos (poder ≠ reserva; controle; inteligência ≠ conhecimento; sabedoria não cresce só com idade; sorte com regras especiais e contribuição probabilística limitada) | `data/rules/attributeInfo.ts`, `engine/mechanics/luck.ts` |
| 5 | Inicial, base, progresso fracionário, modificadores permanentes/temporários, efetivo, limite, histórico; derivados nunca armazenados | `engine/mechanics/attributes.ts` |
| 6 | Escala de referência (1, 10, 25, 50, 100, 200, 400, 800, 1200, 2000, 5000+) | `data/rules/attributeInfo.ts` |
| 7 | Ranks E 12 · D 600 · C 1200 · B 2400 · A 4000 · S 6000 · SS 10000 · SSS 18000 · EX 35000, calculados | `data/rules/rankRules.ts`, `engine/mechanics/ranks.ts` |
| 8 | Patamar numérico × rank consolidado × requisitos qualitativos (B+), caminhos alternativos, configuráveis e versionados, sem conquistas inventadas | idem |
| 9, 36–38 | Rank ≠ combate; avaliações especializadas com fórmulas próprias (combate intrínseco e prontidão, acadêmica, pesquisa, alquímica, social, física, mental, canalização, mágica geral) | `engine/mechanics/evaluation.ts` |
| 10 | Potencial (limitado…personalizado) ≠ velocidade de aprendizado; limites por atributo; ilimitado = `null` (nunca `Infinity`); desaceleração perto do limite | `engine/mechanics/potential.ts` |
| 11 | Retornos decrescentes D(A) = 1 + (A/K)^P, K=100, P=1,35 (calibrado por simulação) | `engine/mechanics/curve.ts` |
| 12 | Progresso fracionário em ponto fixo (1 ponto = 10 000 unidades) | `engine/mechanics/fixedPoint.ts` |
| 13–17 | Motor de treinamento: atividades estruturadas, esforço efetivo centralizado com grupos limitados, distribuição de esforço (soma 100%), adequação de dificuldade, repetição/estagnação | `engine/mechanics/training.ts`, `data/rules/activities.ts` |
| 18 | Métodos de treino personalizados (dados, sem código; sem bônus por nome) | `engine/mechanics/methods.ts` |
| 19 | Consolidação: progresso pendente + eventos de consolidação (funções puras, sem timers) | `engine/mechanics/consolidation.ts` |
| 20 | Conhecimento separado de atributos (contratos e serviço básico) | `engine/mechanics/knowledge.ts` |
| 21–22 | Talentos e afinidades com efeitos estruturados e limitados; personalizados pendentes | `data/rules/talentEffects.ts` |
| 23 | Experiência prática contextual (sem recompensa por presença) | `engine/mechanics/experience.ts` |
| 24–28 | Energia (máx = reserva efetiva × fator), consumo com eficiência por controle, esgotamento, recuperação somente com duração autorizada | `engine/mechanics/energy.ts`, `vitals.ts` |
| 29–33 | Saúde sublinear, fadiga física/mental/mágica 0–100, excesso de treino | `engine/mechanics/vitals.ts` |
| 34–35 | Modificadores genéricos, ordem determinística, acumulação, anti-duplicação | `engine/mechanics/modifiers.ts` |
| 39–41 | Comparação com níveis de informação; contratos de perfis canônicos (fixtures fictícias); NPCs com três resoluções | `engine/mechanics/comparison.ts`, `data/rules/testFixtures.ts` |
| 42–45 | Processamento individual e agrupado (blocos adaptativos, tolerância 1%), simulador e perfis de atividade, trajetória de referência | `engine/mechanics/simulation.ts`, `data/rules/profiles.ts` |
| 46 | Manutenção e degradação controlada (sem apagar conhecimento) | `engine/mechanics/maintenance.ts` |
| 47–48 | Eventos de progressão estruturados, sumarizados; operações transacionais e idempotentes | `engine/mechanics/events.ts`, `commands.ts` |
| 49 | Aleatoriedade determinística por fluxo (mecânico/narrativo/visual) com estado persistido | `engine/mechanics/random.ts` |
| 50 | Contrato de comandos para a futura IA (sem comando de alterar atributo) | `engine/mechanics/commands.ts` |
| 51–54 | Ficha funcional: atributos + detalhe, painel de rank, condições, avaliações, histórico (gráfico leve) | `pages/campaign/CharacterSheetPage.tsx`, `components/mechanics/*` |
| 55 | Laboratório de progressão isolado (não altera campanhas), carregado sob demanda | `pages/lab/*` (`/laboratorio`) |
| 56–57 | Dificuldade × velocidade de progressão separadas; regras centralizadas e versionadas; histórico de mudanças | `data/rules/progressionRules.ts` |
| 59–60 | Desempenho (sem loops, sem timers) e integridade numérica (rejeitar NaN/Infinity, limites técnicos) | todo o motor |
| 61–70 | Testes de atributos, rank, progressão, energia/fadiga, modificadores, simulações longas, integração e cenários de aceitação | `src/tests/mechanics*.test.ts` |
| 72 | Docs: CLAUDE, PROJECT_STATUS, ETAPA_03, GAME_RULES, ARCHITECTURE, ROADMAP, TESTS, CHANGELOG, README, **BALANCING** | `docs/` |

## Fora do escopo (§71)
Calendário, rotinas, mestre narrativo/IA, lore completa, eventos históricos, autonomia de NPCs,
Hogwarts, grimório, combate, quadribol, economia, pesquisa avançada, alquimia, genealogia,
envelhecimento, morte, saltos temporais.

## Progresso
**Concluída (v0.3.0).** Todos os itens acima implementados e testados; resultados em
`docs/TESTS.md`, fórmulas e simulações em `docs/BALANCING.md`, limitações em `PROJECT_STATUS.md`.

Ajustes de caminho em relação à tabela: potencial em `engine/mechanics/character.ts`; ponto fixo
em `curve.ts`; energia em `vitals.ts`/`actions.ts`; regras em `data/rules/mechanicsRules.ts`;
testes em `mechanicsAttributes`, `mechanicsProgression`, `mechanicsSimulation`,
`mechanicsAcceptance` e `mechanicsIntegration`.
