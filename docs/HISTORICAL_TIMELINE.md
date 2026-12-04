# Linha temporal histórica (etapa 8)

## Três camadas

1. **Cânone (imutável):** definições em `src/data/history/*`, congeladas em tempo de execução
   (`Object.freeze` profundo em `engine/history/registry.ts`). Nenhuma campanha consegue alterá-las.
2. **Campanha (fonte de verdade):** `campaign.state.history` — estado de cada acontecimento, pessoas,
   objetos, fatos, objetivos, conhecimento, registros, notícias, divergências.
3. **Potencial:** o que ainda pode acontecer, calculado a partir do estado (status `scheduled`,
   `conditional`, `preparing`, `postponed`, `potential`). Nunca é mostrado ao protagonista.

Prioridade das informações: estado confirmado > acontecimentos resolvidos > consequências
registradas > regras > configuração > cânone > hipóteses.

## Ciclo de vida de um acontecimento

`not-started` → (`potential` para nascimentos e gerações) → `scheduled` / `conditional` /
`preparing` → resolução na janela:

- condições satisfeitas → `completed` (desfecho `canon`) ou, por sorteio/variação, uma alternativa
  (`altered` / `replaced`);
- condições não satisfeitas, mas possíveis → `postponed` até mudar alguma dependência ou acabar a
  janela;
- fim da janela sem condições → `unresolved`; impeditivo ativo → `prevented`;
- falta permanente (participante morto, objeto destruído, acontecimento necessário encerrado) →
  `impossible` na hora, sem esperar a data original.

Acontecimentos com fim (`end`) passam por `in-progress`. Recorrentes (Copa Mundial) reagendam a
próxima edição a partir da data real da última.

## Início da campanha

`initHistory` reproduz o cânone anterior à data de início pelas mesmas regras (com as alterações
iniciais nas datas delas) e marca tudo como `preCampaign` (referência, não vivido): sem notícias e
sem conhecimento do protagonista. Mortes de referência anteriores ao início de pessoas acompanhadas
são aplicadas. Nada depois do início é decidido na inicialização.

## Ações autônomas de NPCs (etapa 9)

O comando `npc-action` (só motor, narrativa ou teste) registra uma ação histórica tomada por um NPC
**por conta própria** (`src/data/history/npcActions.ts`). Ela só dispara se o NPC realmente sabe da
informação (`beliefOf` no nível mínimo), está vivo, na escola e na janela de datas, tem motivo pela
personalidade e passa num teste com os próprios atributos estimados. Fica registrada como
intervenção `npc:<id>`, com efeitos aplicados e cascatas reavaliadas pela sincronização. Sem
conhecimento fora do cânone, nenhuma dispara (0 divergências).

## Escola e linha temporal (etapa 10)

- `institutionAt` lê a linha temporal da campanha: mortes tiram professores do cargo (substituto
  genérico), Dumbledore vivo depois de junho de 1997 continua diretor, fatos ligam medidas (dementadores,
  decretos, escoltas) e o fechamento da escola. Nada é forçado de volta ao cânone.
