/**
 * ContextBuilder para provedores de IA (etapa 6, §93, §119–§121). Puro.
 *
 * Monta o pacote de um pedido de narração: fatos confirmados pelo motor, cena, presentes,
 * preferências e (opcionalmente) memórias. Textos do jogo vão em `dados_nao_confiaveis`.
 * Nada de chaves, ids internos de armazenamento ou dados de outras campanhas.
 */
import { MASTER_INSTRUCTIONS, MASTER_INSTRUCTIONS_VERSION, NARRATE_TASK } from '@/data/narrative/masterInstructions';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { Interaction } from '@/services/validation/narrativeSchemas';
import { LORE_ENTITIES } from '@/data/lore';
import { epochFor } from '@/engine/lore/canon';
import { historyNarratorContext } from '@/engine/history/narrative';
import { socialNarratorContext } from '@/engine/npc/narrative';
import { continuityFor } from './continuity';
import { narrativeSubject } from './subject';
import { clip } from './text';

export interface NarrationRequest {
  instructionsVersion: string;
  system: string;
  task: string;
  payload: {
    preferencias: { extensao: string; estilo: string; estilo_personalizado: string; perspectiva: string; dialogos: string; humor: string };
    protagonista: { nome: string; idade: number | null };
    cena: { titulo: string; local: string; situacao: string };
    presentes: { id: string; nome: string; papel: string; temperamento: string }[];
    fatos_confirmados: { acao: string; resultado: string; reacoes: { id: string; tipo: string }[]; consequencias: string[] }[];
    falas_do_jogador: string[];
    /** Fatos críticos confirmados (7.2 §22): data, casa, capítulo, marcos, decisão pendente. */
    continuidade?: string[];
    /** Época canônica (etapa 7): quem dirige e ensina em Hogwarts e a história pública anterior à campanha. */
    epoca?: string[];
    dados_nao_confiaveis: {
      texto_do_jogador: string;
      memorias: string[];
      resumo_recente: string[];
      /** Resumo hierárquico (capítulos anteriores → cenas do capítulo). */
      resumo_hierarquico?: string[];
      /** Começos de narrações recentes que não devem ser repetidos. */
      nao_repetir?: string[];
      /** Linha temporal DA CAMPANHA que o protagonista conhece (etapa 8): vale mais que a época canônica. */
      historia_da_campanha?: string[];
      /** Trechos dos livros importados pelo jogador (só no navegador dele; só livros já "alcançados" pela data). */
      trechos_de_referencia?: string[];
    };
  };
}

export function buildNarrationRequest(c: CampaignRecord, it: Interaction, memories: string[] = [], excerpts: string[] = []): NarrationRequest | null {
  const st = c.state.narrative;
  const sc = st?.scene;
  if (!st || !sc) return null;
  const s = narrativeSubject(c);
  const cont = continuityFor(c);
  const history = historyNarratorContext(c).map((x) => clip(x, 300));
  const social = socialNarratorContext(c, sc.present.map((p) => p.id)).map((x) => clip(x, 240));
  return {
    instructionsVersion: MASTER_INSTRUCTIONS_VERSION,
    system: MASTER_INSTRUCTIONS,
    task: NARRATE_TASK,
    payload: {
      preferencias: { extensao: st.prefs.length, estilo: st.prefs.style, estilo_personalizado: clip(st.prefs.customStyle, 120), perspectiva: st.prefs.perspective, dialogos: st.prefs.dialogues, humor: st.prefs.humor },
      protagonista: { nome: s.name, idade: s.age },
      cena: { titulo: sc.title, local: sc.location, situacao: clip(sc.situation, 600) },
      presentes: sc.present.map((p) => ({ id: p.id, nome: p.name, papel: p.role, temperamento: p.temperament })),
      fatos_confirmados: it.outcomes
        .filter((o) => !o.skipped)
        .map((o) => ({ acao: o.actionId, resultado: o.summary, reacoes: o.reactions.map((r) => ({ id: r.personId, tipo: r.reaction })), consequencias: o.consequences.map((x) => x.text) })),
      falas_do_jogador: it.intent.steps.map((x) => x.quote).filter(Boolean),
      continuidade: cont.fatos,
      epoca: epochFor(LORE_ENTITIES, c, 8),
      dados_nao_confiaveis: {
        texto_do_jogador: clip(it.originalText || it.choiceText, 1000),
        memorias: memories.slice(0, 12).map((m) => clip(m, 400)),
        resumo_recente: sc.interactions.slice(-4, -1).flatMap((x) => x.outcomes.map((o) => clip(o.summary, 200))),
        resumo_hierarquico: cont.resumo,
        nao_repetir: cont.naoRepetir,
        ...(history.length ? { historia_da_campanha: history } : {}),
        ...(social.length ? { relacoes_percebidas: social } : {}),
        ...(excerpts.length ? { trechos_de_referencia: excerpts.slice(0, 3).map((x) => clip(x, 800)) } : {}),
      },
    },
  };
}

/** Estimativa grosseira de tokens (4 caracteres/token), sempre rotulada como estimativa (§112). */
export function estimateTokens(req: NarrationRequest): number {
  return Math.ceil((req.system.length + req.task.length + JSON.stringify(req.payload).length) / 4);
}
