# Grafo social (etapa 9)

- Arestas **direcionais** `from → to` em `state.social.edges` (A→B ≠ B→A). Índice em memória
  (`EdgeIndex`) por par; limite de 6000 arestas, removendo a relação NPC–NPC mais fraca quando cheio.
- Cada aresta: 14 dimensões (0–100, uma casa decimal), vínculos (`tags`), `bond`, início, último
  contato e contadores da semana (rendimento decrescente).
- Convenção dos vínculos: o vínculo descreve o papel de `from` (pai→filho = `parent`; mentor→aluno =
  `mentor`).
- Sementes canônicas só para relações pré-existentes na data (`seedsAt`): famílias, equipe de
  Hogwarts, Draco e amigos de infância, gêmeas Patil, time da Grifinória. Em setembro de 1991 o grafo
  começa com 112 arestas.
