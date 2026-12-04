/**
 * Pontos das casas e Taça (etapa 10, §123–§128). Puro e determinístico.
 *
 * O cotidiano de centenas de estudantes entra como UM lançamento agregado por casa e por semana
 * (simulação agregada, §204), calculado das personalidades dos professores (generosidade, rigor e
 * eventual favoritismo de casa) com sorteio pela semente — nunca um resultado escolhido. Os pontos
 * do protagonista são lançamentos individuais com autoridade e motivo. A Taça sai da soma real.
 */
import { SchoolRules } from '@/data/rules/schoolRules';
import { hashRoll } from '@/engine/history/core';
import type { PointTx, SchoolState } from '@/services/validation/schoolSchemas';
import type { InstitutionState } from './institution';
import { HOUSE_IDS } from '@/types/creationEnums';
import type { HouseId } from './timetable';

/** Variação semanal agregada de cada casa (aulas de todos os anos). */
export function weeklyAggregate(seed: string, week: number, inst: InstitutionState): Record<HouseId, number> {
  const P = SchoolRules.points;
  const out = {} as Record<HouseId, number>;
  for (const h of HOUSE_IDS) {
    let total = 0;
    for (const [sid, t] of Object.entries(inst.teachers)) {
      const prof = t.profile;
      // Cerca de seis aulas por semana de cada professor com alunos de cada casa.
      for (let k = 0; k < 6; k++) {
        const r1 = hashRoll(seed, 'pts', String(week), h, sid, String(k), 'a');
        const r2 = hashRoll(seed, 'pts', String(week), h, sid, String(k), 'd');
        const fav = prof.favors === h;
        const against = prof.favors !== null && !fav;
        const award = P.awardChance * prof.awards * 2 * (fav ? P.favorAward : 1);
        const deduct = P.deductChance * prof.deducts * 2 * (fav ? P.favorDeduct : against ? P.againstDeduct : 1);
        const v = P.min + Math.floor(hashRoll(seed, 'ptv', String(week), h, sid, String(k)) * (P.max - P.min + 1));
        if (r1 < award) total += v;
        if (r2 < deduct) total -= v;
      }
    }
    out[h] = total;
  }
  return out;
}

export function addPoints(s: SchoolState, tx: Omit<PointTx, 'id'>): SchoolState {
  const id = `pt-${s.seq + 1}`;
  const key = String(tx.startYear);
  const year = { ...(s.points.totals[key] ?? {}) };
  year[tx.house] = (year[tx.house] ?? 0) + tx.delta;
  return {
    ...s,
    seq: s.seq + 1,
    points: { ...s.points, ledger: [...s.points.ledger, { ...tx, id }].slice(-SchoolRules.points.maxLedger), totals: { ...s.points.totals, [key]: year } },
  };
}

/** Classificação do ano (pontuação real; empate fica registrado como empate). */
export function standings(s: SchoolState, startYear: number): Array<{ house: HouseId; points: number }> {
  const t = s.points.totals[String(startYear)] ?? {};
  return HOUSE_IDS.map((h) => ({ house: h, points: t[h] ?? 0 })).sort((a, b) => b.points - a.points || a.house.localeCompare(b.house));
}

export function cupWinner(s: SchoolState, startYear: number): HouseId | null {
  const st = standings(s, startYear);
  if (!st.length || (st[1] && st[1].points === st[0]!.points)) return null;
  return st[0]!.house;
}
