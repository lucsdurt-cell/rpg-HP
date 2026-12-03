/**
 * Diagnóstico e recuperação (§22, §27–§31). Nunca exclui nem substitui automaticamente uma
 * campanha danificada: identifica o problema, preserva os dados originais e apresenta opções.
 */
import { checksumOf } from '@/engine/memory/checksum';
import { checkCampaignState, checkMemory, reportOf } from '@/engine/memory/integrity';
import { stripIndex } from '@/engine/memory/records';
import { campaignSchema, CAMPAIGN_SCHEMA_VERSION } from '@/services/validation/creationSchemas';
import type { Checkpoint, IntegrityProblem, IntegrityReport, OperationRecord } from '@/services/validation/persistenceSchemas';
import type { WwDatabase } from './db';
import { nowIso, updateMeta } from './campaignDb';
import { listCheckpoints, verifyCheckpoint, isBackupKind } from './checkpoints';

export interface CheckpointHealth {
  cp: Checkpoint;
  ok: boolean;
  message: string;
  backup: boolean;
}

export interface Diagnosis {
  campaignId: string;
  name: string;
  report: IntegrityReport;
  stateReadable: boolean;
  stateWorldDate: string | null;
  checkpoints: CheckpointHealth[];
  lastValid: CheckpointHealth | null;
  interrupted: OperationRecord[];
  /** Perdas possíveis se restaurar o último ponto válido (texto honesto). */
  possibleLoss: string;
}

/** Validação completa (estrutural + semântica). Atualiza a integridade nos metadados. */
export async function validateCampaign(db: WwDatabase, campaignId: string): Promise<IntegrityReport> {
  const problems: IntegrityProblem[] = [];
  const row = await db.states.get(campaignId);
  const counts: Record<string, number> = {};
  if (!row) problems.push({ kind: 'missing-reference', severity: 'error', message: 'O estado atual não existe no armazenamento.', ref: 'states' });
  else {
    const raw = row.data as unknown as { schemaVersion?: unknown };
    if (raw.schemaVersion !== CAMPAIGN_SCHEMA_VERSION) problems.push({ kind: 'incomplete-migration', severity: 'error', message: `Estado em versão de esquema ${String(raw.schemaVersion)} (esperada ${CAMPAIGN_SCHEMA_VERSION}).`, ref: 'state.schemaVersion' });
    const parsed = campaignSchema.safeParse(row.data);
    if (!parsed.success) {
      const i = parsed.error.issues[0];
      problems.push({ kind: 'schema', severity: 'error', message: `Estado inválido: ${i?.path.slice(0, 5).join('.')}: ${i?.message}`, ref: 'state' });
    } else {
      if (checksumOf(parsed.data) !== row.checksum) problems.push({ kind: 'checksum', severity: 'warning', message: 'A soma de verificação do estado não confere (possível corrupção ou edição externa).', ref: 'state.checksum' });
      problems.push(...checkCampaignState(parsed.data));
    }
  }
  const entries = (await db.entries.where('campaignId').equals(campaignId).toArray()).map(stripIndex);
  counts.entries = entries.length;
  problems.push(...checkMemory(entries));
  const ops = await db.operations.where('[campaignId+state]').equals([campaignId, 'interrupted']).count();
  if (ops > 0) problems.push({ kind: 'interrupted-operation', severity: 'info', message: `${ops} operação(ões) interrompida(s) registradas no diário técnico (já tratadas na abertura).`, ref: 'operations' });
  const failedMig = (await db.migrations.where('campaignId').equals(campaignId).toArray()).filter((m) => m.status === 'failed');
  for (const m of failedMig) problems.push({ kind: 'incomplete-migration', severity: 'error', message: `Migração ${m.from} → ${m.to} falhou: ${m.message}`, ref: m.id });
  counts.checkpoints = await db.checkpoints.where('campaignId').equals(campaignId).count();
  const report = reportOf(problems, counts, nowIso());
  try {
    await updateMeta(db, campaignId, (m) => ({
      ...m,
      lifecycle: report.status === 'damaged' ? 'damaged' : m.lifecycle === 'damaged' ? 'active' : m.lifecycle,
      integrity: { status: report.status, checkedAt: report.checkedAt, summary: report.problems[0]?.message ?? 'Sem problemas conhecidos.' },
    }));
  } catch {
    /* metadados ausentes: o relatório informa */
  }
  return report;
}

export async function diagnose(db: WwDatabase, campaignId: string): Promise<Diagnosis> {
  const meta = await db.campaigns.get(campaignId);
  const report = await validateCampaign(db, campaignId);
  const row = await db.states.get(campaignId);
  const parsed = row ? campaignSchema.safeParse(row.data) : null;
  const cps = await listCheckpoints(db, campaignId);
  const checkpoints: CheckpointHealth[] = [];
  for (const cp of cps) {
    const v = await verifyCheckpoint(db, campaignId, cp.id);
    checkpoints.push({ cp, ok: v.ok, message: v.message, backup: isBackupKind(cp.kind) });
  }
  const lastValid = checkpoints.find((c) => c.ok) ?? null;
  const interrupted = await db.operations.where('[campaignId+state]').equals([campaignId, 'interrupted']).toArray();
  const fmt = (d: { day: number; month: number; year: number }) => `${d.day}/${d.month}/${d.year}`;
  const stateDate = parsed?.success ? fmt(parsed.data.world.currentDate) : null;
  const possibleLoss = !lastValid
    ? 'Nenhum checkpoint válido: não há cópia anterior para restaurar. Exporte os dados para diagnóstico antes de qualquer ação.'
    : stateDate
      ? `Restaurar "${lastValid.cp.name}" volta a ${fmt(lastValid.cp.worldDate)}; o que aconteceu depois disso (até ${stateDate}) seria perdido, exceto o backup feito antes da restauração.`
      : `O estado atual está ilegível. Restaurar "${lastValid.cp.name}" recupera a campanha em ${fmt(lastValid.cp.worldDate)}; acontecimentos posteriores não existem em nenhuma cópia válida.`;
  return { campaignId, name: meta?.name ?? campaignId, report, stateReadable: !!parsed?.success, stateWorldDate: stateDate, checkpoints, lastValid, interrupted, possibleLoss };
}

/** Pacote de diagnóstico: dados brutos disponíveis (mesmo inválidos), sem nada executável. */
export async function exportDiagnostic(db: WwDatabase, campaignId: string): Promise<{ blob: Blob; filename: string }> {
  const [meta, state, checkpoints, operations, migrations] = await Promise.all([
    db.campaigns.get(campaignId),
    db.states.get(campaignId),
    db.checkpoints.where('campaignId').equals(campaignId).toArray(),
    db.operations.where('campaignId').equals(campaignId).toArray(),
    db.migrations.where('campaignId').equals(campaignId).toArray(),
  ]);
  const entries = (await db.entries.where('campaignId').equals(campaignId).toArray()).map(stripIndex);
  const body = { kind: 'wwrpg-diagnostic', createdAt: nowIso(), campaignId, meta, state, checkpoints, operations, migrations, entries };
  return { blob: new Blob([JSON.stringify(body)], { type: 'application/json' }), filename: `diagnostico-${campaignId}.json` };
}

/** Tenta novamente a migração de um estado salvo em versão antiga (sem apagar o original). */
export async function retryMigration(db: WwDatabase, campaignId: string): Promise<{ ok: boolean; message: string }> {
  const row = await db.states.get(campaignId);
  if (!row) return { ok: false, message: 'Estado ausente: não há o que migrar.' };
  const raw = row.data as unknown as { schemaVersion?: unknown };
  const { migrateCampaignEnvelope } = await import('@/services/storage/campaignMigrations');
  const res = migrateCampaignEnvelope(raw.schemaVersion, row.data);
  const iso = nowIso();
  if (!res.campaign) {
    await db.migrations.put({ id: `mig:${campaignId}:${iso}`, campaignId, kind: 'campaign-schema', from: String(raw.schemaVersion), to: String(CAMPAIGN_SCHEMA_VERSION), at: iso, status: 'failed', backupId: null, message: res.error ?? 'Falha desconhecida.' });
    return { ok: false, message: res.error ?? 'Falha desconhecida.' };
  }
  const { createCheckpoint } = await import('./checkpoints');
  void createCheckpoint;
  await db.transaction('rw', [db.states, db.migrations, db.attachments], async () => {
    // Guarda o original bruto como anexo antes de substituir (nunca perde o salvamento antigo).
    await db.attachments.put({ campaignId, id: `original-v${String(raw.schemaVersion)}-${iso}`, type: 'application/json', blob: new Blob([JSON.stringify(row.data)], { type: 'application/json' }) });
    await db.states.put({ ...row, revision: row.revision + 1, data: res.campaign!, checksum: checksumOf(res.campaign!) });
    await db.migrations.put({ id: `mig:${campaignId}:${iso}`, campaignId, kind: 'campaign-schema', from: String(res.migratedFrom ?? raw.schemaVersion), to: String(CAMPAIGN_SCHEMA_VERSION), at: iso, status: 'done', backupId: null, message: 'Migração repetida com sucesso.' });
  });
  await updateMeta(db, campaignId, (m) => ({ ...m, revision: row.revision + 1 }));
  await validateCampaign(db, campaignId);
  return { ok: true, message: 'Migração concluída e validada.' };
}
