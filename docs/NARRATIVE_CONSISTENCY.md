# Consistência narrativa (etapa 6)

Arquivo: `src/engine/narrative/consistency.ts`. Todo texto vindo de provedor externo passa por:

1. **Limites antes do parse** (`parseLimitedJson`): tamanho e profundidade.
2. **Esquema Zod estrito** (`aiNarrationSchema`): campos extras são recusados.
3. **Validador de consistência** — recusa o texto inteiro quando:
   - uma fala do protagonista não é exatamente uma fala literal do jogador, ou falta alguma;
   - um NPC que fala não está presente na cena (ou está morto);
   - aparecem números ou termos mecânicos (pontos, %, rank, atributo, dificuldade, sorteio…);
   - há metatexto ou tentativa de instrução ("ignore as instruções", "system prompt"…);
   - a narração afirma sucesso quando todos os passos falharam, ou falha quando todos deram certo.
4. **Fallback seguro:** a narração local permanece (`source: 'safe-local'`, com os motivos em `issues`).
   Não há reparo automático nesta etapa: é preferível recusar um texto bom a aceitar um errado.

Os avisos do mestre (relatório mecânico, limitações de etapas futuras) **sempre** vêm do motor e são
mantidos mesmo quando o texto da IA é aceito.

Regenerar a descrição muda só o texto (contador `regenerations`); resultados e relógio não mudam.

## Etapa 7.2 — texto de passagens

`checkPassageText` valida o texto do WebLLM para uma cena: extensão, repetição, números/regras do
motor expostos e casa citada antes da Seleção. Reprovado → texto local mantido e falha contada
(`countPassageFailure`). A passagem só troca a leitura da cena; nunca o estado mecânico.
