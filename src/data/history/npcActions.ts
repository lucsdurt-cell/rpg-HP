/**
 * Ações históricas AUTÔNOMAS de NPCs (etapa 9, §109–§111). Diferente das intervenções do
 * protagonista (etapa 8), quem age aqui é o NPC, por conta própria, quando:
 *  1. realmente SABE de algo (conhecimento individual da linha temporal, nunca onisciência);
 *  2. a personalidade e os valores pesam a favor (motivo mínimo);
 *  3. está no lugar e na época certos;
 *  4. e passa num teste com os PRÓPRIOS atributos estimados (nada garantido).
 *
 * No cânone ninguém sabe dessas coisas nessas datas: campanhas sem intervenção mantêm zero
 * divergências. Textos são resumos originais.
 */
import type { NpcHistoryActionDef } from '@/types/npc';

export const NPC_HISTORY_ACTIONS: NpcHistoryActionDef[] = [
  {
    id: 'npcact.hermione-reports-scabbers', actor: 'char.hermione-granger', label: 'Hermione leva a suspeita sobre o rato a uma professora',
    knows: { key: 'pettigrew-is-scabbers', min: 'suspicion' }, alive: ['char.peter-pettigrew', 'char.minerva-mcgonagall'],
    window: { from: [1991, 9, 1], to: [1994, 6, 1] }, atSchool: true,
    motive: { traits: { honesty: 1, courage: 0.6, discipline: 0.4 }, values: { justice: 1, responsibility: 0.6 }, min: 62 },
    check: { profile: 'social', difficulty: 3 },
    success: { effects: [{ e: 'knowledge', holders: ['char.minerva-mcgonagall', 'char.albus-dumbledore'], key: 'pettigrew-is-scabbers', belief: 'suspicion' }], text: 'Hermione não consegue guardar a suspeita e, com uma lista de argumentos escrita à mão, procura a professora McGonagall. A professora a escuta até o fim e diz que levará o assunto ao diretor.' },
    failure: { effects: [{ e: 'knowledge', holders: ['char.minerva-mcgonagall'], key: 'pettigrew-is-scabbers', belief: 'rumor' }], text: 'Hermione tenta explicar a suspeita a uma professora, mas os argumentos saem atropelados e soam como fantasia de primeiranista.' },
  },
  {
    id: 'npcact.ron-confronts-scabbers', actor: 'char.ron-weasley', label: 'Rony leva o próprio rato para um adulto examinar',
    knows: { key: 'pettigrew-is-scabbers', min: 'testimony' }, alive: ['char.peter-pettigrew', 'char.rubeus-hagrid'],
    window: { from: [1991, 9, 1], to: [1994, 6, 1] }, atSchool: true,
    motive: { traits: { courage: 1, loyalty: 0.5 }, values: { family: 0.8, justice: 0.6 }, min: 60 },
    check: { profile: 'social', difficulty: 4 },
    success: { effects: [{ e: 'knowledge', holders: ['char.rubeus-hagrid', 'char.albus-dumbledore'], key: 'pettigrew-is-scabbers', belief: 'suspicion' }, { e: 'fact', key: 'pettigrew.alarmed', value: true }], text: 'Rony, pálido, leva o rato até a cabana de Hagrid. O bicho tenta fugir pelo caminho; Hagrid promete falar com Dumbledore.' },
    failure: { effects: [{ e: 'fact', key: 'pettigrew.alarmed', value: true }], text: 'Rony tenta levar o rato a um adulto, mas o bicho escapa e some por alguns dias.' },
  },
];

export const NPC_HISTORY_ACTION_BY_ID: ReadonlyMap<string, NpcHistoryActionDef> = new Map(NPC_HISTORY_ACTIONS.map((a) => [a.id, a]));
