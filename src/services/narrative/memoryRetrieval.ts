/**
 * Memórias para a narração por IA local (etapa 7.1). Usa a recuperação seletiva da etapa 5
 * (`buildNarrativeContext`: índices por presentes e assunto, pendências obrigatórias, visibilidade
 * do jogador, sem segredos) e devolve só linhas de texto que entram em `dados_nao_confiaveis`:
 * são DADOS, nunca instruções. Qualquer falha devolve lista vazia (a narração segue sem memórias).
 */
import { playerViewer, spoilerModeFrom } from '@/engine/memory/visibility';
import { buildNarrativeContext } from '@/services/persistence/memoryDb';
import type { IndexedDbRepository } from '@/services/persistence/idbRepository';
import { getCampaignRepository } from '@/services/storage/campaignRepository';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { Interaction } from '@/services/validation/narrativeSchemas';

export async function retrieveNarrationMemories(c: CampaignRecord, it: Interaction, limit: number): Promise<string[]> {
  if (limit <= 0) return [];
  const sc = c.state.narrative?.scene;
  if (!sc) return [];
  const repo = getCampaignRepository() as Partial<IndexedDbRepository>;
  if (repo.kind !== 'indexeddb' || typeof repo.database !== 'function') return [];
  try {
    const db = await repo.database();
    const bundle = await buildNarrativeContext(db, {
      campaignId: c.id,
      viewer: playerViewer(c.protagonistId, spoilerModeFrom(c.settings.rules.spoilers)),
      situation: sc.present.length > 0 ? 'conversation' : 'general',
      at: c.state.time.clock.now,
      location: sc.location,
      present: sc.present.map((p) => p.id),
      subject: `${it.originalText || it.choiceText} ${sc.title}`.slice(0, 300),
      objective: '',
      limit,
    });
    return [...bundle.memories, ...bundle.recent]
      .slice(0, limit)
      .map((m) => (m.text ? `${m.title}: ${m.text}` : m.title))
      .filter(Boolean);
  } catch {
    return [];
  }
}
