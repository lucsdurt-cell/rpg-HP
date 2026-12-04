/**
 * Famílias dos sete livros (etapa 7C). Os membros são DERIVADOS dos personagens
 * (`social.familyId`) pelo índice da biblioteca; aqui fica só o que é da família.
 */
import { family } from '../build';
import type { FamilyDefinition } from '@/types/lore';

const B = { src: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7'] };
const b = (...n: number[]) => ({ src: n.map((x) => `hp${x}`) });

export const FAMILIES: FamilyDefinition[] = [
  family({ id: 'fam.potter', display: 'Família Potter', lineage: 'Sangue-puro pelo lado paterno; descendem dos Peverell.', residences: ['loc.godrics-hollow'], inheritances: ['Capa da Invisibilidade', 'cofre em Gringotes'], summary: 'Família bruxa antiga; Tiago e Lílian morreram em 1981 e Harry foi o único sobrevivente.', p: B }),
  family({ id: 'fam.evans', display: 'Família Evans', muggle: true, lineage: 'Trouxas; Lílian foi a única bruxa.', summary: 'Família trouxa de Lílian e Petúnia.', p: b(1, 5, 7) }),
  family({ id: 'fam.dursley', display: 'Família Dursley', muggle: true, residences: ['loc.privet-drive'], reputation: 'Obcecados em parecer perfeitamente normais.', summary: 'Tios trouxas de Harry, que o criaram contra a vontade e esconderam dele que era bruxo.', p: B }),
  family({ id: 'fam.weasley', display: 'Família Weasley', lineage: 'Sangue-puro, vista como "traidora do sangue" pelos puristas.', residences: ['loc.the-burrow'], economic: 'Modesta; o pai é funcionário do Ministério.', traditions: ['suéteres de tricô no Natal', 'todos os filhos na Grifinória'], summary: 'Família numerosa, calorosa e barulhenta de sete filhos, que acolhe Harry como filho.', p: B }),
  family({ id: 'fam.granger', display: 'Família Granger', muggle: true, summary: 'Pais trouxas de Hermione, dentistas.', p: b(2, 7) }),
  family({ id: 'fam.malfoy', display: 'Família Malfoy', lineage: 'Sangue-puro antigo e rico.', residences: ['loc.malfoy-manor'], economic: 'Muito rica e influente no Ministério.', reputation: 'Defende a pureza do sangue; serviu Voldemort.', summary: 'Família rica e orgulhosa da Sonserina, ligada aos Comensais da Morte.', p: B }),
  family({ id: 'fam.black', display: 'Família Black', aliases: ['Antiga e Nobre Casa dos Black'], lineage: 'Sangue-puro antigo; renega os parentes que se casam com trouxas.', residences: ['loc.grimmauld-place'], traditions: ['árvore genealógica bordada na tapeçaria', 'cabeças de elfos domésticos na parede'], summary: 'Família obcecada pela pureza do sangue; Sirius foi a exceção e fugiu de casa.', p: b(5, 7) }),
  family({ id: 'fam.longbottom', display: 'Família Longbottom', lineage: 'Sangue-puro.', summary: 'Frank e Alice, aurores, foram torturados até a loucura em 1981; Neville foi criado pela avó.', p: B }),
  family({ id: 'fam.lovegood', display: 'Família Lovegood', residences: ['loc.ottery-st-catchpole'], summary: 'Pai editor d’O Pasquim e filha sonhadora; moram numa casa em forma de torre.', p: b(5, 7) }),
  family({ id: 'fam.dumbledore', display: 'Família Dumbledore', residences: ['loc.godrics-hollow'], conflicts: ['morte de Ariana em 1899 e a briga entre Alvo e Aberforth'], summary: 'Família marcada por uma tragédia antiga e por segredos que Alvo guardou a vida inteira.', p: b(7) }),
  family({ id: 'fam.gaunt', display: 'Família Gaunt', lineage: 'Sangue-puro, últimos descendentes de Salazar Slytherin.', residences: ['loc.little-hangleton'], economic: 'Miséria total.', inheritances: ['anel com a pedra dos Peverell', 'medalhão de Slytherin'], summary: 'Família decadente e violenta; Mérope, mãe de Tom Riddle, era a última.', p: b(6) }),
  family({ id: 'fam.riddle', display: 'Família Riddle', muggle: true, residences: ['loc.riddle-house'], summary: 'Família trouxa rica de Little Hangleton, morta em 1943 pelo neto, Tom Riddle.', p: b(4, 6) }),
  family({ id: 'fam.peverell', display: 'Família Peverell', lineage: 'Três irmãos lendários do século XIII.', summary: 'Família extinta associada às Relíquias da Morte; Potter e Gaunt descendem dela.', p: b(7) }),
  family({ id: 'fam.lestrange', display: 'Família Lestrange', lineage: 'Sangue-puro.', summary: 'Família de Comensais da Morte; Belatriz casou-se com Rodolfo Lestrange.', p: b(4, 5, 7) }),
  family({ id: 'fam.crouch', display: 'Família Crouch', summary: 'Bartô Crouch, rígido funcionário do Ministério, e o filho Comensal da Morte, tirado de Azkaban em segredo.', p: b(4) }),
  family({ id: 'fam.tonks', display: 'Família Tonks', summary: 'Andrômeda (nascida Black), Ted (nascido trouxa) e a filha Ninfadora, auror.', p: b(5, 7) }),
  family({ id: 'fam.prince', display: 'Família Prince', summary: 'Família da mãe de Severo Snape, Eileen Prince — origem do apelido "Príncipe Mestiço".', p: b(6) }),
  family({ id: 'fam.diggory', display: 'Família Diggory', residences: ['loc.ottery-st-catchpole'], summary: 'Amos, funcionário do Ministério, e o filho Cedrico, campeão de Hogwarts no Torneio Tribruxo.', p: b(4) }),
  family({ id: 'fam.creevey', display: 'Família Creevey', summary: 'Irmãos Colin e Dennis, nascidos trouxas, filhos de um leiteiro.', p: b(2, 4) }),
  family({ id: 'fam.bones', display: 'Família Bones', summary: 'Amélia, chefe do Departamento de Execução das Leis da Magia, e a sobrinha Susana.', p: b(1, 5) }),
  family({ id: 'fam.patil', display: 'Família Patil', summary: 'Gêmeas Parvati (Grifinória) e Padma (Corvinal).', p: B }),
  family({ id: 'fam.abbott', display: 'Família Abbott', summary: 'Família de Ana Abbott, aluna da Lufa-Lufa.', p: B }),
  family({ id: 'fam.crabbe', display: 'Família Crabbe', summary: 'Família de Comensais da Morte; Vicente é capanga de Draco.', p: B }),
  family({ id: 'fam.goyle', display: 'Família Goyle', summary: 'Família de Comensais da Morte; Gregório é capanga de Draco.', p: B }),
  family({ id: 'fam.nott', display: 'Família Nott', summary: 'Família de Comensais da Morte; Teodoro estuda no ano de Harry.', p: b(4, 5, 6) }),
  family({ id: 'fam.ollivander', display: 'Família Olivaras', summary: 'Fabricantes de varinhas desde a Antiguidade.', p: b(1) }),
  family({ id: 'fam.scamander', display: 'Família Scamander', summary: 'Família de Newt Scamander, autor de "Animais Fantásticos e Onde Habitam".', p: { src: ['hp1', 'fb-book'] } }),
];
