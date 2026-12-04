# Regras gerais do RPG

> Princípios e regras de jogo por etapa. Fórmulas e parâmetros numéricos ficam em
> `docs/BALANCING.md`; o funcionamento técnico do tempo, em `docs/TIME_SYSTEM.md`.

## Papéis

- **Jogador:** controla exclusivamente o protagonista — o que ele pensa, diz e tenta fazer.
- **Mestre (motor + futura IA):** controla o mundo, os NPCs e as consequências.
- **Motor de regras:** é a única autoridade sobre valores mecânicos (atributos, recursos,
  tempo, dinheiro, relacionamentos). A IA propõe narrativa; o motor valida e aplica.

## Mundo

- O mundo continua existindo e mudando sem o protagonista.
- O cânone é uma trajetória possível, não um roteiro. Eventos podem ser alterados.
- NPCs têm objetivos, rotinas e memória próprios (etapa 9).
- Mortos não retornam arbitrariamente; exceções precisam de regra explícita do mundo.

## Escolhas e consequências

- Toda escolha relevante gera consequências registradas e permanentes.
- Escolhas mostram apenas o que o personagem pode saber: risco conhecido, tempo estimado,
  requisitos. Consequências ocultas nunca são reveladas antecipadamente.
- Decisões irreversíveis exigem confirmação explícita.
- A ação personalizada (texto livre) será interpretada e resolvida pelo motor na etapa 6.

## Progressão

- Gradual e conquistada; sem saltos arbitrários.
- Potencial ilimitado ≠ crescimento exponencial: retornos decrescentes são esperados.
- Conhecimento teórico e domínio prático são medidas distintas.

## Recursos exibidos (contratos visuais da etapa 1)

Saúde, reserva mágica, fadiga e dinheiro (galeões, sicles, nuques) já possuem lugar na
interface. Seus significados mecânicos serão definidos nas etapas 3, 4 e 16.

## Criação de personagem (etapa 2)

Princípios: (1) o jogador controla o protagonista; (2) a idade é sempre calculada das datas;
(3) potencial ilimitado ≠ crescimento exponencial (regra `exponentialGrowth` fixa em `false`);
(4) nenhum talento concede domínio inicial (`mastery: 'none'`); (5) talentos latentes existem,
mas não são conhecidos; (6) afinidade ≠ conhecimento ≠ atributo; (7) ascendência não altera
potencial (nascido trouxa sem penalidade, sangue puro sem bônus); (8) condição econômica não
determina personalidade; (9) aparência não concede poderes; (10) a casa atribuída só é definida
pela seleção na história; (11) preferência de patrono não é capacidade; (12) nada entra no
inventário sem origem coerente; (13) preferências narrativas não alteram a matemática;
(14) modos são predefinições editáveis de um único conjunto de regras; (15) nenhuma ambição vira
missão obrigatória.

### Valores provisórios (game design, revisáveis na etapa 3)

| Item | Valor |
|---|---|
| Início absoluto | 12 atributos em 1 (total 12) |
| Início equilibrado | todos = 2 (<11 anos), 3 (11–13), 4 (14–17), 5 (18+) |
| Limites comuns | 1 a 20; sandbox/“atributos livres”: 0 a 9999 (limite técnico) |
| Distribuição de pontos | 24 pontos acima do mínimo (hardcore: 18) |
| Custo de talentos | comum 1 · incomum 2 · raro 3 · muito raro 4 · lendário 5 |
| Orçamento de talentos | canônico 6 · alternativo 8 · hardcore 4 · sandbox livre |
| Combinação excepcional | 2+ talentos muito raros/lendários: só com a regra ativa (alternativo, sandbox) |
| Moeda | 1 galeão = 17 sicles = 493 nuques; valores guardados em nuques inteiros |
| Ano escolar | começa em 1º/set; ano = idade em 1º/set − 10 (1º ano aos 11) |

Severidades da revisão: **erro** (impede iniciar), **aviso**, **escolha incomum permitida**,
**funcionalidade futura**. Ex.: potencial ilimitado com todos os atributos em 1 é aviso.

## Atributos, ranks e progressão (etapa 3)

Detalhes, parâmetros e resultados de simulação: `docs/BALANCING.md`.

Princípios: (1) o motor local é a única autoridade sobre valores — a IA nunca altera atributos,
recursos, regras ou experiência, apenas pede ações (treinar, descansar, consolidar, agir,
consultar); (2) atributos evoluem pela atividade relacionada à sua natureza, nunca por XP
genérico; (3) retornos decrescentes D(A) = 1 + (A/100)^1,35 — o mesmo esforço rende menos em
níveis maiores; (4) potencial ilimitado = sem teto (`null`), nunca crescimento exponencial;
(5) poder ≠ reserva ≠ controle; inteligência ≠ conhecimento; sabedoria não cresce só com a
idade; (6) Sorte não é treinável: muda ±3 apenas por eventos validados e desloca
probabilidades em no máximo 4 pontos percentuais (0 continua 0); (7) progresso fracionário é
preservado em ponto fixo e nunca arredondado para cima; (8) parte do progresso só se consolida
com sono, revisão, prática ou descanso; (9) energia máxima = Reserva efetiva; o Controle reduz
apenas o desperdício; (10) saúde máxima = 50 + 10·√Constituição; (11) fadiga física, mental e
mágica (0–100) reduz rendimento e valores efetivos; exaustão impede treinar; (12) recuperação
só com duração explícita de jogo, nunca pelo relógio real; (13) modificadores temporários não
mudam o rank; (14) ranks medem desenvolvimento global, não combate; avaliações não decidem
vencedores; (15) operações repetidas não geram ganho duplicado; falhas não alteram o estado.

### Ranks

| Rank | Soma mínima | Requisito qualitativo |
|---|---|---|
| E | 12 | — |
| D | 600 | — |
| C | 1 200 | — |
| B | 2 400 | conhecimento consolidado em uma área + 60 de experiência |
| A | 4 000 | um caminho: pesquisa, combate, alquimia, ensino, invenção, cura, encantamento, conhecimento ou multidisciplinar |
| S / SS / SSS / EX | 6 000 / 10 000 / 18 000 / 35 000 | evidências validadas por regras do motor (sistemas futuros) |

Sem requisito, a ficha mostra o patamar numérico e o rank consolidado separadamente.

### Dificuldade × velocidade
A **velocidade de progressão** da campanha multiplica o esforço (muito lenta 0,6 · lenta 0,8 ·
normal 1 · rápida 1,3). A **dificuldade** altera fadiga, recuperação, risco e o rigor de
pré-requisitos, nunca o ritmo de aprendizado. Mudanças de regras ficam registradas no
histórico da campanha (`rulesHistory`).

## Calendário, tempo, agenda e rotinas (etapa 4)

Princípios: (1) o **relógio do mundo** é a fonte única do tempo da campanha — a data exibida
deriva dele; (2) o tempo só passa por ações do jogador (avançar, treinar ou descansar
diretamente), nunca pelo relógio real; (3) todo minuto é usado uma única vez — atividades não se
sobrepõem e a multitarefa não cria tempo extra; (4) rotinas permanentes continuam até o jogador
pausar, concluir ou abandonar; (5) a mesma mecânica vale em qualquer modo de avanço — avançar de
15 em 15 minutos ou um dia inteiro dá o mesmo resultado; (6) nenhum progresso é inventado:
relatórios, gráficos e histórico mostram só o que o motor realmente processou; (7) o mestre
narrativo (futuro) só consulta o tempo, cria compromissos (sempre pedindo confirmação) e
programa acontecimentos — nunca altera atributos.

### Calendário e relógio
- Gregoriano (proléptico em épocas antigas), anos 1 a 9999, dias e horas exatos.
- Idade sempre calculada; aniversário de 29/fev em 28/fev nos anos comuns.
- Estações por hemisfério do país do personagem (sem clima simulado); períodos do dia
  (madrugada, manhã, meio-dia, tarde, anoitecer, noite) são só rótulos.
- Calendário escolar por ano letivo, com a natureza de cada data: **canônica**, **estimada** ou
  **regra de design**. Hogwarts: Expresso em 1º/set (canônico); férias de Natal e de Páscoa
  passadas no castelo; encerramento em 30/jun e férias de verão em casa (design). A campanha
  pode ajustar datas estimadas e de design, nunca as canônicas.

### Agenda e compromissos
- Compromissos têm data, hora e duração exatas, local, prioridade, participantes, requisitos,
  situação (planejado, confirmado, em andamento, concluído, cancelado, adiado, perdido,
  bloqueado) e origem. Precisam começar no futuro.
- Fixos ficam no horário; flexíveis podem ser reagendados. Execução automática ou "perguntar
  antes" (o avanço para no início). Compromissos criados pelo mestre sempre pedem confirmação.
- Conflitos são mostrados na criação; a agenda do dia mostra o plano real, o que não coube e o
  motivo.
- Compromissos futuros e em aberto podem ser **editados** (título, data, duração, local…); um
  confirmado cujo horário muda volta a "planejado" e pede nova confirmação. Encerrados, já
  iniciados ou no passado não podem ser editados.
- A agenda pode ser vista por **ano** (12 meses com fases escolares, dias marcados e contagens),
  **mês**, **semana** e **dia**: hoje mostra o plano real, dias futuros são previsões com o estado
  atual e dias passados mostram só o que foi registrado. Olhar a agenda nunca passa o tempo.

### Rotinas permanentes
- Uma rotina é uma definição: atividade, recorrência (diária, dias da semana, semanal/quinzenal,
  mensal, anual, a cada N dias, ciclo de N dias, quando houver tempo livre), período letivo/férias, estações,
  horário fixo ou janela flexível, duração, intensidade, prioridade, condições, objetivos,
  projetos vinculados e variantes (férias, período letivo, fim de semana, viagem, recuperação).
- Ocorrências não são criadas antecipadamente: cada dia é calculado a partir da definição.
- Estados: **ativa**, **pausada**, **bloqueada** e **suspensa** (pelo motor, retomam sozinhas
  quando a causa some; pelo jogador, só ele retoma), **concluída** e **abandonada**.
- **Abandono é definitivo:** a rotina nunca volta sozinha e não pode ser editada; "reativar" cria
  uma rotina nova vinculada à antiga (histórico preservado, objetivos zerados).
- Necessidades básicas (sono, refeições, higiene) já vêm ativas em toda campanha; podem ser
  editadas, mas só saem com uma substituta do mesmo tipo.
- Objetivos (atributo, horas, conhecimento, estágio de projeto) avisam quando cumpridos e podem
  continuar, reduzir, encerrar a rotina ou perguntar.
- Modelos prontos: estudante equilibrado, estudante dedicado, duelista, pesquisador, atleta,
  multidisciplinar, vida tranquila e personalizado.

### Métodos de treino e sequências de fases
- Um **método** descreve como treinar: etapas (observação, estudo teórico, orientação, execução,
  análise, correção, otimização, consolidação), revisão, descanso e avaliação. Até 20 por
  personagem.
- O efeito vem só das etapas: pequenos bônus (análise e correção reduzem a estagnação; revisão
  espaçada consolida melhor; sem execução a prática rende menos), limitados a −10 % … +15 %.
  O **nome nunca dá eficiência**. Orientação sem orientador disponível não tem efeito.
- Uma rotina de treino pode usar um método; o resultado observado (ganho por hora) fica
  registrado no método.
- Uma **sequência de fases** transforma as etapas do método em rotinas: cada fase tem duração,
  sessões, atividade, objetivo, pré-requisitos, resultado esperado e repetição ("a cada ciclo" ou
  "só no primeiro ciclo"). As fases ocupam dias seguidos de um ciclo — **uma por vez, nunca todas
  no mesmo dia** —, com pausa opcional no fim; o ciclo recomeça ou acontece uma vez só. Cada fase
  segue as regras normais (sono, refeições, recursos da atividade, fadiga, conflitos).

### Prioridades e conflitos
- Prioridades: obrigatória > muito alta > alta > normal > baixa > opcional. O dia é montado nessa
  ordem; fixas antes de flexíveis.
- Em conflito, cada rotina segue sua política: reagendar, encurtar (mínimo útil), pular
  (registrada como perdida) ou perguntar. Nada some sem registro.
- Multitarefa só entre atividades compatíveis (nunca durante o sono), com rendimento reduzido.
- Sobrecarga (mais de 12 h de atividades exigentes no dia) gera aviso; a adaptação automática
  reduz a intensidade com fadiga alta e troca por descanso perto da exaustão, se permitido.

### Descanso, sono e alimentação
- Sono necessário pela idade (11 h até 5 anos … 8 h dos 18 aos 64, 7,5 h depois) ou pelo perfil.
- Dormir menos cria **dívida de sono**; a partir de 4 h o aprendizado cai e a fadiga sobe
  gradualmente; o sono de recuperação (até +2 h por noite) paga a dívida.
- Refeições perdidas levam a "mal alimentado" e "com fome", que pioram o descanso e o
  aprendizado; dias bem alimentados recuperam o estado.
- Descanso, lazer e sono recuperam energia e fadiga e consolidam o progresso pendente; a
  qualidade depende do local (cama) e da alimentação.
- Treino e descanso diretos (pela ficha) também gastam tempo do mundo.

### Avanço do tempo e interrupções
- Modos: duração (minutos a séculos), até uma data, próximo período, amanhã, próximo
  acontecimento, próxima atividade, próximo compromisso, próximo objetivo e próximo acontecimento
  importante. Avanços acima de 30 dias pedem confirmação.
- A **prévia** separa três coisas: o **planejamento** (rotinas ativas, compromissos, projetos e
  interrupções conhecidas no período), a **estimativa** de horas por atividade com o estado atual
  (aproximada) e o **resultado confirmado**, que só aparece no relatório depois do avanço.
- Durante avanços longos, o progresso mostra a data inicial, o destino, a data processada e a
  porcentagem do tempo do mundo (não é uma estimativa de tempo real); cancelar vale no próximo
  ponto seguro.
- Políticas: **detalhada**, **equilibrada**, **acelerada** e **personalizada** — mudam só quando o
  avanço para e o detalhe do relatório, nunca os resultados.
- Acontecimentos críticos e decisões obrigatórias sempre interrompem. Enquanto houver decisão
  obrigatória aberta, não é possível avançar, continuar, treinar ou descansar diretamente.
  Escolhas irreversíveis pedem confirmação.
- Um avanço interrompido guarda o destino original e pode continuar depois (resolvida a
  decisão) ou ser substituído por um novo. Cancelar preserva todo o tempo já processado.
- Fechar o navegador no meio de um avanço perde no máximo o processamento do último segundo
  (pontos de controle são salvos a cada segundo): a campanha reabre no último ponto salvo, com o
  avanço interrompido e pronto para continuar.
- Acontecimentos ocultos nunca aparecem antes da hora; parciais mostram só o título público.
  Um oculto comum acontece sem aviso; um oculto **crítico** interrompe com o motivo genérico
  "Acontecimento inesperado", sem revelar o que é.

## Salvamento, memória e continuidade (etapa 5)

### Salvamento
- O progresso é gravado automaticamente a cada ação confirmada; não existe "esqueci de salvar".
  O indicador na barra superior mostra sempre a verdade (salvo, salvando, falha, conflito, somente
  leitura, recuperação, demonstração).
- A regra **Salvamento** escolhida na criação vale para a campanha inteira:
  - **Livre:** salvamentos manuais, restaurações ilimitadas e ramificações.
  - **Checkpoints:** salvamentos manuais e até 5 restaurações voluntárias.
  - **Permanente:** sem salvamentos manuais, sem voltar atrás e sem ramificações. Backups técnicos
    existem só para proteger contra corrupção de dados.
  - **Personalizado:** como livre.
- Restaurar volta a campanha inteira (estado e memórias) ao ponto escolhido; um backup do estado
  atual é criado antes. **Ramificar** cria uma nova trajetória independente; a original continua.
- Arquivar torna a campanha somente leitura; excluir apaga só aquela campanha (confirmação com
  contagens). Uma campanha aberta em duas abas só pode ser jogada em uma; a outra fica em leitura.
- Salvamentos ficam neste navegador. Para trocar de aparelho: exportar → transferir o arquivo →
  importar. Nada vai para servidores; não há conta.

### Memória e continuidade
- O que aconteceu fica registrado para sempre no arquivo histórico; o estado atual guarda só uma
  janela recente, mas nada importante some por ficar antigo.
- **Promessas não expiram com o tempo.** Só expiram depois de um prazo combinado; cumprir ou
  quebrar exige evidência registrada. Correções ficam marcadas como correção.
- **Projetos abandonados continuam abandonados**; lembrar não é retomar.
- Personagens só sabem o que testemunharam, ouviram, leram ou deduziram. Lembranças podem ser
  percepções, opiniões, suspeitas, rumores ou erros — não são verdade absoluta. O estado confirmado
  pelo motor sempre prevalece.
- **Anotações do jogador** nunca são conhecidas por personagens (nem pelo protagonista). Notas do
  personagem são o diário dele.
- Segredos que o protagonista não conhece não aparecem em pesquisas, listas ou contagens.
- Objetivos são definidos pelo jogador; o sistema nunca inventa objetivos.
- Resumos de períodos são gerados por regras e não substituem os registros originais; atividades
  repetitivas são agregadas ("Treino: 300×").
- O futuro mestre narrativo (etapa 6) receberá só o contexto relevante e autorizado; textos
  guardados são tratados como dados, nunca como instruções.

## Mestre narrativo, escolhas e ações (etapa 6)

- O jogador controla só o protagonista; o mestre controla o mundo e os NPCs. Intenção ≠ tentativa ≠
  resultado: escrever "convenço e ela aceita" registra um objetivo, não um fato.
- Cada cena oferece 6–12 escolhas de abordagens diferentes (incluindo humor, opções incomuns e uma
  passiva) e uma ação livre com modos automático, ação, fala e pedido ao mestre.
- Falas entre aspas são preservadas literalmente. Ações compostas acontecem em ordem; condicionais
  executam só o caminho válido; ambíguas pedem esclarecimento sem passar o tempo.
- Ações incertas são resolvidas por teste de capacidade (atributos efetivos, dificuldade,
  modificadores, sorteio determinístico) com resultados graduais. Muitas ações não têm teste.
- Consequências são proporcionais; não há punição automática por ações bobas nem recompensa
  sistemática por imprudência. Decisões relevantes e consequências futuras vão para a memória.
- Tempo: ações gastam tempo pelo motor temporal (efeitos reais de fadiga e progresso); avançar dias
  usa o avanço real com rotinas e interrupções. Ocupado ou com decisão obrigatória, ações longas
  são recusadas.
- Feitiços, duelos, poções, quadribol, comércio e transformações são narrados como tentativa, com
  aviso da etapa em que o sistema completo chega.
- Capítulos só terminam sem decisão pendente; o texto integral fica nas Memórias.
- A IA externa é opcional e só melhora o texto; nunca decide resultados.

## Narrativa por capítulos (etapa 7.2)

- "Continuar a história" (ou escrever "Próximo", "Continue", "Prossiga") avança até o próximo ponto
  relevante; nunca escolhe pelo protagonista.
- **Seleção:** o jogador decide o que pede ao Chapéu; o motor decide a casa (atributos, pedido,
  preferência da criação e sorteio). Permanente.
- O tempo passa pelo motor temporal; pedidos como "pule para as férias de Natal" ou "avance até o fim
  do semestre sem rotinas" são entendidos (`NARRATIVE_PACING.md`).
- Decisões comuns podem surgir no cotidiano (sorteadas pelo motor) e têm consequências na memória.

## Linha temporal e história alternativa (etapa 8)

- O mundo continua sem o protagonista: os acontecimentos dos livros acontecem nas datas de
  referência **se** as condições valerem. Nenhum acontecimento é forçado nem refeito.
- Mortos não voltam; objetos destruídos não voltam; datas passadas não voltam.
- O protagonista só sabe o que viveu, leu ou ouviu. Notícias chegam com atraso e como testemunho,
  nunca como prova; contar a alguém passa a informação adiante mais fraca.
- Oportunidades históricas aparecem na história como decisão: agir (teste pelo motor com os
  atributos efetivos) ou deixar para lá (a oportunidade pode voltar depois de 30 dias, se ainda
  valer). Nenhuma escolha diz se mantém ou muda os livros.
- Modos: cânone rígido, dinâmico (padrão), história alternativa, sandbox e personalizado; modo e
  conhecimento prévio só mudam antes do primeiro acontecimento vivido.
- A comparação com os livros é opcional, desligada por padrão e só exibe.

## Autonomia dos NPCs e vida social (etapa 9)

- As pessoas vivem sozinhas: rotina (aulas, refeições, trabalho), tempo livre escolhido pela
  personalidade, objetivos e necessidades, emoções, memórias e progressão pelas mesmas regras do
  protagonista.
- Relações são de mão dupla e diferentes em cada sentido (14 dimensões). Categorias (amigo, rival,
  inimigo…) são derivadas, nunca escolhidas.
- Repetir a mesma ação com a mesma pessoa rende cada vez menos; há um teto semanal de aproximação.
- Promessas não expiram sozinhas; só quem prometeu as resolve. Quebrar pesa proporcionalmente; pedir
  desculpas repara em parte, nunca de imediato.
- Romance só entre pessoas de idade compatível, nunca entre adulto e menor, nem com relação de
  autoridade ou família; quem recebe decide pelos próprios sentimentos. Sem conteúdo sexual.
- O protagonista só conta o que sabe; quem ouve decide o que fazer. Um NPC que sabe de algo importante
  pode agir por conta própria e mudar a história (ações autônomas da linha temporal).
- Números ocultos e conhecimento privado só aparecem com opções explícitas na Configuração.

## Vida escolar (etapa 10)

- Aulas são rotinas permanentes executadas pelo tempo; o conhecimento vem do motor de progressão e é
  distribuído pelas unidades do currículo que você tocou. Teoria e prática são medidas separadamente.
- Faltar não ensina; estudar recupera. Deveres só avançam com estudo real.
- Provas: domínio 70 %, experiência, atributos (com teto), preparação, fadiga e variação do dia. Conceitos
  O, E e A aprovam; P, D e T reprovam.
- N.O.M. no 5º ano; turmas de N.I.E.M. exigem a nota mínima do professor da época.
- Pontos das casas com autoridade e motivo; Taça pela soma real. Infrações só são descobertas com
  testemunhas ou descuido; consequências proporcionais; suspensão e expulsão nunca automáticas.
- Vira-Tempo nunca automático (pedido, notas altas, conduta limpa).
- Parâmetros: `docs/BALANCING.md` §17.
