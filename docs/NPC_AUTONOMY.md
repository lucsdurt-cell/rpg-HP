# Autonomia dos NPCs (etapa 9)

Cada NPC simulado decide sozinho o que fazer em cada período (manhã, tarde, noite) que a rotina
deixa livre. Aulas, refeições e trabalho são compromissos fixos; o resto é escolha.

## Ciclo de uma sincronização (`syncSocial`)

1. Garante colegas de turma do protagonista (3 gerados por casa e ano) e recalcula níveis.
2. Para cada dia (modo diário até 21 dias) ou semana representativa (modo semanal):
   - atualiza necessidades e emoções;
   - decide a atividade de cada NPC detalhado/intermediário (`decide`);
   - agrupa quem está no mesmo lugar e produz interações (orçamento de pares por lugar);
   - espalha rumores, atualiza grupos, objetivos e memórias;
   - verifica ações históricas autônomas (só se o NPC **sabe** da informação).
3. Aplica a progressão (motor da etapa 3) e gera um relatório da simulação.
4. Cria no máximo uma **iniciativa** por vez (convite, pedido de ajuda, cobrança) de quem já tem
   relação com o protagonista; ela expira em 3 dias — é oportunidade, não obrigação.

## Garantias

- Ninguém fica parado esperando o jogador (teste `socialAcceptance` §164).
- Iniciativas nunca obrigam: recusar é sempre possível e não é rotulado como erro.
- Reabrir a campanha sem mudar o relógio não muda nada (idempotente).
- Desligar `npcAutonomyEnabled` congela a simulação (o relógio avança, ninguém age).

## Escola (etapa 10)

- A aula de cada NPC estudante segue a mesma grade do protagonista (ano e casa); avanços longos usam as
  aulas da semana inteira no dia representativo. O ganho continua nos assuntos da etapa 9
  (`NPC_KNOWLEDGE_SLUG`), sem migrar saves.
- Ao fim do ano, cada NPC estudante recebe notas pelo mesmo cálculo de prova, a partir do conhecimento
  acumulado desde o início da escola na campanha. As notas nunca aparecem na interface.
