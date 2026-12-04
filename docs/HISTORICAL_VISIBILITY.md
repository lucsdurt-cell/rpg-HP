# Visibilidade histórica e spoilers (etapa 8)

## Jogador × protagonista

O protagonista não herda o que o jogador sabe dos livros. Conhecimento prévio (`priorKnowledge`):

- `none` (padrão): nada;
- `suspicions`: boatos vagos sobre as chaves "meta" (horcruxes, o rato, a taça, o impostor…);
- `authorized`: suspeitas — nunca prova.

Crenças, da mais fraca à mais forte: falsa, boato, contestada, suspeita, testemunho, evidência,
confirmado. Notícias entregam testemunho (boato, quando o canal é boato); contar a alguém entrega no
máximo testemunho.

## Notícias

Só acontecimentos não secretos têm notícia; o canal define o atraso (Profeta 1 dia, escola 2 horas,
carta 2 dias, boato 3 dias). A notícia só é agendada se o protagonista é alcançável pelo mundo bruxo
(nascido-trouxa antes da escola não é); notícias da escola só para quem está em Hogwarts. Ao ser
entregue, o registro vira conhecido e o protagonista passa a saber do acontecimento.

## O que aparece na interface

- **Acontecimentos:** passado público anterior ao início (a história dos livros escolares) e, depois
  do início, só o que o protagonista ficou sabendo ou fez. Segredos e o futuro nunca aparecem.
- **Mudanças:** só as ligadas a registros conhecidos e as alterações iniciais; o que os livros diziam
  fica oculto sem a comparação.
- **Comparar com os livros:** desligada por padrão; quando ligada, mostra livros × campanha,
  inclusive o futuro, com aviso de spoiler. Nunca muda nada.

## Narrador

O narrador local conta notícias como cenas; o narrador com IA recebe `historia_da_campanha` (registros
conhecidos, sem segredos) como dado não confiável. A época canônica da etapa 7 continua valendo como
pano de fundo anterior ao início.
