# Motor causal (etapa 8)

Arquivos: `src/engine/history/registry.ts` (índices), `conditions.ts` (avaliação), `core.ts`
(inicialização, efeitos, resolução, sincronização), `commands.ts` (mudanças pedidas).

## Avaliação

`evaluate(condição, mundo)` devolve `{ok, unmet, permanent}`. A falta é **permanente** quando não
tem volta: pessoa morta, objeto destruído, acontecimento necessário encerrado, data passada,
objetivo impossível. Em `any`, só é permanente se todas as opções forem; em `atLeast`, se as
possíveis não bastarem.

## Índice e fila

Cada chave de dependência (`person:`, `fact:`, `artifact:`, `event:`, `knows:`, `goal:`) aponta para
os acontecimentos que dependem dela. Um efeito marca a chave como mudada (`lastChange`) e põe só
esses acontecimentos na fila de reavaliação; nunca a história inteira.

## Resolução

`nextDue` escolhe o próximo item (acontecimento, consequência atrasada ou notícia) por instante;
empates: consequências antes, depois prioridade, profundidade causal e id. `resolveDue` aplica o
desfecho:

1. condições + sem impeditivo → original, salvo sorteio (`roll`) ou variação natural (`variance`);
2. senão, a primeira alternativa válida (alternativas de sorteio só pelo sorteio);
3. senão: `impossible` (permanente), `unresolved`/`prevented` (fim da janela) ou `postponed`.

Sorteios: `hashRoll(semente da campanha, id, ocorrência)`. Mesmo estado + mesmas decisões = mesmo
resultado; sincronizar em partes dá o mesmo que de uma vez (testado).

## Comandos (`executeHistoryCommand`)

| Comando | Quem pode | Regra |
|---------|-----------|-------|
| `intervene` | jogador pela narrativa; resultado do teste só do motor | Condições do protagonista, intervalo de nova tentativa, modo rígido recusa |
| `learn` | motor, narrativa, teste | Conhecimento só sobe de nível |
| `share` | todos menos IA | Quem ouve recebe no máximo testemunho (`shareBelief`); mortos não aprendem |
| `person-death` | motor, narrativa, teste | Só pessoa acompanhada e viva |
| `artifact` | motor, narrativa, teste | Destruir só pelos meios válidos do objeto; destruído não volta |
| `set-config` | jogador | Modo e conhecimento prévio só antes de qualquer acontecimento vivido |
| `initial-alterations` | jogador | Só antes do início vivido; datas anteriores ao início |
| `correction` | jogador, motor | Novo registro que aponta o corrigido; o original fica |
| `original-event` | todos (IA inclusive) | Escala limitada por origem; sem participantes mortos; causas existentes |

Toda operação tem `operationId` (repetida = recusada) e o estado resultante é validado no esquema.
