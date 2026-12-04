# Personalidade dos NPCs (etapa 9)

- **24 traços** (0–100), **15 valores**, perfil de voz (formalidade, humor, franqueza, prolixidade,
  calor humano, assuntos e hábitos verbais descritos — nunca citados dos livros).
- 24 perfis escritos (`src/data/npc/profiles.ts`); personagens da biblioteca de lore sem perfil
  ganham um **perfil básico estimado** (`deriveProfile`), marcado como estimativa na ficha.
- **Fases da vida** (`lifeStageShift`): infância e adolescência deslocam traços (mais impulsividade,
  menos autocontrole) — uma criança nunca recebe a personalidade adulta inteira.
- **Mudança gradual**: acontecimentos significativos deslocam traços no máximo 2 pontos por vez e 15
  no total (`maxTraitDrift`). Conversas comuns nunca mudam personalidade.
- **Emoções** (16) têm meia-vida própria (irritação 8 h, saudade 240 h); emoções fortes duram ao menos
  72 h. O humor geral (−100 a 100) pesa 15 % nas escolhas e muda o tom das falas.
- **Necessidades** (companhia, conhecimento, diversão, privacidade…) crescem por dia e são atendidas
  pelas atividades.

Os números de personalidade são **estimativas do sistema** e só aparecem na ficha com a opção
"Mostrar números das relações".
