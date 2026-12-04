# Divergências da linha temporal (etapa 8)

Cada diferença em relação aos livros vira um registro em `history.divergences`:

| Tipo | Quando |
|------|--------|
| `altered`, `replaced` | O acontecimento ocorreu com outro desfecho |
| `prevented` | Não ocorreu (impeditivo, fim da janela ou inviável) |
| `postponed` | Acontecimento datado ocorreu mais de um dia depois da data de referência |
| `survival` | Quem morreria num acontecimento que não ocorreu continua com vida |
| `death` | Morte fora da data de referência ou por causa diferente |
| `artifact` | Objeto destruído por ação validada |
| `original` | Acontecimento que não existe nos livros |
| `initial` | Alteração inicial escolhida pelo jogador |

Uma campanha sem intervenção chega a 2020 com **zero** divergências (testado com a variação natural
desligada).

## Memória causal

Cada registro guarda `causes` (registros que o causaram) e o estado guarda `lastChange` (chave de
dependência → registro que a mudou por último). A aba **Causas** percorre essa cadeia até seis níveis,
mostrando como "uma causa que você desconhece" o que o protagonista não sabe.

## Correções

`correction` cria um novo registro com `corrects` apontando o anterior; o original nunca é apagado.
Registros de referência do cânone não se corrigem.
