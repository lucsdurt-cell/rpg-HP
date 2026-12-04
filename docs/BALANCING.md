# Balanceamento — motor de atributos e progressão (etapa 3, regras 1.0.0) e tempo (etapa 4, regras temporais 0.4.0)

Fonte única dos parâmetros: `src/data/rules/mechanicsRules.ts` (`MECHANICS_RULES_VERSION = '1.0.0'`).
Este documento explica as fórmulas, os valores escolhidos, os resultados reais das simulações
e onde o projeto se afastou das sugestões da especificação. Nenhum número abaixo foi
estimado à mão: todos saíram dos testes `src/tests/mechanics*.test.ts` ou do laboratório.

## 1. Representação numérica

| Item | Regra |
|---|---|
| Atributo | inteiro em **ponto fixo**: 1 ponto = 10 000 unidades (`FIXED_SCALE`). Valor exibido = `floor(units / 10 000)`; fração = resto. |
| Ganho | `gainUnits` sempre arredonda **para baixo**: o motor nunca credita progresso que não existiu. |
| Energia, saúde | centésimos inteiros (`energyCenti`, `healthCenti`). |
| Fadiga | 0–100 por tipo (física, mental, mágica), em centésimos inteiros. |
| Limite técnico | 100 000 pontos por atributo (`AttributeRules.techMax`); valores não finitos são rejeitados pelo schema. |
| Potencial ilimitado | teto `null` (nunca `Infinity`). |
| Derivados | total, efetivo, rank, energia máxima, saúde máxima e avaliações **nunca** são armazenados. |

## 2. Curva de dificuldade (retornos decrescentes)

```
D(A) = 1 + (A / K)^P                     K = 100, P = 1,35
F(A) = ∫₀ᴬ D = A + K/(P+1) · (A/K)^(P+1)  (esforço acumulado)
novo valor = F⁻¹(F(A) + esforço)          (Newton; exatamente aditivo)
```

- Dividir uma sessão em partes produz o mesmo resultado (testado).
- O mesmo esforço rende menos em atributos maiores: em A = 1 um esforço de 10 rende ≈ 9,8
  pontos; em A = 1 000, ≈ 0,43; em A = 5 000, ≈ 0,05 (testado de 1 a 5 000).
- **Zona de limite** (potencial com teto L): nos últimos 15 % antes de L, a distância até o
  teto decai exponencialmente com o esforço (dificuldade constante D(L)). O teto nunca é
  ultrapassado e nunca é alcançado de forma abrupta.

## 3. Treinamento — esforço efetivo

```
esforçoBase = horasProdutivas × intensidade × 0,62
multiplicador = clamp(Q × Pd × C × Fund × Rep × Adeq × Vel × Falha, 0,02, 2,6)
esforço(atributo) = esforçoBase × multiplicador × peso(atributo)
imediato = esforço × (1 − partePendente);  pendente = esforço × partePendente
```

| Grupo | Composição | Faixa |
|---|---|---|
| Q (qualidade) | qualidade (0,7–1,3) × orientação (1–1,35) × recursos (0,8–1,2) × método (0,9–1,15) | 0,5–1,6 |
| Pd (predisposição) | afinidade de área (+8 %/nível) ou geral (+5 %/nível) × afinidade mágica (até +12 %, só atividades mágicas) × talento × velocidade individual (0,5–1,5) | 0,7–1,4 |
| C (condição) | fadiga × saúde × ambiente × energia (atividades mágicas) × sobrecarga | 0,1–1,05 |
| Fund (fundamentos) | 0,45 + 0,55 × min(1, (conhecimento da área + 0,2 × experiência) / 300) | 0,45–1 |
| Rep (repetição) | max(piso, 1/√(1 + carga/200)); piso 0,4 (0,7 se deliberada ou desafio progressivo) | 0,4–1 |
| Adeq (adequação) | curva por pontos da razão desafio/nível: 0,25→0,15; 0,6→0,6; 0,85–1,3→1; 2→0,55; 3→0,2; 4→0,05 | 0,05–1 |
| Vel | velocidade da campanha: muito lenta 0,6 · lenta 0,8 · normal 1 · rápida 1,3 | — |
| Falha | se desafio/nível > 1,4: chance (r − 1,4) × 0,5 (máx. 0,9), reduzida por orientação; falha rende 35 % e cansa 25 % mais | — |

- Horas além do limite produtivo da atividade rendem 40 % e cansam 1,6×; máximo 16 h/sessão.
- A distribuição de esforço de cada atividade soma 100 %, sem pesos negativos e **sem Sorte**.
- Os grupos são limitados antes de multiplicar: bônus combinados não criam crescimento
  exponencial (o multiplicador total máximo é 2,6, testado com todos os bônus ao mesmo tempo).

### Consolidação
Parte do esforço fica **pendente** (`consolidationShare` por atividade, reduzida por métodos com
revisão). Sono, revisão, repetição espaçada, aplicação prática, correção de erros e descanso
convertem uma fração do pendente (sono 0,7 com eficiência 0,95; sono curto converte
proporcionalmente a horas/7,5). O pendente não consolidado decai 10 %/dia de jogo (talentos de
memória reduzem a perda). Tudo é função pura disparada por operação; não há timers.

### Excesso de treino
Fadiga combinada acima de 25 reduz a produtividade (piso 0,15); com 95 o treino é recusado.
Sessões muito longas/extremas aplicam um modificador de sobrecarga ao aprendizado (×0,8 por
72 h, até 3 acúmulos) e dano leve de saúde. Resultado medido: o perfil "excesso de treino"
(15 h/dia, intensidade extrema, pouco sono) chega a **1 932** em 7 anos, contra **3 078** do perfil
"intenso sustentável" (≈8 h/dia, sono adequado); 1 698 sessões foram recusadas por exaustão.

## 4. Energia, saúde e fadiga

| Recurso | Fórmula |
|---|---|
| Energia máxima | Reserva mágica efetiva × 1 (mínimo 1) × talento de capacidade |
| Eficiência por controle | E(C) = 0,8 · C / (C + 250); reduz só o desperdício (50 % do custo) |
| Custo de ação genérica | B = custo × complexidade × intensidade^1,2 × (1 + 0,5·(alvos − 1)) × duração^0,9; custo = [0,5·B + 0,5·B·(1 − E(C))·(1 − 0,5·domínio)] × (1,25 se adverso) × equipamento (0,85–1,1); mínimo 0,5 PM ou 25 % de B |
| Custo de treino mágico | 0,11 × fator × intensidade × horas × max(1, desafio) × (1 − 0,5·E(C)) |
| Saúde máxima | 50 + 10·√Constituição (sublinear) |
| Fadiga (por hora) | física 6, mental 5,5, mágica 5 × carga × intensidade ÷ resistência; resistência = 1 + 0,6·log₁₀(1 + X/20), com X = Constituição / Vontade / Controle |
| Recuperação | só com duração explícita (sono, descanso, recuperação ativa); nunca pelo relógio real; ferimentos graves limitam a cura natural a 60 % |

Estados de energia: reduzida < 60 %, baixa < 35 %, crítica < 15 %, esgotada 0.
Estados de fadiga: produtiva ≥ 15, cansado ≥ 40, sobrecarregado ≥ 65, exausto ≥ 85.

## 5. Ranks

Patamar numérico pela soma dos 12 atributos consolidados: E 12 · D 600 · C 1 200 · B 2 400 ·
A 4 000 · S 6 000 · SS 10 000 · SSS 18 000 · EX 35 000. O **rank consolidado** só sobe a partir de
B quando algum caminho qualitativo é cumprido (conhecimento consolidado + experiência para B;
caminhos de pesquisa, combate, alquimia, ensino, invenção, cura, encantamento, conhecimento e
multidisciplinar para A; evidências validadas para S+). Sem requisito cumprido a ficha mostra,
por exemplo: "Patamar numérico S. Rank consolidado A. Requisitos qualitativos pendentes."
Modificadores temporários não alteram o rank (testado).

## 6. Avaliações especializadas

Média de potência (p = 0,5) ponderada dos atributos relevantes, mais experiência pela escala
8·√pontos. Combate tem **capacidade intrínseca** (consolidados) e **prontidão** (efetivos ×
energia × saúde × fadiga). Nenhuma avaliação decide vencedores; a comparação lista vantagens
apenas quando a informação sobre o outro personagem é ao menos "conhecida".

## 7. Perfis de atividade e resultados reais (modo agrupado, iniciante com todos os atributos em 1)

Gerados pelo simulador do laboratório (`runLabSimulation`), 100 anos, 52 semanas/ano, sem
eventos narrativos e sem envelhecimento (fora do escopo). Totais consolidados ao fim de cada ano:

| Perfil | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 18 | 29 | 38 | 50 | 70 | 100 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Referência da especificação** | 776 | 1 157 | 1 530 | 2 005 | 2 531 | 2 945 | 3 434 | — | ≈6 200 | — | ≈8 850 | — | — | >10 000 |
| Excepcional multidisciplinar | 654 | 1 151 | 1 801 | 2 314 | 2 745 | 3 125 | 3 463 | 4 252 | 5 802 | 7 347 | 8 359 | 9 507 | 11 100 | 13 044 |
| Intenso sustentável | 808 | 1 404 | 1 855 | 2 226 | 2 542 | 2 824 | 3 078 | 3 731 | 5 028 | 6 338 | 7 203 | 8 186 | 9 554 | 11 229 |
| Dedicado | 635 | 1 113 | 1 516 | 1 866 | 2 169 | 2 443 | 2 692 | 3 207 | 4 299 | 5 423 | 6 169 | 7 017 | 8 197 | 9 641 |
| Duelista (especialista) | 635 | 1 113 | 1 516 | 1 866 | 2 169 | 2 443 | 2 692 | 3 590 | 5 040 | 6 350 | 7 181 | 8 109 | 9 383 | 10 922 |
| Pesquisador (especialista) | 635 | 1 113 | 1 516 | 1 866 | 2 169 | 2 443 | 2 692 | 3 079 | 3 751 | 4 372 | 4 770 | 5 219 | 5 843 | 6 605 |
| Excesso de treino | 242 | 577 | 882 | 1 158 | 1 462 | 1 713 | 1 932 | 2 508 | 3 648 | 4 886 | 5 715 | 6 683 | 8 101 | 9 929 |
| Comum | 226 | 425 | 594 | 739 | 874 | 995 | 1 107 | 1 241 | 1 544 | 1 887 | 2 132 | 2 416 | 2 818 | 3 323 |
| Casual | 96 | 174 | 241 | 301 | 358 | 407 | 456 | 585 | 857 | 1 149 | 1 350 | 1 581 | 1 906 | 2 307 |
| Insuficiente | 30 | 48 | 66 | 81 | 95 | 108 | 120 | 155 | 228 | 303 | 351 | 408 | 488 | 586 |

Leitura: o perfil excepcional fica a −16 % da referência no ano 1, +18 % no ano 3, +1 % no ano 7,
−6 % aos 18 anos de simulação e −6 % aos 38; passa de 10 000 entre os anos 50 e 70 (≈ ano 56 por interpolação) e segue
crescendo cada vez mais devagar (ganho no último decênio: ≈ 600 pontos, contra ≈ 4 240 no
primeiro). Os testes aceitam desvios de até 12–25 % conforme o ano (`mechanicsSimulation.test.ts`).

Atributos finais (100 anos) — excepcional: Poder 1 136 · Reserva 1 330 · Controle 1 564 ·
Inteligência 1 674 · Sabedoria 1 450 · Percepção 1 320 · Agilidade 959 · Constituição 1 024 ·
Vontade 1 398 · Carisma 1 002 · Afinidade mágica 186 · Sorte 1. Pesquisador: Inteligência 2 319,
Sabedoria 1 534, Agilidade 175. Duelista: Controle 1 712, Agilidade 1 341, Inteligência 936.

## 8. Individual × agrupado (tempos reais)

Medido em Node (Vitest), contêiner com 4 vCPUs Intel Xeon 2,1 GHz:

| Cenário | Individual | Agrupado | Diferença | Semanas representativas |
|---|---|---|---|---|
| Excepcional, 10 anos | 625 ms | 237 ms | 0,249 % | 520 → 216 |
| Comum, 10 anos | 281 ms | 171 ms | 0,347 % | 520 → 243 |
| Duelista, 10 anos | 480 ms | 193 ms | 0,328 % | 520 → 218 |
| Excepcional, 100 anos | 5 957 ms | 365 ms | 0,098 % | 5 200 → 335 |

No Chromium (build de produção, Web Worker do laboratório), a simulação agrupada de 100 anos
levou 213–224 ms nas quatro larguras testadas, sem bloquear a interface.

O modo agrupado simula uma semana representativa, mede a taxa relativa de crescimento e
extrapola blocos de até `0,02 / taxa` semanas com a forma integral da curva (`G`, `G⁻¹`),
respeitando fronteiras de fase e de amostragem. Níveis de resolução para NPCs: detalhado
(individual), intermediário (tolerância 2 %) e agregado (8 %).

## 9. Desvios em relação às sugestões da especificação

| Sugestão | Decisão | Motivo |
|---|---|---|
| K = 100, P = 1,35 | mantidos | a trajetória de referência foi atingida ajustando a carga dos perfis e o fator de fundamentos, não a curva |
| Tolerância de 1 % no processamento agrupado | blocos com tolerância interna de 2 % por bloco; resultado final medido ≤ 0,35 % | atende ao limite de 1 % no resultado com custo menor |
| Energia = reserva × fator | fator 1 | simples, legível na ficha (Reserva 3 → 3 PM) |
| — | fator de **fundamentos** (0,45–1) | sem ele o primeiro ano passava de 1 500; representa base teórica/prática em formação |
| — | Sorte não treinável, ±3 por evento validado, teto natural 100, deslocamento máximo de 4 pontos percentuais | evita "treinar sorte" e chance garantida |
| Saúde = base + K·√Con | base 50, K 10 | Con 1 → 60; Con 100 → 150; Con 400 → 250 |

## 10. Limitações conhecidas do balanceamento

- **Afinidade mágica** cresce pouco em todos os perfis (≈186 em 100 anos no excepcional):
  poucas atividades a treinam diretamente. Revisar junto com o grimório (etapa 11).
- **Sorte** permanece no valor inicial sem eventos especiais (decisão de projeto).
- O perfil comum mantém Reserva mágica baixa (34 em 100 anos) porque quase não pratica magia.
- O excesso de treino perde para o treino sustentável em todo horizonte testado, mas a
  diferença diminui em décadas (9 929 × 11 229 aos 100 anos).
- Perfis são calibração matemática: rotinas reais chegam com o calendário (etapa 4) e o
  envelhecimento biológico não existe nesta etapa.

## 11. Tempo, necessidades e rotinas (etapa 4, `data/rules/timeRules.ts`, versão 0.4.0)

As regras de progressão da etapa 3 **não mudaram**; o tempo só decide quando e por quanto tempo
cada atividade acontece e entrega blocos ao motor (`time-block`). Parâmetros principais:

| Grupo | Parâmetro | Valor |
|---|---|---|
| Calendário | anos válidos | 1–9999 (gregoriano proléptico, minuto inteiro) |
| Agenda | rotinas / compromissos / projetos / acontecimentos | 120 / 400 / 200 / 600 |
| Multitarefa | produtividade da atividade secundária | 40 % |
| Encurtamento | mínimo de uma sessão encurtada | 25 % e 15 min |
| Sobrecarga | horas exigentes por dia | 12 |
| Sono | necessidade por idade | ≤5: 11 h · ≤12: 10 h · ≤17: 9 h · ≤64: 8 h · depois 7,5 h |
| Dívida de sono | leve / séria / severa / máximo | 4 / 12 / 24 / 72 h |
| Dívida de sono | fadiga mental / física por hora | 0,6 / 0,3 |
| Dívida de sono | multiplicador de aprendizado | 0,95 / 0,85 / 0,70 |
| Alimentação | refeições por dia; subnutrido / faminto após | 3; 3 / 9 refeições perdidas |
| Alimentação | multiplicador de aprendizado | 1 / 0,95 / 0,80 |
| Adaptação | reduzir intensidade / descansar no lugar | fadiga 60 / 85 |
| Revisão automática | duração, janela | 30 min, 08:00–21:00 |
| Avanço | confirmação acima de | 30 dias; máximo 200 anos por pedido |
| Agrupamento | tolerância por bloco; semanas por bloco | 0,5 %; até 13 |
| Equivalência | tolerância do resultado final | 1 % |
| Rotinas em ciclo | tamanho do ciclo | 2–120 dias |
| Sequência de fases | fases / sessões por fase / pausa | até 12 / 1–14 / 0–6 dias |
| Métodos | quantidade por personagem; fator de eficiência | até 20; 0,90–1,15 (só pelas etapas) |

### Medições reais (`npm run bench:time`, Node v22.23.5, Xeon 2,1 GHz, 4 núcleos)

| Caso | Mediana | Estado temporal |
|---|---:|---:|
| 1 dia (adulto) | 3,1 ms | 20,5 KB |
| 1 semana | 6 ms | 25,9 KB |
| 1 mês (estudante) | 22,2 ms | 51 KB |
| 1 ano — estudante / adulto / veterano | 198,3 / 159 / 98,1 ms | 79,5 / 75,7 / 110,5 KB |
| 10 anos | 1 718,3 ms | 220 KB |
| 100 anos | 4 315,3 ms | 402,1 KB |
| 100 rotinas — previsão de um dia | 0,7 ms | — |
| 500 acontecimentos — avanço de 1 ano | 669,5 ms | 318,8 KB |

Equivalência: avanço único de 26 semanas (24 agrupadas) × 182 avanços de 1 dia — diferença
máxima entre atributos **0,008 %** (limite 1 %), contagens de rotinas idênticas. Pico de memória
do processo: 167 MB. Medido antes da inclusão de métodos/sequências (§32), que não alteram o laço
de avanço. Aparelhos fracos físicos **não** foram testados.

## 12. Testes de capacidade da narrativa (etapa 6, `data/rules/narrativeRules.ts`, versão 0.6.0)

`p = 0,5 + 0,42 · tanh(1,1 · ln((A + 10)/(D + 10))) + Σ modificadores`, limitada a [0,03; 0,97];
Sorte desloca até 4 p.p. (regra da etapa 3). `A` = média ponderada dos atributos efetivos do perfil
(social, enganar, humor, percepção, investigação, conhecimento, físico, discrição, autocontrole,
atuação). Dificuldades: 1 / 3 / 6 / 12 / 25 / 60 / 150. Modificadores: conhecimento consolidado
+8 p.p., teórico +4, preparo +5, ambiente favorável +4, adverso −6, cansaço −6, exaustão −15,
imprudência −8. Faixas descritas em `docs/ACTION_RESOLUTION.md`.

Referências (A = D → 50 %): criança com A ≈ 3 contra tarefa fácil (D = 3) tem 50 %; contra difícil
(D = 12) ≈ 28 %; adulto com A ≈ 12 contra moderada (D = 6) ≈ 64 % (sem modificadores nem Sorte). `k = 10` evita que valores baixos
tornem tudo impossível. O sorteio usa o fluxo `narrative`, separado do treino (`mechanical`).

## 13. Provedor WebLLM (etapa 7.1, `data/rules/webllmRules.ts`, versão 0.7.1-1)

Parâmetros de contexto, não de mecânica (temas e provedores nunca alteram regras do jogo).

| Consumo | Saída reservada (tokens) | Memórias | Resumo recente | Situação (caracteres) | Memória (caracteres) |
|---|---:|---:|---:|---:|---:|
| Econômico | 320 | 3 | 1 | 300 | 200 |
| Equilibrado (padrão) | 520 | 6 | 3 | 500 | 280 |
| Qualidade | 760 | 10 | 3 | 600 | 400 |

- Janela dos candidatos: 4096 tokens; margem de segurança 0,85 (a tokenização real difere da
  estimativa de 4 caracteres/token).
- Reparo de JSON: 1 tentativa (igual a `AiResponseLimits.maxRepairAttempts`).
- Temperaturas: narração 0,75; reparo 0,2. Repetição acima de 30 % de trigramas repetidos recusa
  a resposta.
- Valores iniciais, sem medição real; revisar com os relatórios exportados do protótipo.

## 14. Passagens e Seleção (etapa 7.2, `data/rules/narrativeRules.ts` 0.7.2-1, `engine/narrative/decisions.ts`)

| Parâmetro | Valor |
|---|---|
| Acontecimentos por continuação | contemplativo 2, lento 3, equilibrado 4, rápido 6, adaptativo 4 |
| Espera máxima numa continuação | 18 h |
| Quebra de capítulo por extensão | 700 linhas do corpo (e toda segunda-feira na rotina escolar) |
| Noite (esperas viram sono) | 22:00–06:30 |
| Seleção: peso base | 10 + atributos efetivos afins (3 por casa) |
| Seleção: pedido explícito | ×8 na casa pedida; "não quero X" zera X |
| Seleção: preferência da criação | ×2 quando não há pedido |
| Decisões comuns | dever copiado 0,2; desafio da floresta 0,25 |

## 15. Linha temporal (etapa 8, `data/rules/historyRules.ts`, versão 0.8.0-1)

| Parâmetro | Valor | Motivo |
|-----------|------:|--------|
| Passos por sincronização | 3000 | Um século cabe em uma sincronização com folga; o excedente continua depois |
| Reavaliações por instante | 200 | Protege de cascatas sem cortar reações reais |
| Atraso das notícias | Profeta 1 dia; escola 2 h; carta 2 dias; boato 3 dias; oficial 1 dia | Notícia nunca é instantânea |
| Crença de notícia | testemunho (boato para boatos) | Jornal não é prova |
| Contar a alguém | evidência/confirmado → testemunho; testemunho → suspeita; suspeita → boato | O conhecimento perde força ao passar adiante |
| Investigação do rato | 70 % captura / 30 % fuga | Ninguém controla um rato acuado |
| Variação natural da final de 1994 | 15 % | Placar incerto; o resto da noite não muda |
| Dificuldade das intervenções | 3 (observar, contar), 6 (interceptar, avisar), 12 (denunciar o impostor) | Proporcional ao tamanho da mudança |
| Teto de escala de acontecimentos originais | IA: entre pessoas; jogador/narrativa: local | Proporcionalidade (§14) |
| Notícias por continuação | 2 | O cotidiano não vira só jornal |
| Oportunidade recusada volta depois de | 30 dias | Deixar passar não fecha a porta para sempre |

## 16. Autonomia dos NPCs e vida social (etapa 9, `data/rules/npcRules.ts`, versão 0.9.0-1)

| Parâmetro | Valor | Motivo |
|-----------|------:|--------|
| Pesos da utilidade | objetivo 0,28 · personalidade 0,22 · necessidades 0,20 · relações 0,10 · oportunidade 0,08 · urgência 0,07 · risco 0,05 | Objetivos e jeito de ser pesam mais; o contexto ajusta |
| Sorteio entre as melhores | 3 alternativas dentro de 0,12 | A melhor nota não é destino |
| Desvio de personalidade | 2 por acontecimento, 15 no total | Mudança gradual, nunca por conversa comum |
| Teto semanal de ganho por par | 8 pontos | Contra exploração ("farm") |
| Rendimento decrescente da repetição | 1/(1 + 0,8·n) na semana | Repetir a mesma coisa rende cada vez menos |
| Teto pela compatibilidade | 35 + 60·compatibilidade (afinidade, afeto, conforto) | Convivência sozinha não faz todo mundo melhor amigo |
| Esfriamento sem contato | após 90 dias; até 2 pontos/mês × (1 − vínculo/100); piso de 60 % | Amizades antigas não somem |
| Promessa cumprida / quebrada (importância 1–3) | +3/+5/+8 confiança · −5/−10/−18 confiança e +3/+8/+15 ressentimento (metade com justificativa) | Proporcional |
| Romance | paixão ≥ 13 anos; namoro ≥ 14; adulto ≥ 17; diferença entre menores ≤ 2; aceitar exige romance ≥ 45 e confiança ≥ 40 | Segurança e consentimento |
| Rumores | 12 %/dia por relação; distorção 10 %; crença ≥ 65; vida 60 dias | Boatos andam, mas não para sempre |
| Memória | 40 por NPC; −8 nitidez/mês para triviais; importância ≥ 60 preservada | Esquecer detalhes, não marcos |
| Níveis | 40 detalhados (≥ 60) · 400 intermediários (≥ 25) · resto agregado | Custo previsível |
| Modo diário | até 21 dias; depois semanal (dia útil ×5, fim de semana ×2) | Precisão quando importa, velocidade em saltos |
| Dias por sincronização | 3660 | Uma década por vez; o resto continua depois |
| Estimativa de atributos | aos 11 anos 2–10 pelo perfil; +1,2 a +12 por ano^0,85 | Comparável ao protagonista sem roteiro |

Medições reais (Node/Vitest, sintético): 1000 decisões 17–26 ms; 7 dias com 100/1 000/10 000 NPCs
sintéticos 316–505 / 263–481 / 371–435 ms; um ano da campanha de Nico 0,7–0,9 s (241 KB); dez anos
4,1–5,6 s, estado estável em ~758 KB.

## 17. Vida acadêmica (etapa 10, `data/rules/schoolRules.ts`, versão 0.10.0-1)

| Parâmetro | Valor | Motivo |
|-----------|------:|--------|
| Grade | 6 períodos de 60 min (9h–16h50), 2 sessões/semana por disciplina; Astronomia 22h30 (70 min); voo até 20/12 | Semana parecida com a dos livros, sem lotar o dia |
| Esforço de referência | 0,81 por hora de aula (medido: 69 aulas de Feitiços → teoria 20,0 e prática 28,4 pontos) | Exigências calculadas do motor da etapa 3, não arbitradas |
| Fator de exigência | 1,1 × (ganho de quem assiste a todas as aulas) / unidades do ano | Só a aula fica perto de "proficiente"; estudo leva além |
| Estados | introduzido 5 % · compreendido/praticado 50 % · proficiente 100 % · avançado 180 % | Teoria e prática separadas |
| Estudo antecipado | pré-requisitos com teoria ≥ 50 % | Sem pular etapas |
| Deveres | 1 por disciplina por semana; 30 + 10 × ano minutos; prazo 7 dias | Esforço moderado; progresso só por estudo real |
| Frequência | aviso após 3 faltas; carta após 6 | Consequência proporcional |
| Prova | domínio 0,70 · experiência 0,08 · atributos 0,12 (teto 0,15) · preparação 0,10 · fadiga até −0,15 · variação ±0,06 | Nenhum atributo aprova sozinho |
| Conceitos | O ≥ 1,1 · E ≥ 0,9 · A ≥ 0,7 · P ≥ 0,5 · D ≥ 0,3 · T | Escala oficial; O, E e A aprovam |
| Provas | teórica 9h30 (120 min), prática 14h (60 min); resultados 25/7 | Calendário de junho |
| Pontos | aula: prêmio 12 %, perda 10 %; 5–10 pontos; favoritismo ×1,5 (prêmio) / ×0,4 e ×1,3 (perda); protagonista 18 %; livro limitado a 400 lançamentos | Pontos vivos sem inflar o save (349 → 185 KB em sete anos) |
| Disciplina | descoberta-base 15/25/35/50/65 % por gravidade; furtividade reduz até 50 %; testemunhas +25 %; pontos 5/10/20/50/100; detenção ≥ 2; carta e advertência ≥ 3; 3 advertências = período de prova | Proporcional; suspensão/expulsão nunca automáticas |
| Biblioteca | 14 dias, até 4 livros, 8 resultados | Simples |
| Vira-Tempo | a partir do 3º ano; média ≥ 1,0; nenhuma infração descoberta | Nunca automático |
| NPCs | 2–3 optativas; aula de NPC detalhado 3 h + 2 h por dia útil na grade real; intermediário 15 h + 10 h por semana nas aulas reais da semana; nota pelo conhecimento desde o início da escola na campanha | Mesma régua do protagonista, sem passado inventado |
| Sincronização | até 4000 dias; 400 eventos, 200 cartas, 40 boletins, 400 marcas | Saves estáveis |

Medições reais (Node 22, 4 núcleos, Vitest, sintético): grade 6–10 ms na primeira vez, ~0 ms em cache;
escola criada em 53–57 ms; uma semana de aulas 43–51 ms; aba (view model) 2,6–3,2 ms; sete anos completos
(sem vida social) 1,45–1,62 s com estado final de 181–185 KB; um mês com vida social 135–205 ms; um ano
letivo com vida social 0,9–1,1 s.

Resultado de calibração (Nico, 1º ano, só aulas, sem estudo): 0 faltas; finais E em quatro
disciplinas, A em duas e P em Defesa; deveres não entregues. Colegas do 1º ano ficam entre A e E na maioria das
disciplinas; quem é simulado em detalhe e estuda sozinho fica mais alto.
