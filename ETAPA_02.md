# Etapa 02/20 — Criação de personagem e personalização da campanha

Requisitos registrados a partir da solicitação original (resumo fiel). Versão alvo: **0.2.0**.
Próxima etapa (só com autorização): 03 — atributos, ranks e progressão gradual.

## 1. Continuidade
- Continuar o projeto existente; ler CLAUDE.md, PROJECT_STATUS.md, README.md, docs/* e CHANGELOG.md antes de alterar.
- Preservar identidade visual, arquitetura, responsividade e funcionalidades da etapa 1.
- Baixo consumo de recursos (PCs fracos, notebooks antigos, celulares de entrada). Funcionar offline.
- Implementar somente criação de personagem e configuração inicial da campanha.

## 2. Objetivo
"Nova campanha" abre um criador completo. Configurar: identidade, aparência, nacionalidade, origem familiar,
condição econômica, personalidade, valores, ambições, talentos, potencial, afinidades, condições iniciais, época,
localização inicial, regras, dificuldade, liberdade narrativa, mortalidade, preferências de jogabilidade.
O personagem é entidade real no estado do jogo. Permitir personagens canônicos e totalmente personalizados.
Sem protagonista obrigatório nem história obrigatória.

## 3. Princípios (registrar em GAME_RULES.md)
1 Origem não determina destino. 2 Talento ≠ domínio. 3 Potencial ≠ poder atual. 4 Riqueza ≠ inteligência.
5 Sangue puro ≠ superioridade mágica. 6 Personalidade não determina a casa. 7 Aparência não determina capacidade.
8 Nacionalidade não limita potencial. 9 Ambições mudam. 10 Pode começar sem talentos. 11 Pode começar com todos
os atributos em 1. 12 Novas habilidades durante a campanha. 13 Ninguém nasce destinado a vencer. 14 Nenhum
conhecimento não adquirido. 15 A IA futura respeita todas as características.

## 4. Fluxo (assistente em 10 seções)
A Configuração da campanha · B Identidade · C Aparência · D Origem familiar · E Personalidade · F Talentos e afinidades ·
G Potencial e atributos iniciais · H Contexto inicial e objetivos · I Regras avançadas · J Revisão e confirmação.
Ações: avançar, voltar, editar anteriores, salvar rascunho, cancelar, reiniciar, gerar aleatório, configurações
recomendadas, personalizar cada opção. Campos opcionais não obrigatórios. Explicar efeitos de cada escolha.
Barra de progresso. Seções carregadas sob demanda. Celular: uma seção por vez, navegação compacta.

## 5. Modos (predefinições editáveis de UM conjunto único de regras)
- Canônico: raridade respeitada, limites rigorosos, história segue causas originais sem interferência, progressão equilibrada; não linear.
- História alternativa: interferência significativa (salvar personagens, impedir eventos, alianças, segredos, guerras, organizações); mundo recalculará dependências no futuro.
- Sandbox: talentos personalizados, potencial ilimitado, atributos personalizados, origens incomuns, formas raras, novas magias, épocas personalizadas — liberdade com regras.
- Hardcore: mortalidade ativa, recursos limitados, progressão exigente, ferimentos persistentes, consequências irreversíveis, salvamento restrito. Não reduzir atributos artificialmente.
- Personalizado: todas as regras configuráveis.

## 6. Época histórica
Opções: Fundação de Hogwarts (~séc. X), Era medieval bruxa, Séculos de expansão da sociedade mágica, Era de Grindelwald,
Era dos Marotos (1970s), Primeira Guerra Bruxa, Era Harry Potter (1991), Segunda Guerra Bruxa, Pós-guerra (1998+),
Próxima geração, Futuro distante, Data personalizada.
Cada uma: nome, período aproximado, descrição histórica, contexto político, social, instituições, conflitos,
nível de conteúdo disponível. Diferenciar datas canônicas, estimativas e períodos de campanha. Não inventar fatos
oficiais. Só seleção e armazenamento agora (simulação: etapas 7–8). Avisar quando a época não tem conteúdo.

## 7. Datas e idade
Definir nascimento, data inicial, idade inicial, período escolar. Recomendado: 11 anos, 1991, perto da carta.
Permitir infância, antes de Hogwarts, 1º ano, anos posteriores, pós-formatura, adulto, velhice, idade personalizada.
**Idade sempre calculada das datas** (nunca armazenada). Validar datas existentes, bissextos, nascimento ≤ início,
idade × situação escolar, época × localização. Sem avanço temporal (etapa 4).

## 8. Identidade
Nome, sobrenome, nome completo derivado, apelido, gênero, pronomes, nacionalidade, país e cidade de nascimento,
residência, idioma principal, idiomas adicionais. Caracteres internacionais, acentos, nomes compostos; não impor
nomes britânicos; nacionalidade não afeta personalidade/talento.
Gerador de nomes procedural local: nome, sobrenome, completo, origem cultural, bloquear campos.

## 9. Aparência
Olhos (cor, formato), cabelo (cor, comprimento, estilo, textura), pele, rosto, altura, constituição, marcas de
nascença, sardas, cicatrizes, características incomuns, descrição livre. Características fantásticas (olhos
vermelhos, cabelo prateado natural, heterocromia, metamorfomagia) só se as regras permitirem; aparência não
concede poderes. Separar aparência original, atual, alterações temporárias e permanentes (só estrutura).
Retrato: retratos locais, avatar procedural simples, importar imagem do dispositivo (otimizar ≤512×512, preferir
IndexedDB), iniciais, remover. Sem 3D, sem IA, sem carregar muitos retratos grandes.

## 10. Origem mágica
Nascido trouxa (sem penalidade), mestiço, sangue puro (sem bônus de poder), desconhecida (descoberta na campanha),
personalizada. Condições: órfão, adotado, criado por parentes/trouxas/bruxos, família dividida/desconhecida/
tradicional/multicultural. **Ascendência separada da estrutura familiar.**

## 11. Família inicial
Cada familiar: id, nome, sobrenome, parentesco, nascimento (se conhecido), nacionalidade, ocupação, condição
mágica, personalidade resumida, estado de vida, relação com o protagonista, descrição.
Tipos: pai, mãe, pais adotivos, irmãos, irmãs, avós, tios, responsáveis, outros.
Modos: gerada automaticamente, parcialmente personalizada, totalmente personalizada.
Situação: unida, afetuosa, reservada, conflituosa, distante, rigorosa, protetora, desestruturada, personalizada.
Sem tragédias forçadas. Armazenar entidades e vínculos consistentes (simulação: etapa 18).

## 12. Condição socioeconômica
Miserável, pobre, humilde, classe média, confortável, rica, muito rica, aristocrática, personalizada.
Não determina personalidade nem potencial. Diferenciar patrimônio familiar, dinheiro pessoal, renda familiar,
recursos acessíveis ao personagem. Valores monetários **inteiros na menor unidade** (nuques). Sem economia
fictícia conflitante (economia: etapa 16).

## 13. Personalidade
Traços independentes 0–100 (curiosidade, ambição, coragem, prudência, empatia, disciplina, criatividade,
sociabilidade, competitividade, paciência, lealdade, independência, honestidade, autocontrole, persistência,
humildade). Não são poder. Nunca bloquear ações. Evolui. Arquétipos opcionais que só preenchem valores:
estudioso, explorador, inventor, estrategista, protetor, competidor, líder, pesquisador, sonhador, rebelde,
reservado, diplomata, personalizado.

## 14. Valores, medos, motivações
Valores (família, conhecimento, liberdade, justiça, poder, lealdade, amizade, independência, riqueza,
reconhecimento, descoberta, proteção, tradição, igualdade + personalizados). Medos (perder pessoas, fracassar,
rejeição, perder liberdade, ser esquecido, morrer, incapacidade, nenhum declarado, personalizado).
Motivações (aprender magia, duelista, família, superar dificuldades financeiras, proteger, invenções, explorar,
fama, conhecimento proibido, descobrir origem, vida tranquila, "Minha história revelará minhas ambições").
Nenhuma vira missão obrigatória.

## 15. Talentos inatos (catálogo modular)
Campos: id, nome, descrição, categoria, raridade, origem, pré-requisitos, restrições, incompatibilidades,
efeitos previstos, limitações, nível inicial de manifestação, classificação canônica/original, estado de
implementação. Categorias: canônicos inatos, predisposições naturais, personalizados, características raras.
Itens: Metamorfomagia (sem domínio, imortalidade, rejuvenescimento, cura, alteração ilimitada), Legilimência
natural (sem leitura perfeita, controle absoluto, oclumência automática), Ofidioglossia (sem controle de
serpentes), Memória excepcional (memória fotográfica perfeita só como personalizada), Reserva mágica excepcional
(matemática na etapa 3), Afinidade com voo, com criaturas, com Poções, com Runas, Intuição para magia sem varinha,
Talento personalizado (nome, descrição, origem, efeito, limitações, raridade, condições; nunca executa código;
efeitos pendentes de validação), Nenhum talento.

## 16. Seleção e equilíbrio
Sistemas: equilibrado (orçamento de pontos, custos por raridade documentados como game design), livre, aleatório.
Configurar mín./máx., raros, personalizados, ausência, combinações excepcionais. Talentos latentes. Distinguir
existente, conhecido, manifestado, dominado. Não revelar talentos ocultos na interface normal.

## 17. Potencial
Limitado, comum, elevado, excepcional, ilimitado, personalizado. Independente do poder atual.
**Ilimitado ≠ crescimento exponencial** (nem aprendizado instantâneo, poder inicial, reserva infinita, maestria,
invulnerabilidade, imortalidade, vitória). Pode começar com tudo em 1; avanço fica mais difícil quanto mais
desenvolvido. Sem fórmulas (etapa 3).

## 18. Afinidades (separadas de talentos)
Feitiços, Transfiguração, Poções, Herbologia, Defesa, Magia mental, Magia antiga, Alquimia, Runas, Aritmancia,
Voo, Criaturas, Cura, Artificiaria, Não verbal, Sem varinha, Nenhuma afinidade especial. Configurar afinidade
geral, específicas, facilidades e dificuldades. Afinidade ≠ conhecimento. Não duplicar efeitos com talentos.

## 19. Atributos iniciais (12)
Poder mágico, Reserva mágica, Controle mágico, Inteligência, Sabedoria, Percepção, Agilidade, Constituição,
Vontade, Carisma, Afinidade mágica, Sorte. Predefinições: Início absoluto (todos 1, total 12), Equilibrado
(provisório, documentado), Distribuição de pontos, Aleatório, Personalizado. Sandbox/Personalizado podem sair
dos limites comuns. Rejeitar negativos, NaN, Infinity, não numéricos, fora do limite técnico. **Soma calculada,
nunca armazenada.**

## 20. Conhecimento inicial (separado de atributos)
Nenhum, básico sobre sociedade bruxa, familiar, educação doméstica, escolar anterior, profissional, personalizado.
Configurar disciplinas, feitiços iniciais, experiências, conhecimentos trouxas, idiomas, formação escolar e
profissional. Só armazenar (grimório: etapa 11). Nascido trouxa de 11 anos pode não saber nenhum feitiço.

## 21. Escolas e casa
Hogwarts, Castelobruxo, Beauxbatons, Durmstrang, Ilvermorny, Mahoutokoro, Uagadou, Koldovstoretz, educação
doméstica, personalizada, nenhuma. Só Hogwarts terá conteúdo completo (etapa 10); demais = expansão futura.
Casa: Chapéu Seletor decide, preferência por cada casa, escolha direta (quando permitida), sem preferência.
Distinguir casa desejada, preferência declarada e **casa atribuída (indefinida antes da seleção)**.

## 22. Cenário inicial
Em casa antes da magia, recebendo a carta, preparando materiais, Beco Diagonal, Expresso de Hogwarts, chegando
ao castelo, ano escolar posterior, após a formatura, iniciando profissão, residência familiar, personalizado.
Respeitar idade, data, época, conhecimentos, família, instituição, regras. Não obrigar a carta. Sem capítulo
narrativo; criar objeto estruturado de contexto inicial para o mestre (etapa 6).

## 23. Varinha, patrono, animagia, companheiros (só campos)
Varinha: ainda não possui (campo vazio), escolhida na história, anterior, personalizada — sem compatibilidade
fictícia. Patrono: desconhecido, preferido, personalizado (preferência ≠ capacidade). Animagia: sem interesse,
quer aprender, forma desejada, histórico anterior (se compatível). Companheiros: nenhum, coruja, gato, sapo,
existente, personalizado — nada adicionado ao inventário sem origem coerente.

## 24. Regras avançadas (agrupadas; marcar as não aplicadas ainda)
Progressão (muito lenta, lenta, normal, rápida, personalizada) · Dificuldade (narrativa, fácil, normal, difícil,
hardcore, personalizada) · Fidelidade ao cânone (rigorosa, equilibrada, flexível, sandbox) · Alterações
históricas (permitidas, restritas, fortemente restritas — nunca forçar o impossível) · Mortalidade (normal,
reduzida, hardcore, personalizada) · Envelhecimento (natural, personalizado, desativado no sandbox) · Economia
(simplificada, equilibrada, realista, personalizada) · Relacionamentos (simplificados, detalhados, realistas) ·
Autonomia dos NPCs (equilibrada, elevada, personalizada) · Frequência de acontecimentos (baixa, normal, alta,
personalizada) · Magia original (permitida, restrita, livre nas regras personalizadas) · Talentos personalizados
(permitidos, desativados) · Conhecimento metanarrativo (jogador conhece o cânone e personagem não; personagem
conhece — com origem narrativa registrada; personalizado; NPCs nunca sabem que o jogador conhece o futuro) ·
Spoilers (ocultar desconhecido, só público, enciclopédia completa) · Salvamento (normal, checkpoints,
consequências permanentes, personalizado).

## 25. Preferências narrativas (não alteram matemática)
Detalhamento (resumido, equilibrado, detalhado, cinematográfico) · Estilo (aventura, cotidiano, acadêmico,
mistério, drama, fantasia sombria, equilibrado, personalizado) · Diálogos (poucos, moderados, frequentes,
detalhados) · Ritmo (cena, dia a dia, capítulos, períodos maiores, adaptável) · Escolhas (poucas, moderadas,
muitas, ações livres prioritárias) · Perspectiva (1ª, 2ª, 3ª pessoa). Ação personalizada sempre disponível.

## 26. Predefinições de personagem (editáveis)
Bruxo comum · Aprendiz dedicado · Prodígio (sem maestria) · Explorador · Inventor ·
**Do zero ao ilimitado**: 11 anos, origem e economia personalizáveis, 12 atributos em 1 (total 12), potencial
ilimitado, crescimento gradual sem exponencial, sem maestria, talentos escolhidos, afinidade geral configurável,
casa pelo Chapéu (salvo preferência), ambições reveladas na história, alterações históricas livres,
envelhecimento natural, desenvolvimento por esforço. Sem nome/aparência/romance/carreira/história obrigatórios.

## 27. Geração aleatória
Aleatorizar identidade, aparência, família, nacionalidade, personalidade, talentos, potencial, afinidades,
atributos, ambições, contexto. Respeitar regras. Bloquear campos. **Semente reproduzível armazenada** (mesma
semente + versão do gerador + configurações = mesmo resultado). Sem serviços externos.

## 28. Revisão
Ficha completa (retrato, nome, idade, nacionalidade, origem, família, economia, aparência, personalidade,
valores, ambições, talentos, potencial, afinidades, atributos, total, época, local, instituição, preferência de
casa, dificuldade, regras especiais, preferências narrativas). Voltar a qualquer seção. Classificar: erros
impeditivos, avisos, escolhas incomuns permitidas, funcionalidades futuras. Ex.: ilimitado + tudo em 1 é aviso,
não erro.

## 29. Iniciar campanha
Validar, normalizar textos, gerar IDs, criar protagonista, familiares, talentos, configurações, atributos, data
inicial, semente, contexto inicial, versão das regras, primeiro estado consistente, persistir, abrir interface
principal. Sem história extensa: apresentação baseada só nos dados ("Uma nova história está prestes a começar…"),
informando que a resolução narrativa vem na etapa 6. Nunca usar dados de demonstração.

## 30–31. Dados e campanha como fonte de verdade
Modelos TS + schemas: CharacterIdentity, CharacterAppearance, CharacterOrigin, FamilyMember, FamilyRelationship,
PersonalityProfile, CharacterValues, CharacterMotivations, InnateTalentDefinition, CharacterTalent,
PotentialProfile, MagicalAffinity, InitialAttributes, InitialKnowledge, CampaignSettings, NarrativePreferences,
HistoricalEra, InitialScenario, CharacterCreationDraft, CharacterCreationResult, Campaign.
IDs estáveis (nunca nomes). Catálogo separado de instâncias. Campanha: metadados, versão do schema, versão das
regras, id, id do protagonista, data de criação, data inicial do mundo, configurações, personagens, relações,
atributos, talentos, afinidades, contexto, semente, estado de inicialização. Separar configurações originais,
estado atual, preferências de interface e dados demonstrativos. Preservar estado inicial para comparação. Sem
cópias divergentes.

## 32. Validação (Zod)
Obrigatórios, tamanhos, datas, IDs, números, enumerações, compatibilidade, talentos duplicados, relações,
referências inexistentes, aparência, regras, sementes, estado inicial. Textos do jogador são dados (nunca HTML/JS).

## 33. Rascunho e persistência mínima
Salvar rascunho; recuperar, descartar, reiniciar, continuar da última página, confirmar substituição. Retratos
em IndexedDB. Gravações agrupadas (não a cada tecla) com proteção contra perda. Campanha recém-criada recuperável
após recarregar. Slots/checkpoints/exportação/migrações: etapa 5 (manter compatibilidade).

## 34–37. Interface, UX, acessibilidade, desempenho
Visual de grimório da etapa 1. Desktop: etapas à esquerda, configuração ao centro, prévia à direita. Celular: uma
seção, progresso compacto, prévia recolhível, avançar/voltar acessíveis, sem rolagem horizontal. Descrições
claras (ex.: potencial ilimitado, metamorfomagia, história alternativa). Ocultar avançado; iniciante cria rápido.
Teclado, rótulos, foco, mensagens claras, contraste, leitores de tela, teclado virtual; raridade não só por cor;
nada essencial só em hover. Sem 3D/WebGL/IA/LLM local/editores pesados/animações contínuas/vídeo. Offline.
**Modo econômico** disponível com todas as opções de criação.

## 38. Testes obrigatórios
Criação (mínima, completa, brasileiro, sem talentos, talentos raros, ilimitado, adulto, origem desconhecida) ·
Atributos (todos 1, soma 12, negativos, inválidos, distribuição, sem crescimento) · Datas (idade, inválidas,
bissextos, nascimento posterior, contexto escolar) · Talentos (duplicados, incompatíveis, personalizados,
latentes, sem domínio) · Família (IDs únicos, relações válidas, referências, gerada, personalizada) ·
Persistência (rascunho, recarga, descarte, criação, recuperação, separação demo) · Interface (avançar/voltar,
editar, revisar, confirmar, cancelar, celular, teclado, modo econômico) · Aleatório (semente, bloqueios,
regras, sem valores inválidos).

## 39. Cenário de aceitação (só teste, não protagonista)
11 anos, 1991, brasileira, nascida trouxa, família humilde e unida, cabelo longo e negro, olhos vermelhos, pele
pálida, metamorfomagia + legilimência natural, todos os atributos 1 (afinidade mágica 1), potencial ilimitado,
exponencial desativado, sem conhecimento mágico, Chapéu Seletor decide, ambições reveladas na história, sem
varinha, patrono desconhecido, sem animagia, envelhecimento natural, alterações históricas permitidas.
Esperado: total 12; sem especialização, feitiço, casa, varinha, romance, evento obrigatório, maestria ou bônus
exponencial; tudo persistido corretamente.

## 40. Fora do escopo
Fórmulas de progressão, crescimento de atributos, ranks, calendário, treinamento, mestre narrativo, combate, IA,
aulas, seleção narrativa de casas, grimório, economia, empresas, pesquisa, envelhecimento, genealogia avançada,
eventos dinâmicos.

## 41–43. Documentação e entrega
Atualizar CLAUDE.md, PROJECT_STATUS.md, docs/ARCHITECTURE.md, GAME_RULES.md, LORE.md, ROADMAP.md, TESTS.md,
CHANGELOG.md, README.md. Relatório final: funcionalidades, arquivos criados/modificados, decisões, testes,
resultados, tamanho do bundle, impacto de dependências, limitações, como testar, necessidades da etapa 3.
Não avançar para a etapa 3 sem autorização.
