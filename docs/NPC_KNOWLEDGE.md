# Conhecimento individual (etapa 9)

- Cada NPC tem **crenças** próprias (confirmado, crença, suspeita, boato, hipótese, falso, desatualizado).
- O conhecimento histórico vem da linha temporal da etapa 8 (`state.history.knowledge`): ninguém é
  onisciente. Ações históricas autônomas só disparam se `beliefOf` mostra que o NPC sabe.
- **Contar** (`tell`): o protagonista só conta o que sabe; passa pelo comando `share` da história e o
  NPC acredita conforme a confiança em quem contou. Ninguém mais recebe a informação de graça.
- Segredos sociais (6 em `src/data/npc/secrets.ts`) só são revelados a quem tem confiança alta.
- Segredos nunca aparecem em fichas, filtros, notificações, relatórios ou no narrador.
