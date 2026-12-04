/**
 * Grupos sociais canônicos (etapa 9, §70–§78). Só os que existem ANTES de a história começar ou que
 * dependem de estrutura institucional (times, monitores). Grupos novos nascem na campanha
 * (`form-group`) a partir de afinidade, objetivos compartilhados e convivência — nunca por roteiro.
 */
import type { CanonGroupDef } from '@/types/npc';

export const CANON_GROUPS: CanonGroupDef[] = [
  {
    id: 'grp.weasley-family', name: 'Família Weasley', purpose: 'Família numerosa, unida e sem muito dinheiro.', kind: 'family', visibility: 'public',
    members: ['molly', 'arthur', 'bill', 'charlie', 'percy', 'fred', 'george', 'ron', 'ginny'].map((m) => ({ id: `char.${m}-weasley`, role: m === 'molly' || m === 'arthur' ? 'responsável' : 'filho(a)' })),
    conditions: 'Vínculo de família; não depende de convivência.',
  },
  {
    id: 'grp.weasley-twins', name: 'Os gêmeos Weasley', purpose: 'Dupla de inventores e piadistas.', kind: 'project', visibility: 'public', goal: 'goal.joke-products',
    members: [{ id: 'char.fred-weasley', role: 'inventor' }, { id: 'char.george-weasley', role: 'inventor' }],
    conditions: 'Projeto compartilhado; cada um continua sendo uma pessoa distinta.',
  },
  {
    id: 'grp.gryffindor-quidditch', name: 'Time de quadribol da Grifinória', purpose: 'Disputar a Taça de Quadribol.', kind: 'team', visibility: 'public', goal: 'goal.quidditch',
    members: [
      { id: 'char.oliver-wood', role: 'capitão e goleiro', from: { year: 1990, month: 9 }, to: { year: 1994, month: 6 } },
      { id: 'char.fred-weasley', role: 'batedor', from: { year: 1990, month: 9 }, to: { year: 1996, month: 6 } },
      { id: 'char.george-weasley', role: 'batedor', from: { year: 1990, month: 9 }, to: { year: 1996, month: 6 } },
      { id: 'char.angelina-johnson', role: 'artilheira', from: { year: 1990, month: 9 }, to: { year: 1996, month: 6 } },
      { id: 'char.alicia-spinnet', role: 'artilheira', from: { year: 1990, month: 9 }, to: { year: 1996, month: 6 } },
      { id: 'char.katie-bell', role: 'artilheira', from: { year: 1991, month: 9 }, to: { year: 1997, month: 6 } },
    ],
    conditions: 'Vagas abertas dependem de testes (etapa 13). Ninguém entra por roteiro.',
  },
  {
    id: 'grp.slytherin-draco', name: 'Draco e companhia', purpose: 'Grupo de convivência da Sonserina em torno de Draco.', kind: 'friends', visibility: 'public',
    members: [{ id: 'char.draco-malfoy', role: 'líder' }, { id: 'char.vincent-crabbe', role: 'companheiro' }, { id: 'char.gregory-goyle', role: 'companheiro' }],
    conditions: 'Nasce de famílias ligadas; pode se desfazer se a convivência mudar.',
  },
  {
    id: 'grp.hogwarts-staff', name: 'Corpo docente de Hogwarts', purpose: 'Ensinar e proteger os alunos.', kind: 'organization', visibility: 'public', goal: 'goal.protect-school',
    members: ['albus-dumbledore', 'minerva-mcgonagall', 'severus-snape', 'filius-flitwick', 'pomona-sprout', 'rubeus-hagrid'].map((m) => ({ id: `char.${m}`, role: m === 'albus-dumbledore' ? 'diretor' : 'professor(a)' })),
    conditions: 'Cargos pelas datas da biblioteca; mudanças vêm da linha temporal.',
  },
  {
    id: 'grp.order-phoenix', name: 'Ordem da Fênix', purpose: 'Resistência secreta contra Voldemort.', kind: 'organization', visibility: 'secret', revealKey: 'order-of-phoenix',
    members: ['albus-dumbledore', 'minerva-mcgonagall', 'severus-snape', 'rubeus-hagrid', 'arthur-weasley', 'molly-weasley'].map((m) => ({ id: `char.${m}`, role: 'membro', from: { year: 1995, month: 6 } })),
    conditions: 'Reativada quando Voldemort volta (linha temporal). Só aparece para quem souber dela.',
  },
];

export const CANON_GROUP_BY_ID: ReadonlyMap<string, CanonGroupDef> = new Map(CANON_GROUPS.map((g) => [g.id, g]));
