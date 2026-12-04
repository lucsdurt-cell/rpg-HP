import { create } from 'zustand';
import { getCampaignRepository, type CampaignRepository, type SaveHint } from '@/services/storage/campaignRepository';
import type { SocialCommandResult } from '@/engine/npc/commands';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { InputMode } from '@/services/validation/narrativeSchemas';
import type { WebLlmEngineClient } from '@/services/webllm/engineClient';
import { readyEngineClient } from '@/services/webllm/engineRegistry';
import { WEBLLM_BUDGET } from '@/data/rules/webllmRules';
// Esquemas temporais já fazem parte do pacote inicial (o esquema da campanha inclui o estado temporal).
import { advanceRequestSchema, type TimeAdvanceRequest } from '@/services/validation/timeSchemas';
import type { SchoolCommandResult } from '@/engine/school/commands';
import { AutoCheckpointRules } from '@/data/rules/memoryRules';
import { useSessionStore } from './sessionStore';
import type { CommandResult, CommandSource } from '@/engine/mechanics/commands';
import type { TimeCommandResult, TimeCommandSource } from '@/engine/time/commands';
import type { HistoryCommandResult } from '@/engine/history/commands';
import { campaignContext, engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { dateOf as dateOfMinute } from '@/engine/time/calendar';
import type { SaveIndicatorState } from '@/types/view';

/** Estado do avanço em execução (somente interface; o estado real fica na campanha). */
export interface AdvanceUiState {
  running: boolean;
  progress: number;
  via: 'worker' | 'main-thread' | null;
  cancelRequested: boolean;
  message: string;
}

export type AdvanceInput = Omit<TimeAdvanceRequest, 'operationId'> & { operationId?: string };

/** Operações da narrativa (etapa 6). Todas passam pelo motor narrativo puro e gravam numa transação. */
export type NarrativeOp =
  | { kind: 'start' }
  | { kind: 'turn'; input: { id: string; mode: InputMode; text: string; choiceId: string | null; proposedIntent?: unknown; stateRevision?: number } }
  | { kind: 'next-scene' }
  /** Continua a história até o próximo ponto relevante ("Próximo", 7.2 §37). */
  | { kind: 'continue'; id: string }
  | { kind: 'finish-chapter' }
  | { kind: 'regenerate'; interactionId: string }
  | { kind: 'other-options' }
  | { kind: 'set-prefs'; patch: Record<string, unknown> };

export interface NarrativeOutcome {
  ok: boolean;
  message: string;
  code?: string;
}

export interface AdvanceOutcome {
  ok: boolean;
  message: string;
}

/** Resultado da abertura (avisos honestos: operações interrompidas, soma divergente). */
export interface OpenNotice {
  interrupted: number;
  checksumOk: boolean;
}

/**
 * Campanha real carregada. Fonte de verdade persistente: o repositório (IndexedDB na etapa 5).
 * O modo demonstração nunca lê nem escreve aqui.
 */
interface CampaignState {
  campaign: CampaignRecord | null;
  status: 'idle' | 'loading' | 'ready' | 'missing' | 'damaged';
  /** Estado real de salvamento (indicador da barra superior). */
  saveStatus: SaveIndicatorState;
  saveMessage: string | null;
  /** Motivo de somente leitura (outra aba, arquivada, conflito). `null` = pode gravar. */
  readOnlyReason: string | null;
  /** Mensagem do último erro de abertura (campanha danificada → modo de recuperação). */
  loadError: string | null;
  openNotice: OpenNotice | null;
  advanceUi: AdvanceUiState | null;
  /** Texto de uma passagem sendo escrito pela IA (streaming, 7.2 §38). Nunca gravado até validar. */
  storyStream: { sceneId: string; title: string; text: string; index: number; total: number } | null;
  /** Interrompe a escrita da passagem pela IA (o texto local continua). */
  cancelStoryText: () => void;
  /** Restaura a última campanha aberta (habilita "Continuar campanha" após recarregar). */
  hydrateLast: () => Promise<void>;
  load: (id: string) => Promise<boolean>;
  /** Relê a campanha aberta do armazenamento (após restaurar, importar, conflito…). */
  reloadFromStorage: () => Promise<boolean>;
  /** Persiste a campanha recém-criada e a torna ativa. Lança erro se não puder salvar. */
  start: (campaign: CampaignRecord) => Promise<void>;
  /** Fecha a campanha (espera gravações pendentes e libera o bloqueio da aba). */
  close: () => Promise<void>;
  /** Espera todas as gravações pendentes terminarem. */
  flush: () => Promise<void>;
  /**
   * Executa um comando validado do motor sobre o protagonista e persiste o resultado.
   * Transacional: só grava se o motor aceitar; em erro, nada muda.
   */
  dispatch: (command: unknown, source?: CommandSource) => Promise<CommandResult>;
  /** Comandos temporais (agenda, rotinas, projetos, acontecimentos, automação). */
  dispatchTime: (command: unknown, source?: TimeCommandSource) => Promise<TimeCommandResult>;
  /** Inicia um avanço do tempo e o executa até o destino, uma interrupção ou o cancelamento. */
  advanceTime: (request: AdvanceInput) => Promise<AdvanceOutcome>;
  /** Continua um avanço interrompido (quando permitido). */
  continueAdvance: () => Promise<AdvanceOutcome>;
  /** Pede o cancelamento no próximo ponto seguro (o tempo já processado é preservado). */
  cancelAdvance: () => Promise<void>;
  /** Narrativa: começar, agir (escolha/texto), próxima cena, concluir capítulo, regenerar texto. */
  narrate: (op: NarrativeOp) => Promise<NarrativeOutcome>;
  /**
   * Linha temporal (etapa 8): configuração e alterações iniciais pelo jogador. Mudanças do mundo vêm
   * só da sincronização com o relógio e de intervenções resolvidas na narrativa.
   */
  dispatchHistory: (command: unknown) => Promise<HistoryCommandResult>;
  /**
   * Vida social (etapa 9): ações do jogador com NPCs (conversar, ajudar, prometer, contar algo…) e
   * configuração. Reações e relações vêm do motor social, nunca de texto gerado.
   */
  dispatchSocial: (command: unknown) => Promise<SocialCommandResult>;
  /**
   * Vida escolar (etapa 10): matrícula, métodos, planos de estudo, biblioteca, clubes, transgressões
   * declaradas… Notas, pontos e aprendizado vêm do motor escolar, nunca de texto.
   */
  dispatchSchool: (command: unknown) => Promise<SchoolCommandResult>;
}

/**
 * Sincroniza a linha temporal e depois a vida social (etapa 9) com o relógio antes de gravar
 * (motores carregados sob demanda). Ações autônomas de NPCs podem mudar a história: a sincronização
 * social já reaplica a da história quando isso acontece.
 */
async function withHistory(c: CampaignRecord): Promise<CampaignRecord> {
  let out = c;
  try {
    const { syncCampaignHistory } = await import('@/engine/history/narrative');
    out = syncCampaignHistory(out).campaign;
  } catch {
    // Falha da história nunca impede salvar o resto: a sincronização é refeita depois (determinística).
    return c;
  }
  try {
    const { syncCampaignSocial } = await import('@/engine/npc/context');
    out = syncCampaignSocial(out).campaign;
  } catch {
    // Idem para a vida social: o estado anterior é preservado e a simulação é refeita depois.
  }
  try {
    // Vida escolar (etapa 10): depois da história e da vida social (professores e colegas dependem delas).
    const { syncCampaignSchool } = await import('@/engine/school/context');
    out = syncCampaignSchool(out).campaign;
  } catch {
    // Idem: a escola é determinística e é sincronizada de novo na próxima gravação.
  }
  return out;
}

let activeRun: { cancel: () => void } | null = null;
/** Trechos restantes de um avanço dividido nos marcos do ano letivo (etapa 10). */
let pendingLegs: { campaignId: string; target: number; request: TimeAdvanceRequest } | null = null;
let opCounter = 0;
let aiCallsThisSession = 0;
let storyAbort: AbortController | null = null;
const AUTOSAVE_MS = 1_000;

/* ---------------- Sessão aberta: bloqueio, sincronização e tempo de jogo ---------------- */

let session: { id: string; release: () => void; unsubscribe: () => void } | null = null;
let saveChain: Promise<unknown> = Promise.resolve();

/** Tempo real de jogo: conta só enquanto a aba está visível. */
const playClock = { since: null as number | null, acc: 0, installed: false };
const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
function takePlayTime(): number {
  const now = performance.now();
  const total = playClock.acc + (playClock.since !== null ? now - playClock.since : 0);
  playClock.acc = 0;
  playClock.since = visible() ? now : null;
  return total;
}
function installPlayClock() {
  if (playClock.installed || typeof document === 'undefined') return;
  playClock.installed = true;
  document.addEventListener('visibilitychange', () => {
    const now = performance.now();
    if (document.visibilityState === 'hidden') {
      if (playClock.since !== null) playClock.acc += now - playClock.since;
      playClock.since = null;
      const id = session?.id;
      const ms = takePlayTime();
      if (id) void getCampaignRepository().addPlayTime?.(id, ms);
    } else if (playClock.since === null) playClock.since = now;
  });
}
function resetPlayClock() {
  playClock.acc = 0;
  playClock.since = visible() ? performance.now() : null;
}

const codeOf = (e: unknown): string | undefined => (e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : undefined);
const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Falha ao salvar. Estado anterior preservado.');

export const useCampaignStore = create<CampaignState>((set, get) => {
  /**
   * Grava o estado (em fila: nunca duas gravações simultâneas). Retorna `null` em sucesso ou a
   * mensagem de erro; nesse caso o estado anterior confirmado continua no armazenamento.
   */
  function persist(next: CampaignRecord, hint: SaveHint = {}): Promise<string | null> {
    const repo = getCampaignRepository();
    if (repo.kind === 'unavailable') {
      set({ saveStatus: 'unavailable', saveMessage: null });
      return Promise.resolve('Armazenamento local indisponível neste navegador: a campanha não pôde ser salva.');
    }
    set({ saveStatus: 'saving', saveMessage: null });
    const run = saveChain.then(async () => {
      try {
        await repo.saveCampaign(next, hint);
        const ms = takePlayTime();
        if (ms > 0) void repo.addPlayTime?.(next.id, ms);
        if (get().campaign?.id === next.id || !get().campaign) set({ saveStatus: 'saved', saveMessage: null });
        return null;
      } catch (e) {
        const code = codeOf(e);
        const message = messageOf(e);
        if (code === 'conflict') set({ saveStatus: 'conflict', saveMessage: message, readOnlyReason: message });
        else if (code === 'unavailable') set({ saveStatus: 'unavailable', saveMessage: message });
        else set({ saveStatus: 'error', saveMessage: message });
        return message;
      }
    });
    saveChain = run;
    return run;
  }

  /** Pede ao provedor externo (se configurado) uma descrição melhor; falhas mantêm o texto local. */
  async function enhanceWithAi(interactionId: string): Promise<string | null> {
    const [{ loadProviderConfig }, { requestNarration }, { buildNarrationRequest, estimateTokens }, eng] = await Promise.all([
      import('@/services/narrative/providerConfig'),
      import('@/services/narrative/proxyProvider'),
      import('@/engine/narrative/aiContext'),
      import('@/engine/narrative/turn'),
    ]);
    const cfg = loadProviderConfig();
    if (cfg.kind === 'local') return null;
    // WebLLM (etapa 7.1): só usa um modelo que o usuário já carregou nesta aba. Nunca baixa,
    // nunca carrega sozinho e nunca recorre a um provedor pago.
    let webllm: { client: WebLlmEngineClient } | null = null;
    if (cfg.kind === 'webllm') {
      const client = readyEngineClient();
      if (!client) return null;
      webllm = { client };
    }
    if (aiCallsThisSession >= cfg.maxCallsPerSession) return 'Limite de chamadas à IA nesta sessão atingido: narração local mantida.';
    const before = get().campaign;
    const it = before?.state.narrative?.scene?.interactions.find((i) => i.id === interactionId);
    if (!before || !it) return null;
    // Memórias só para o modelo local (nada sai do navegador) e só se o jogador mantiver a opção.
    const memories =
      webllm && cfg.webllm.useMemory
        ? await (await import('@/services/narrative/memoryRetrieval')).retrieveNarrationMemories(before, it, WEBLLM_BUDGET[cfg.webllm.consumption].maxMemories)
        : [];
    // Livros importados pelo jogador (etapa 7G): só para o modelo local; nada sai do navegador.
    const sc = before.state.narrative?.scene;
    const excerpts =
      webllm && sc
        ? await (await import('@/services/reference/actions')).excerptsForScene(before, { names: sc.present.map((p) => p.name), place: sc.location, text: it.originalText || it.choiceText })
        : [];
    const req = buildNarrationRequest(before, it, memories, excerpts);
    if (!req) return null;
    aiCallsThisSession += 1;
    const res = webllm
      ? await (await import('@/services/narrative/webllmProvider')).requestNarrationWebLlm(cfg.webllm, req, webllm.client)
      : await requestNarration(cfg, req);
    const now = get().campaign;
    if (!now || now.id !== before.id) return null;
    const applied = eng.applyAiNarration(now, interactionId, res, estimateTokens(req));
    const err = await persist(applied.campaign, { type: 'narrative:ai-text', periodic: false });
    if (err) return null;
    set({ campaign: applied.campaign });
    return applied.accepted ? null : `A IA não pôde ser usada (${applied.issues[0] ?? 'falha'}); narração local mantida.`;
  }

  /**
   * Reescreve, em segundo plano, o texto das cenas novas de uma passagem pelo WebLLM (7.2 §38).
   * Só com um modelo já carregado; uma cena por vez; streaming visível; cancelável. Nada mecânico
   * muda: só a leitura da cena, depois de `checkPassageText`. Qualquer falha mantém o texto local.
   */
  async function narratePassageWithAi(sceneIds: string[]): Promise<void> {
    if (sceneIds.length === 0) return;
    const { loadProviderConfig } = await import('@/services/narrative/providerConfig');
    const cfg = loadProviderConfig();
    if (cfg.kind !== 'webllm') return;
    const client = readyEngineClient();
    if (!client) return;
    const [pt, { narratePassageWebLlm }, { excerptsForScene }] = await Promise.all([import('@/engine/narrative/passageText'), import('@/services/narrative/webllmPassage'), import('@/services/reference/actions')]);
    storyAbort?.abort();
    const abort = new AbortController();
    storyAbort = abort;
    const words = Math.round(WEBLLM_BUDGET[cfg.webllm.consumption].outputTokens / 1.6);
    try {
      for (let i = 0; i < sceneIds.length; i++) {
        if (abort.signal.aborted) break;
        if (aiCallsThisSession >= cfg.maxCallsPerSession) break;
        const sceneId = sceneIds[i] as string;
        const c = get().campaign;
        const scene = c?.state.narrative?.scene?.id === sceneId ? c.state.narrative.scene : null;
        const excerpts = c && scene ? await excerptsForScene(c, { names: scene.present.map((p) => p.name), place: scene.location, text: scene.title }, 1) : [];
        const prompt = c ? pt.buildPassagePrompt(c, sceneId, sceneIds.length, words, excerpts) : null;
        if (!c || !prompt) continue;
        const title = c.state.narrative?.reading.find((b) => b.sceneId === sceneId && b.kind === 'heading')?.text ?? '';
        const streaming = c.state.narrative?.prefs.streaming !== false;
        set({ storyStream: { sceneId, title, text: '', index: i + 1, total: sceneIds.length } });
        aiCallsThisSession += 1;
        const r = await narratePassageWebLlm(client, prompt, {
          signal: abort.signal,
          onText: streaming ? (text) => set((s) => (s.storyStream?.sceneId === sceneId ? { storyStream: { ...s.storyStream, text } } : {})) : undefined,
        });
        const now = get().campaign;
        const st = now?.state.narrative;
        if (!now || now.id !== c.id || !st) break;
        const check = r.ok ? pt.checkPassageText(r.text, now, prompt.targetWords) : null;
        const nextSt = r.ok && check?.ok ? pt.applyPassageText(st, sceneId, r.text, r.usage) : r.ok || r.kind === 'failed' ? pt.countPassageFailure(st) : null;
        if (!nextSt) break; // cancelado ou recusado: nada a gravar
        const next = { ...now, state: { ...now.state, narrative: nextSt } };
        if (await persist(next, { type: 'narrative:ai-text', periodic: false })) break;
        set({ campaign: next });
        if (!r.ok && r.kind === 'failed') break; // falha do modelo (ex.: perda da GPU): não insiste
      }
    } finally {
      if (storyAbort === abort) storyAbort = null;
      set({ storyStream: null });
    }
  }

  /** Cenas abertas por uma passagem (títulos novos no texto corrido), em ordem. */
  function newSceneIds(before: CampaignRecord, after: CampaignRecord): string[] {
    const had = new Set((before.state.narrative?.reading ?? []).filter((b) => b.kind === 'heading').map((b) => b.sceneId));
    return (after.state.narrative?.reading ?? []).filter((b) => b.kind === 'heading' && !had.has(b.sceneId)).map((b) => b.sceneId);
  }

  function guard(): string | null {
    const s = get();
    if (!s.campaign) return 'Nenhuma campanha ativa.';
    if (s.readOnlyReason) return s.readOnlyReason;
    return null;
  }

  async function endSession() {
    await saveChain.catch(() => undefined);
    if (!session) return;
    const ms = takePlayTime();
    if (ms > 0) await getCampaignRepository().addPlayTime?.(session.id, ms);
    session.release();
    session.unsubscribe();
    session = null;
  }

  async function beginSession(repo: CampaignRepository, id: string): Promise<string | null> {
    installPlayClock();
    resetPlayClock();
    const lock = repo.acquireLock ? await repo.acquireLock(id) : { mode: 'unsupported' as const, release: () => {} };
    const unsubscribe = repo.onExternalChange
      ? await repo.onExternalChange((msg) => {
          if (msg.campaignId !== get().campaign?.id) return;
          if (msg.type === 'deleted') {
            set({ readOnlyReason: 'Esta campanha foi excluída em outra aba.', saveStatus: 'conflict', saveMessage: 'Campanha excluída em outra aba.' });
            return;
          }
          // Somente leitura: acompanha o estado gravado pela aba que tem a escrita.
          if (get().saveStatus === 'readonly') void get().reloadFromStorage();
          else set({ saveStatus: 'conflict', saveMessage: 'Outra aba gravou esta campanha.', readOnlyReason: 'Esta campanha foi alterada em outra aba. Recarregue para continuar com o estado mais recente (nada foi sobrescrito).' });
        })
      : () => {};
    session = { id, release: lock.release, unsubscribe };
    return lock.mode === 'reader' ? 'Esta campanha está aberta em outra aba ou janela. Aqui ela fica em modo somente leitura até a outra aba fechá-la.' : null;
  }

  /** Executa os passos do avanço já iniciado em `campaign`, salvando pontos de controle. */
  async function runStarted(campaign: CampaignRecord, longRun: boolean, journalId: string, longAdvance: boolean): Promise<AdvanceOutcome> {
    const repo = getCampaignRepository();
    const [{ simFromCampaign, applySim }, { runAdvanceInBackground }] = await Promise.all([import('@/engine/time/campaignTime'), import('@/services/time/advanceRunner')]);
    const saveErr = await persist(campaign, { type: 'advance-start', periodic: false });
    if (saveErr) return { ok: false, message: saveErr };
    await repo.beginOperation?.(campaign.id, { id: journalId, type: 'time-advance', worldMinute: campaign.state.time.clock.now, result: 'Avanço em processamento.' }).catch(() => undefined);
    set({ campaign, advanceUi: { running: true, progress: 0, via: null, cancelRequested: false, message: '' } });
    let lastSave = performance.now();
    let current = campaign;
    let pendingSave: Promise<string | null> = Promise.resolve(null);
    let via: () => 'worker' | 'main-thread' = () => 'main-thread';
    const handle = runAdvanceInBackground(
      simFromCampaign(campaign),
      (cp) => {
        current = applySim(current, cp.time, cp.mechanics);
        if (get().campaign?.id !== current.id) return;
        set((s) => ({ campaign: current, advanceUi: s.advanceUi ? { ...s.advanceUi, progress: cp.progress, via: via() } : null }));
        if (cp.done || performance.now() - lastSave > AUTOSAVE_MS) {
          lastSave = performance.now();
          const snapshot = current;
          pendingSave = pendingSave.then((prev) => prev ?? persist(snapshot, { type: 'advance-progress', periodic: false }));
        }
      },
      longRun,
    );
    via = handle.via;
    set((s) => ({ advanceUi: s.advanceUi ? { ...s.advanceUi, via: handle.via() } : null }));
    activeRun = handle;
    const res = await handle.finished;
    activeRun = null;
    const saveError = await pendingSave;
    set({ advanceUi: null });
    const adv = get().campaign?.state.time.advance;
    const id = campaign.id;
    if (saveError) {
      await repo.finishOperation?.(id, journalId, 'interrupted', `Falha ao gravar: ${saveError}`).catch(() => undefined);
      return { ok: false, message: saveError };
    }
    if (!res.ok) {
      await repo.finishOperation?.(id, journalId, 'interrupted', res.message || 'Falha no avanço.').catch(() => undefined);
      return { ok: false, message: res.message || 'Falha no avanço. O tempo processado até o último ponto seguro foi preservado.' };
    }
    const outcome: AdvanceOutcome =
      adv?.status === 'interrupted'
        ? { ok: true, message: adv.interruption?.reason ?? 'Avanço interrompido.' }
        : adv?.status === 'cancelled'
          ? { ok: true, message: 'Avanço cancelado. Todo o tempo processado foi preservado.' }
          : { ok: true, message: 'Avanço concluído.' };
    await repo.finishOperation?.(id, journalId, adv?.status === 'cancelled' ? 'cancelled' : adv?.status === 'interrupted' ? 'interrupted' : 'committed', outcome.message).catch(() => undefined);
    // O mundo andou junto com o relógio (etapa 8): a história é sincronizada uma vez no fim do avanço.
    const after = get().campaign;
    if (after?.id === id) {
      const synced = await withHistory(after);
      if (synced !== after && get().campaign === after && !(await persist(synced, { type: 'history:sync', periodic: false }))) set({ campaign: synced });
    }
    if (longAdvance && adv?.status !== 'interrupted') await repo.autoCheckpoint?.(id, 'post-advance', 'Depois do avanço longo').catch(() => false);
    return outcome;
  }

  return {
    campaign: null,
    status: 'idle',
    saveStatus: 'none',
    saveMessage: null,
    readOnlyReason: null,
    loadError: null,
    openNotice: null,
    advanceUi: null,
    storyStream: null,
    cancelStoryText() {
      storyAbort?.abort();
    },
    async hydrateLast() {
      if (get().campaign) return;
      const repo = getCampaignRepository();
      const id = repo.getLastCampaignId();
      if (!id) return;
      const ok = await get().load(id);
      if (!ok && get().status === 'missing') repo.setLastCampaignId(null);
    },
    async load(id) {
      // Troca de campanha: termina as gravações pendentes da anterior e libera o bloqueio.
      if (get().advanceUi?.running) return false;
      await endSession();
      set({ status: 'loading', loadError: null, openNotice: null });
      const repo = getCampaignRepository();
      let campaign: CampaignRecord | null;
      let notice: OpenNotice = { interrupted: 0, checksumOk: true };
      let readOnly: string | null = null;
      try {
        if (repo.openCampaign) {
          const r = await repo.openCampaign(id);
          if (!r.campaign) {
            const damaged = r.errorKind === 'schema' || r.errorKind === 'checksum';
            set({ status: damaged ? 'damaged' : 'missing', campaign: null, loadError: r.error ?? 'Campanha não encontrada.', saveStatus: damaged ? 'recovery' : 'none' });
            return false;
          }
          campaign = r.campaign;
          notice = { interrupted: r.interrupted, checksumOk: r.checksumOk };
          readOnly = r.readOnlyReason;
        } else campaign = await repo.getCampaign(id);
      } catch (e) {
        set({ status: 'missing', campaign: null, loadError: messageOf(e), saveStatus: codeOf(e) === 'unavailable' ? 'unavailable' : 'error', saveMessage: messageOf(e) });
        return false;
      }
      if (!campaign) {
        set({ status: 'missing', campaign: null, loadError: 'Campanha não encontrada ou em formato incompatível.' });
        return false;
      }
      const lockReason = await beginSession(repo, id);
      readOnly = readOnly ?? lockReason;
      set({
        campaign,
        status: 'ready',
        openNotice: notice,
        readOnlyReason: readOnly,
        saveStatus: repo.kind === 'unavailable' ? 'unavailable' : readOnly ? 'readonly' : 'saved',
        saveMessage: null,
      });
      if (!readOnly && campaign.state.time.advance?.status === 'running') {
        // Navegador fechado durante um avanço: retoma do último ponto consistente salvo.
        const { recoverAfterReload } = await import('@/engine/time/advance');
        const recovered = { ...campaign, state: { ...campaign.state, time: recoverAfterReload(campaign.state.time) } };
        if (!(await persist(recovered, { type: 'recover-advance', periodic: false }))) set({ campaign: recovered });
      }
      repo.setLastCampaignId(id);
      useSessionStore.getState().setActiveCampaign(id);
      return true;
    },
    async reloadFromStorage() {
      const id = get().campaign?.id ?? session?.id;
      if (!id) return false;
      const repo = getCampaignRepository();
      const r = repo.openCampaign ? await repo.openCampaign(id) : { campaign: await repo.getCampaign(id), readOnlyReason: null, interrupted: 0, checksumOk: true };
      if (!r.campaign) return false;
      const lockedOut = get().saveStatus === 'readonly' && get().readOnlyReason?.startsWith('Esta campanha está aberta em outra aba');
      const readOnly = r.readOnlyReason ?? (lockedOut ? get().readOnlyReason : null);
      set({ campaign: r.campaign, readOnlyReason: readOnly, saveStatus: readOnly ? 'readonly' : 'saved', saveMessage: null });
      return true;
    },
    async start(campaign) {
      const repo = getCampaignRepository();
      await endSession();
      await repo.saveCampaign(campaign, { type: 'create-campaign' });
      repo.setLastCampaignId(campaign.id);
      const lockReason = await beginSession(repo, campaign.id);
      set({ campaign, status: 'ready', saveStatus: lockReason ? 'readonly' : 'saved', saveMessage: null, readOnlyReason: lockReason, loadError: null, openNotice: null });
      useSessionStore.getState().setActiveCampaign(campaign.id);
    },
    async close() {
      activeRun?.cancel();
      await endSession();
      storyAbort?.abort();
      set({ campaign: null, status: 'idle', advanceUi: null, storyStream: null, saveStatus: 'none', saveMessage: null, readOnlyReason: null, openNotice: null, loadError: null });
      useSessionStore.getState().setActiveCampaign(null);
    },
    async flush() {
      await saveChain.catch(() => undefined);
    },
    async dispatch(command, source = 'player') {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, code: 'no-campaign', message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, code: 'read-only', message: blocked };
      if (get().advanceUi?.running) return { ok: false, code: 'advance-running', message: 'Aguarde o fim do avanço do tempo.' };
      // Motor carregado sob demanda (fora do pacote inicial).
      const { executeCommand } = await import('@/engine/mechanics/commands');
      // Treino e descanso diretos consomem tempo do mundo (o relógio é a fonte única de verdade).
      const raw = command as { type?: unknown; hours?: unknown; operationId?: unknown } | null;
      const consumes = !!raw && (raw.type === 'train' || raw.type === 'rest') && typeof raw.hours === 'number' && raw.hours > 0;
      const timeMod = consumes ? await import('@/engine/time/advance') : null;
      const { simFromCampaign } = await import('@/engine/time/campaignTime');
      if (timeMod) {
        const sim = simFromCampaign(campaign);
        const busy = timeMod.busyWith(sim);
        if (busy) return { ok: false, code: 'busy', message: `O personagem está ocupado: ${busy}.` };
        const dec = timeMod.openRequiredDecision(sim.time);
        if (dec) return { ok: false, code: 'decision-required', message: `Decisão pendente: ${dec.prompt}` };
      }
      const result = executeCommand(engineCharacterFromCampaign(campaign), command, campaignContext(campaign), source);
      if (get().campaign !== campaign) return { ok: false, code: 'stale', message: 'A campanha mudou durante a operação; nada foi aplicado.' };
      if (!result.ok || !result.changed) return result;
      let next: CampaignRecord = {
        ...campaign,
        updatedAt: new Date().toISOString(),
        state: { ...campaign.state, mechanics: result.mechanics },
      };
      if (timeMod && raw) {
        const label = raw.type === 'train' ? 'Treino direto' : 'Descanso direto';
        const sim = timeMod.occupyNow(simFromCampaign(next), Math.round((raw.hours as number) * 60), raw.type === 'train' ? 'training' : 'rest', label);
        next = { ...next, world: { ...next.world, currentDate: dateOfMinute(sim.time.clock.now) }, state: { ...next.state, time: sim.time, mechanics: sim.char.mechanics } };
      }
      if (timeMod) next = await withHistory(next);
      const err = await persist(next, { type: `command:${String(raw?.type ?? 'unknown')}`, operationId: typeof raw?.operationId === 'string' ? `cmd:${raw.operationId}` : undefined });
      if (err) return { ok: false, code: 'save-failed', message: err };
      set({ campaign: next });
      return result;
    },
    async dispatchTime(command, source = 'player') {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, code: 'no-campaign', message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, code: 'read-only', message: blocked };
      if (get().advanceUi?.running) return { ok: false, code: 'advance-running', message: 'Aguarde o fim do avanço do tempo.' };
      const { executeTimeCommand } = await import('@/engine/time/commands');
      const result = executeTimeCommand(campaign.state.time, command, source);
      if (get().campaign !== campaign) return { ok: false, code: 'stale', message: 'A campanha mudou durante a operação; nada foi aplicado.' };
      if (!result.ok || !result.changed) return result;
      const next: CampaignRecord = { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, time: result.time } };
      const type = (command as { type?: unknown } | null)?.type;
      const err = await persist(next, { type: `time:${String(type ?? 'unknown')}` });
      if (err) return { ok: false, code: 'save-failed', message: err };
      set({ campaign: next });
      return result;
    },
    async advanceTime(input) {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, message: blocked };
      if (get().advanceUi?.running) return { ok: false, message: 'Já existe um avanço em andamento.' };
      const [{ startAdvance }, { simFromCampaign, applySim }] = await Promise.all([import('@/engine/time/advance'), import('@/engine/time/campaignTime')]);
      opCounter += 1;
      const operationId = input.operationId ?? `adv-${campaign.state.time.seq + 1}-${opCounter}`;
      const parsed = advanceRequestSchema.safeParse({ ...input, operationId });
      if (!parsed.success) return { ok: false, message: `Pedido inválido: ${parsed.error.issues[0]?.message ?? ''}` };
      const sim = simFromCampaign(campaign);
      let started = startAdvance(sim, parsed.data);
      if (!started.ok) return { ok: false, message: started.message };
      // Etapa 10 (§204): avanços que atravessam marcos do ano letivo são feitos em trechos; entre eles a
      // escola sincroniza (matrícula, rotinas de aula, provas). O pedido segue igual, só o destino é o marco.
      const finalTarget = started.sim.time.advance?.target ?? null;
      if (finalTarget !== null && campaign.state.school) {
        const { schoolMilestones } = await import('@/engine/school/advance');
        const legs = schoolMilestones(campaign.state.time.clock.now, finalTarget);
        if (legs.length > 1) {
          const legReq = { ...parsed.data, target: { kind: 'until' as const, at: legs[0]! } };
          const legStart = startAdvance(sim, legReq);
          if (legStart.ok) {
            started = legStart;
            pendingLegs = { campaignId: campaign.id, target: finalTarget, request: parsed.data };
          }
        }
      }
      const op = started.sim.time.advance;
      const span = op ? op.target - op.startedAt : 0;
      const longRun = span > 30 * 1440;
      const longAdvance = span > AutoCheckpointRules.advanceMinutes;
      // Checkpoint automático ANTES de avanços longos (o estado ainda é o anterior ao avanço).
      if (longAdvance) await getCampaignRepository().autoCheckpoint?.(campaign.id, 'pre-advance', 'Antes do avanço longo').catch(() => false);
      const next = { ...applySim(campaign, started.sim.time, started.sim.char.mechanics), updatedAt: new Date().toISOString() };
      const outcome = await runStarted(next, longRun, `adv:${operationId}`, longAdvance);
      // Próximo trecho escolar: só se este terminou completo (interrupção e cancelamento param tudo).
      const legs = pendingLegs;
      pendingLegs = null;
      const now = get().campaign;
      if (outcome.ok && legs && now?.id === legs.campaignId && now.state.time.advance?.status === 'completed' && now.state.time.clock.now < legs.target) {
        return get().advanceTime({ ...legs.request, operationId: undefined, target: { kind: 'until', at: legs.target } });
      }
      return outcome;
    },
    async continueAdvance() {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, message: blocked };
      if (get().advanceUi?.running) return { ok: false, message: 'Já existe um avanço em andamento.' };
      const [{ continueAdvance }, { simFromCampaign, applySim }] = await Promise.all([import('@/engine/time/advance'), import('@/engine/time/campaignTime')]);
      const res = continueAdvance(simFromCampaign(campaign));
      if (!res.ok) return { ok: false, message: res.message };
      const op = res.sim.time.advance;
      const remaining = op ? op.target - res.sim.time.clock.now : 0;
      opCounter += 1;
      return runStarted({ ...applySim(campaign, res.sim.time, res.sim.char.mechanics), updatedAt: new Date().toISOString() }, remaining > 30 * 1440, `adv:${op?.id ?? 'continue'}:c${opCounter}`, remaining > AutoCheckpointRules.advanceMinutes);
    },
    async cancelAdvance() {
      if (activeRun) {
        set((s) => ({ advanceUi: s.advanceUi ? { ...s.advanceUi, cancelRequested: true } : null }));
        activeRun.cancel();
        return;
      }
      // Avanço interrompido (não em execução): encerra formalmente.
      const campaign = get().campaign;
      if (!campaign || campaign.state.time.advance?.status !== 'interrupted' || guard()) return;
      const [{ cancelAdvance }, { simFromCampaign, applySim }] = await Promise.all([import('@/engine/time/advance'), import('@/engine/time/campaignTime')]);
      const sim = cancelAdvance(simFromCampaign(campaign));
      const next = { ...applySim(campaign, sim.time, sim.char.mechanics), updatedAt: new Date().toISOString() };
      if (!(await persist(next, { type: 'advance-cancel' }))) set({ campaign: next });
    },
    async dispatchHistory(command) {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, code: 'no-campaign', message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, code: 'read-only', message: blocked };
      if (get().advanceUi?.running) return { ok: false, code: 'advance-running', message: 'Aguarde o fim do avanço do tempo.' };
      const [{ executeHistoryCommand }, { historyCtx }] = await Promise.all([import('@/engine/history/commands'), import('@/engine/history/context')]);
      const base = await withHistory(campaign);
      const h = base.state.history;
      if (!h) return { ok: false, code: 'no-history', message: 'A linha temporal não pôde ser preparada.' };
      const result = executeHistoryCommand(h, command, historyCtx(base), 'player');
      if (!result.ok) return result;
      if (get().campaign !== campaign) return { ok: false, code: 'stale', message: 'A campanha mudou durante a operação; nada foi aplicado.' };
      const next = await withHistory({ ...base, updatedAt: new Date().toISOString(), state: { ...base.state, history: result.state } });
      const type = (command as { type?: unknown } | null)?.type;
      const err = await persist(next, { type: `history:${String(type ?? 'unknown')}` });
      if (err) return { ok: false, code: 'save-failed', message: err };
      set({ campaign: next });
      return result;
    },
    async dispatchSocial(command) {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, code: 'no-campaign', message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, code: 'read-only', message: blocked };
      if (get().advanceUi?.running) return { ok: false, code: 'advance-running', message: 'Aguarde o fim do avanço do tempo.' };
      const [{ executeSocialCommand }, { protagonistContext }, { historyCtx }] = await Promise.all([
        import('@/engine/npc/commands'), import('@/engine/npc/context'), import('@/engine/history/context'),
      ]);
      const base = await withHistory(campaign);
      const social = base.state.social;
      if (!social) return { ok: false, code: 'no-social', message: 'A vida social não pôde ser preparada.' };
      const hc = historyCtx(base);
      const result = executeSocialCommand(social, command, { self: protagonistContext(base), seed: base.seed, history: base.state.history ?? null, historySelf: hc.self, startAt: hc.startAt }, 'player');
      if (!result.ok) return result;
      if (get().campaign !== campaign) return { ok: false, code: 'stale', message: 'A campanha mudou durante a operação; nada foi aplicado.' };
      const next: CampaignRecord = { ...base, updatedAt: new Date().toISOString(), state: { ...base.state, social: result.state, ...(result.history ? { history: result.history } : {}) } };
      const type = (command as { type?: unknown } | null)?.type;
      const err = await persist(next, { type: `social:${String(type ?? 'unknown')}` });
      if (err) return { ok: false, code: 'save-failed', message: err };
      set({ campaign: next });
      return result;
    },
    async dispatchSchool(command) {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, code: 'no-campaign', message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, code: 'read-only', message: blocked };
      if (get().advanceUi?.running) return { ok: false, code: 'advance-running', message: 'Aguarde o fim do avanço do tempo.' };
      const { executeSchoolCommand } = await import('@/engine/school/commands');
      const base = await withHistory(campaign);
      if (!base.state.school) return { ok: false, code: 'no-school', message: 'A vida escolar não pôde ser preparada.' };
      const result = executeSchoolCommand(base, command, 'player');
      if (!result.ok) return result;
      if (get().campaign !== campaign) return { ok: false, code: 'stale', message: 'A campanha mudou durante a operação; nada foi aplicado.' };
      const next = await withHistory({ ...result.campaign, updatedAt: new Date().toISOString() });
      const type = (command as { type?: unknown } | null)?.type;
      const err = await persist(next, { type: `school:${String(type ?? 'unknown')}` });
      if (err) return { ok: false, code: 'save-failed', message: err };
      set({ campaign: next });
      return { ...result, campaign: next };
    },
    async narrate(op) {
      const blocked = guard();
      const campaign = get().campaign;
      if (!campaign) return { ok: false, code: 'no-campaign', message: 'Nenhuma campanha ativa.' };
      if (blocked) return { ok: false, code: 'read-only', message: blocked };
      if (get().advanceUi?.running) return { ok: false, code: 'advance-running', message: 'Aguarde o fim do avanço do tempo.' };
      // Motor narrativo carregado sob demanda (fora do pacote inicial).
      const eng = await import('@/engine/narrative/turn');
      const st = campaign.state.narrative;
      const rev = st?.scene?.refs.stateRevision ?? 0;
      let next: CampaignRecord;
      let hint: SaveHint;
      let message = '';
      let followUp: { kind: 'advance'; request: AdvanceInput } | null = null;
      let newScenes: string[] = [];
      switch (op.kind) {
        case 'start': {
          if (st) return { ok: true, message: 'A narrativa já começou: a cena atual foi mantida.' };
          next = { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: eng.startNarrative(campaign, 1) } };
          hint = { type: 'narrative:start', operationId: 'nar:start' };
          message = 'Narrativa iniciada.';
          break;
        }
        case 'turn': {
          const r = eng.runTurn(campaign, { ...op.input, stateRevision: op.input.stateRevision ?? rev });
          if (!r.ok) return { ok: r.code === 'duplicate', code: r.code, message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:turn', operationId: `nar:${op.input.id}`, entries: r.entries };
          followUp = r.followUp;
          message = r.interaction.outcomes.map((o) => o.summary).join(' ');
          break;
        }
        case 'continue': {
          const { continuePassage } = await import('@/engine/narrative/passage');
          const r = continuePassage(campaign, { id: op.id, stateRevision: rev });
          if (!r.ok) return { ok: r.code === 'duplicate', code: r.code, message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:passage', operationId: `nar:${op.id}`, entries: r.entries, bodies: r.bodies };
          message = r.message;
          newScenes = newSceneIds(campaign, r.campaign);
          break;
        }
        case 'next-scene': {
          const r = eng.nextScene(campaign, rev + 1);
          if (!r.ok) return { ok: false, code: 'refused', message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:scene', operationId: `nar:scene:${(st?.counters.scene ?? 0) + 1}` };
          message = 'Nova cena.';
          break;
        }
        case 'finish-chapter': {
          const r = eng.finishChapter(campaign);
          if (!r.ok) return { ok: false, code: 'refused', message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:chapter', operationId: `nar:chapter:${st?.chapter?.id ?? 'none'}`, entries: r.entries, bodies: r.bodies };
          message = 'Capítulo concluído e guardado nas memórias.';
          break;
        }
        case 'regenerate': {
          const r = eng.regenerateNarration(campaign, op.interactionId);
          if (!r.ok) return { ok: false, code: 'refused', message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:regenerate', periodic: false };
          message = 'Descrição regenerada. O resultado não mudou.';
          break;
        }
        case 'set-prefs': {
          const r = eng.setNarrativePrefs(campaign, op.patch);
          if (!r.ok) return { ok: false, code: 'refused', message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:prefs', periodic: false };
          message = 'Preferências da narrativa salvas. O passado não foi reescrito.';
          break;
        }
        case 'other-options': {
          const r = eng.otherOptions(campaign);
          if (!r.ok) return { ok: false, code: 'refused', message: r.message };
          next = r.campaign;
          hint = { type: 'narrative:choices', periodic: false };
          message = 'Novas sugestões. Nada aconteceu no mundo.';
          break;
        }
      }
      if (get().campaign !== campaign) return { ok: false, code: 'stale', message: 'A campanha mudou durante a operação; nada foi aplicado.' };
      if (next.state.time.clock.now !== campaign.state.time.clock.now || !next.state.history) next = await withHistory(next);
      const err = await persist(next, hint);
      if (err) return { ok: false, code: 'save-failed', message: err };
      set({ campaign: next });
      if (newScenes.length) void narratePassageWithAi(newScenes);
      // Texto pela IA (opcional): só troca a descrição de um resultado já gravado.
      const target = op.kind === 'turn' ? op.input.id : op.kind === 'regenerate' ? op.interactionId : null;
      if (target && next.state.narrative?.scene?.interactions.some((i) => i.id === target)) {
        const ai = await enhanceWithAi(target);
        if (ai) message = `${message} ${ai}`.trim();
      }
      // Só carrega o motor de passagens quando a cena veio de um acontecimento ou de uma decisão.
      if (op.kind === 'turn' && !followUp && st?.scene && st.prefs.mode === 'chapters' && st.prefs.autoContinue && (st.scene.pendingDecision || st.scene.beatId)) {
        // Modo por capítulos: depois de uma decisão, a história segue até o próximo ponto relevante.
        const pas = await import('@/engine/narrative/passage');
        const cur = get().campaign;
        const it = cur?.state.narrative?.scene?.interactions.find((i) => i.id === op.input.id);
        if (cur?.state.narrative && it && pas.shouldAutoContinue(st, cur.state.narrative, it)) {
          const r2 = pas.continuePassage(cur, { id: `${op.input.id}:p`, stateRevision: cur.state.narrative.scene?.refs.stateRevision ?? 0 });
          if (r2.ok) {
            const err2 = await persist(r2.campaign, { type: 'narrative:passage', operationId: `nar:${op.input.id}:p`, entries: r2.entries, bodies: r2.bodies });
            if (err2) return { ok: false, code: 'save-failed', message: `${message} ${err2}`.trim() };
            set({ campaign: r2.campaign });
            message = `${message} ${r2.message}`.trim();
            void narratePassageWithAi(newSceneIds(cur, r2.campaign));
          }
        }
      }
      if (followUp) {
        // Avanço pedido na narrativa: executado pelo motor temporal real; depois, cena de transição.
        const before = next.state.time.clock.now;
        const adv = await get().advanceTime(followUp.request);
        const after = get().campaign;
        if (!adv.ok || !after || after.state.time.clock.now === before || !after.state.narrative?.scene) return { ok: adv.ok, code: adv.ok ? undefined : 'advance-failed', message: adv.message };
        const moved = eng.sceneAfterAdvance(after, (after.state.narrative.scene.refs.stateRevision ?? 0) + 1, adv.message);
        const err2 = await persist(moved, { type: 'narrative:time-skip', operationId: `nar:skip:${op.kind === 'turn' ? op.input.id : 'x'}` });
        if (err2) return { ok: false, code: 'save-failed', message: err2 };
        set({ campaign: moved });
        return { ok: true, message: adv.message };
      }
      return { ok: true, message };
    },
  };
});
