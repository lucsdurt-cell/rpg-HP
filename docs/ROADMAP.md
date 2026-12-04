# Roadmap permanente

Fonte de dados equivalente no código: `src/data/roadmap.ts`.

| Etapa | Título | Estado |
|------:|--------|--------|
| 01 | Arquitetura, interface e identidade visual | ✅ Concluída (v0.1.0) |
| 02 | Criação de personagem e personalização da campanha | ✅ Concluída (v0.2.0) |
| 03 | Atributos, ranks e progressão gradual | ✅ Concluída (v0.3.0) |
| 04 | Calendário, passagem do tempo e rotinas permanentes | ✅ Concluída (v0.4.0) |
| 05 | Salvamento, memória persistente e histórico | ✅ Concluída (v0.5.0) |
| 06 | Mestre de RPG, capítulos e escolhas personalizadas | ✅ Concluída (v0.6.0) |
| 07 | Lore, personagens canônicos e personalidades | 🔶 Biblioteca dos sete livros (v0.7.3-alpha.1): 414 verbetes, narrador por época, Enciclopédia, livros importados localmente; personalidades detalhadas pendentes |
| 07.1 | WebLLM como motor principal do mestre narrativo | 🔶 Parte 1 (v0.7.1-alpha.1): protótipo, gerenciador e adaptador; medições reais pendentes |
| 07.2 | Reformulação do mestre narrativo (capítulos, decisões, tempo transparente) | 🔶 Implementada (v0.7.2-alpha.1), aguardando revisão |
| 08 | Linha do tempo, efeito borboleta e consequências | 🔶 Implementada (v0.8.0), aguardando revisão: 72 acontecimentos, motor causal, notícias, oportunidades históricas, página Linha do tempo |
| 09 | Autonomia dos NPCs, amizades e relacionamentos | 🔶 Implementada (v0.9.0), aguardando revisão: NPCs com rotina, objetivos, emoções, memória e progressão próprios; relações direcionais; romance com bloqueios etários; rumores; ações históricas autônomas; página Relacionamentos |
| 10 | Hogwarts, disciplinas, professores e vida escolar | 🔶 Implementada (v0.10.0), aguardando revisão: currículo com 222 unidades, grade real como rotinas, professores pela linha temporal, aprendizado por unidade, provas, N.O.M./N.I.E.M., pontos e Taça, disciplina, biblioteca, clubes, página Hogwarts |
| 11 | Especializações, treinamento e grimório | Planejada |
| 12 | Combate, duelos, equipamentos e varinhas | Planejada |
| 13 | Patrono, animagia, metamorfomagia e magia mental | Planejada |
| 14 | Quadribol, vassouras e competições | Planejada |
| 15 | Criação de feitiços, pesquisas, alquimia e invenções | Planejada |
| 16 | Economia, Gringotes, comércio e empresas | Planejada |
| 17 | Exploração, profissões, instituições e reputação | Planejada |
| 18 | Casamento, filhos, genealogia e heranças | Planejada |
| 19 | Envelhecimento, longevidade, morte e saltos temporais | Planejada |
| 20 | Integração completa, inteligência artificial, balanceamento e testes | Planejada |

## Mapa módulo → etapa (navegação lateral)

| Módulo | Etapa | | Módulo | Etapa |
|---|---|---|---|---|
| Ficha de personagem | 2 ✅ | | Relacionamentos | 9 ✅ |
| Tempo, Calendário e agenda, Rotinas, Projetos | 4 ✅ | | | |
| Atributos | 3 ✅ | | Família | 18 |
| Especializações, Talentos, Grimório, Treinamento | 11 | | Reputação, Profissões, Instituições, Mapa | 17 |
| Equipamentos, Inventário | 12 | | Pesquisas, Alquimia, Invenções | 15 |
| História (narrativa completa) | 6 ✅ · 7.2 por capítulos | | Empresas, Finanças | 16 |
| Hogwarts | 10 ✅ | | Diário, Memórias | 5 ✅ |
| Quadribol | 14 | | Conquistas | 6 |
| Criaturas, Enciclopédia (verbetes) | 7 | | Legado | 19 |
| Linha do tempo 8 ✅, Estatísticas históricas | 8 | | Salvamentos (completo) | 5 ✅ |

## Autonomia dos NPCs e vida social (etapa 9)

- Implementada na v0.9.0 (blocos 9A–9O, ver `docs/ETAPA_09.md`). Página **Vida social →
  Relacionamentos** com abas Pessoas, Grupos, Promessas, Diário social e Configuração (`?aba=`).
- Fica para depois: escola completa (10), combate (12), quadribol completo (14), invenções (15),
  economia (16), casamento, filhos e genealogia (18), envelhecimento e morte natural (19).

## Hogwarts como instituição viva (etapa 10)

- Implementada na v0.10.0 (blocos 10A–10Q, ver `docs/ETAPA_10.md`). Página **Hogwarts** com 12 abas
  (`?aba=`).
- Fica para depois: especializações e grimório (11), combate e duelos (12), quadribol completo (14),
  alquimia e invenções (15), economia (16), carreiras completas (17).
