/**
 * Segredos pessoais (etapa 9, §84–§85). Textos ORIGINAIS e resumidos. Um segredo só é contado a
 * quem o dono confia o bastante (`revealTrust`), nunca por pressão do mestre, e nunca aparece na
 * interface para quem não o conhece.
 */
import type { SocialSecretDef } from '@/types/npc';

export const SOCIAL_SECRETS: SocialSecretDef[] = [
  { id: 'secret.snape-loyalty', owner: 'char.severus-snape', title: 'A lealdade verdadeira de Snape', text: 'Por trás da frieza, Snape protege um aluno em memória de alguém que amou.', sensitivity: 3, knownBy: ['char.albus-dumbledore'], revealTrust: 101 },
  { id: 'secret.hagrid-expulsion', owner: 'char.rubeus-hagrid', title: 'Por que Hagrid foi expulso', text: 'Hagrid foi expulso ainda aluno, acusado de algo que não fez; a varinha partida ficou guardada num guarda-chuva cor-de-rosa.', sensitivity: 2, knownBy: ['char.albus-dumbledore', 'char.minerva-mcgonagall'], revealTrust: 85 },
  { id: 'secret.neville-parents', owner: 'char.neville-longbottom', title: 'O que aconteceu com os pais de Neville', text: 'Os pais de Neville vivem internados no St. Mungus depois de uma tortura; ele quase nunca fala disso.', sensitivity: 3, knownBy: ['char.augusta-longbottom', 'char.albus-dumbledore'], revealTrust: 90 },
  { id: 'secret.ron-fear-spiders', owner: 'char.ron-weasley', title: 'O medo de aranhas de Rony', text: 'Um trote antigo dos irmãos deixou Rony com pavor de aranhas.', sensitivity: 1, knownBy: ['char.fred-weasley', 'char.george-weasley', 'char.ginny-weasley'], revealTrust: 45 },
  { id: 'secret.hermione-insecure', owner: 'char.hermione-granger', title: 'A insegurança de Hermione', text: 'Hermione teme não ter amigos de verdade e estuda tanto, em parte, para ter onde se apoiar.', sensitivity: 2, knownBy: [], revealTrust: 70 },
  { id: 'secret.luna-mother', owner: 'char.luna-lovegood', title: 'A mãe de Luna', text: 'Luna viu a mãe morrer num experimento que deu errado, quando tinha nove anos; fala disso com uma calma que desconcerta.', sensitivity: 1, knownBy: ['char.xenophilius-lovegood'], revealTrust: 40 },
];

export const SECRET_BY_ID: ReadonlyMap<string, SocialSecretDef> = new Map(SOCIAL_SECRETS.map((s) => [s.id, s]));
