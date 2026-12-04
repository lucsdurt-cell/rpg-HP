# Objetivos dos NPCs (etapa 9)

22 modelos em `src/data/npc/goals.ts`. Cada um tem condições (idade, papel, escola), estratégias
(atividades que o avançam), prioridade, visibilidade (público/privado), prazo opcional e uma **meta de
esforço** em horas.

- Concluir um objetivo significa **ter investido o esforço**, nunca um resultado inventado. Os textos
  dizem "cumpriu a meta de esforço" — "entrar no time" ou "inventar um produto" dependem de sistemas
  futuros e não são declarados.
- Estados: potencial, planejado, ativo, em andamento, bloqueado, pausado (férias), concluído,
  fracassado (prazo), abandonado (circunstâncias mudaram), substituído.
- No máximo 5 ativos e 8 guardados por NPC; os do perfil ("ambições") têm preferência; outros surgem da
  rotina por sorteio mensal determinístico.
- Objetivos compartilhados (`shared`) podem formar grupos de estudo ou projeto entre pessoas com
  afinidade mútua (ver `SOCIAL_GROUPS.md`).
- Na ficha, o jogador vê só objetivos **públicos** de quem conhece (familiaridade ≥ 20).
