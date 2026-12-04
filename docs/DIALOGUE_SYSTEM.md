# Sistema de diálogo (etapa 9)

`composeLine` (`src/engine/dialogue/compose.ts`) monta uma fala curta a partir de:

- **intenção** (cumprimentar, perguntar, explicar, discordar, brincar, convidar, consolar…);
- **voz** do NPC (registro formal/neutro/informal pela formalidade; franqueza baixa suaviza
  discordâncias; humor alto troca cumprimentos por piada às vezes);
- **humor do momento** (prefixos de mau ou bom humor);
- **atitude** com quem ouve (tom próximo, frio ou hostil);
- **o que o NPC sabe**: quando não sabe, admite.

As frases são originais (`src/data/npc/dialogue.ts`), nunca dos livros. O narrador com IA pode
reescrever o texto, nunca o conteúdo decidido. Limitação: são falas de uma ou duas frases; conversas
longas entre NPCs aparecem como acontecimentos no diário social.

Na narrativa, iniciativas viram cenas (`soc:<id>`) com duas escolhas (aceitar/recusar), sem duração
exibida e sem rótulo de certo ou errado. O narrador recebe só o que o protagonista percebe
(`relacoes_percebidas`): categoria, tom, humor visível e o que a pessoa fazia — nunca números.
