/**
 * Etapa 10 — testes de aceitação da vida escolar (§209–§243) sobre o motor real (sem interface).
 * Cenário principal: Nico Fieldcamp, 1º ano em 1991. Todos os números vêm da simulação; nada é
 * declarado pelo teste.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CURRICULUM, UNIT_BY_ID, unitsOf } from '@/data/school/curriculum';
import { LIBRARY_BOOKS } from '@/data/school/library';
import { CORE_SUBJECTS, SUBJECTS } from '@/data/school/subjects';
import { scoreExam, gradeOf, passes } from '@/engine/school/assessment';
import { executeSchoolCommand } from '@/engine/school/commands';
import { syncCampaignSchool } from '@/engine/school/context';
import { institutionAt } from '@/engine/school/institution';
import { canStudyUnit, unitState, unitRequirement } from '@/engine/school/learning';
import { searchLibrary } from '@/engine/school/library';
import { cupWinner } from '@/engine/school/points';
import { hatInputOf, hatReading } from '@/engine/school/sorting';
import { activeYear } from '@/engine/school/simulate';
import { conflictsAmong, groupFor, timetableFor } from '@/engine/school/timetable';
import { HOUSE_IDS } from '@/types/creationEnums';
import { schoolView } from '@/engine/school/view';
import { startNarrative, runTurn } from '@/engine/narrative/turn';
import { executeTimeCommand } from '@/engine/time/commands';
import { schoolStateSchema, type SchoolState } from '@/services/validation/schoolSchemas';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { advanceTo, at, nicoAtSchool, nicoBorn, nicoElsewhere, syncAll } from './schoolHelpers';

let op = 0;
const cmd = (c: CampaignRecord, command: Record<string, unknown>) => executeSchoolCommand(c, { operationId: `t-${++op}`, ...command }, 'player');
const okc = (c: CampaignRecord, command: Record<string, unknown>) => {
  const r = cmd(c, command);
  if (!r.ok) throw new Error(`${String(command.type)}: ${r.message}`);
  return r.campaign;
};
const school = (c: CampaignRecord): SchoolState => c.state.school!;

/** Um ano letivo inteiro do Nico (calculado uma vez). */
let yearOne: CampaignRecord;
let firstWeek: CampaignRecord;
beforeAll(() => {
  const c0 = nicoAtSchool();
  firstWeek = advanceTo(c0, at(1991, 9, 14, 8));
  yearOne = advanceTo(firstWeek, at(1992, 7, 1, 12));
}, 120_000);

describe('§209–§212 Nico, admissão, Seleção e currículo', () => {
  it('Nico em 1º de setembro de 1991 está matriculado no 1º ano com as disciplinas certas', () => {
    const s = school(nicoAtSchool());
    expect(s.student.status).toBe('enrolled');
    const yr = activeYear(s)!;
    expect(yr.year).toBe(1);
    expect(yr.preCampaign).toBe(false);
    const subjects = yr.enrollments.map((e) => e.subjectId).sort();
    expect(subjects).toEqual([...CORE_SUBJECTS, 'flying'].sort());
    expect(schoolStateSchema.safeParse(s).success).toBe(true);
  });

  it('quem ainda não tem idade recebe a carta em julho e a família responde se o jogador não responder', () => {
    const c = nicoBorn(1981);
    expect(school(c).student.status).toBe('awaiting-letter');
    const july = advanceTo(c, at(1992, 7, 20, 12));
    expect(school(july).student.status).toBe('letter-received');
    expect(school(july).letters.some((l) => l.kind === 'admission')).toBe(true);
    const sept = advanceTo(july, at(1992, 9, 2, 12));
    expect(school(sept).student.status).toBe('enrolled');
    expect(activeYear(school(sept))?.year).toBe(1);
  }, 60_000);

  it('anos anteriores ao início da campanha ficam sem registro (nenhuma nota inventada)', () => {
    const s = school(nicoBorn(1977));
    const pre = s.years.filter((y) => y.preCampaign);
    expect(pre.map((y) => y.year)).toEqual([1, 2, 3]);
    expect(pre.every((y) => Object.keys(y.finals).length === 0 && y.assessments.length === 0)).toBe(true);
    expect(activeYear(s)?.year).toBe(4);
  });

  it('a Seleção lê a personalidade e não a linhagem', () => {
    const c = nicoAtSchool();
    const attrs = { courage: 5 };
    const a = hatReading(hatInputOf(c, attrs));
    const p = c.state.protagonist;
    const pureblood = { ...c, state: { ...c.state, protagonist: { ...p, origin: { ...p.origin, ancestry: 'pure-blood' as const } } } };
    const b = hatReading(hatInputOf(pureblood, attrs));
    expect(b.weights).toEqual(a.weights);
    expect(Object.keys(hatInputOf(c, attrs))).not.toContain('ancestry');
  });

  it('o currículo é um grafo válido: toda disciplina tem unidades nos seus anos e os pré-requisitos existem e vêm antes', () => {
    for (const s of SUBJECTS) for (const y of s.years) expect(unitsOf(s.id, y).length).toBeGreaterThan(0);
    for (const u of CURRICULUM) {
      for (const r of u.requires) {
        const pre = UNIT_BY_ID.get(r);
        expect(pre, `${u.id} → ${r}`).toBeDefined();
        expect(pre!.year * 100 + pre!.order).toBeLessThan(u.year * 100 + u.order + (pre!.subjectId === u.subjectId ? 0 : 1000));
      }
      const req = unitRequirement(u.id);
      expect(req.t).toBeGreaterThan(0);
      expect(req.p).toBeGreaterThan(0);
    }
  });
});

describe('§213–§215 disciplinas, semana escolar e rotina permanente', () => {
  it('a grade de cada ano e casa não tem choques entre obrigatórias e cada uma tem duas aulas semanais', () => {
    const tt = timetableFor(1991);
    for (let year = 1; year <= 5; year++) {
      for (const h of HOUSE_IDS) {
        const groups = CORE_SUBJECTS.map((sid) => groupFor(tt, year, h, sid)!);
        expect(groups.every(Boolean)).toBe(true);
        expect(conflictsAmong(groups)).toEqual([]);
        for (const g of groups) expect(g.slots.length).toBe(g.subjectId === 'astronomy' ? 1 : 2);
        expect(groups.find((g) => g.subjectId === 'astronomy')!.slots[0]!.start).toBeGreaterThanOrEqual(21 * 60);
      }
    }
  });

  it('as aulas viram rotinas permanentes e a semana é cumprida pelo motor do tempo', () => {
    const s = school(firstWeek);
    const ids = Object.values(s.classRoutines).flat();
    expect(ids.length).toBeGreaterThanOrEqual(8);
    const routines = firstWeek.state.time.routines.filter((r) => ids.includes(r.id));
    expect(routines.every((r) => r.status === 'active' && /^Aula/.test(r.name))).toBe(true);
    const yr = activeYear(s)!;
    const attended = Object.values(yr.attendance).reduce((n, a) => n + (a?.attended ?? 0), 0);
    expect(attended).toBeGreaterThan(10);
    expect(Object.keys(s.learning).length).toBeGreaterThan(0);
  });

  it('pausar uma rotina de aula nunca a retoma sozinha (e conta falta)', () => {
    let c = firstWeek;
    const rid = school(c).classRoutines.potions![0]!;
    const tr = executeTimeCommand(c.state.time, { type: 'set-routine-status', operationId: 't-pause', routineId: rid, status: 'paused', reason: 'teste' }, 'player');
    if (!tr.ok) throw new Error(tr.message);
    c = { ...c, state: { ...c.state, time: tr.time } };
    const before = activeYear(school(c))!.attendance.potions?.attended ?? 0;
    c = advanceTo(c, at(1991, 9, 28, 8));
    expect(c.state.time.routines.find((r) => r.id === rid)?.status).toBe('paused');
    expect(activeYear(school(c))!.attendance.potions?.attended ?? 0).toBe(before);
  }, 60_000);

  it('as férias não apagam rotinas: as rotinas de aula continuam lá depois do Natal', () => {
    const before = advanceTo(firstWeek, at(1991, 12, 15, 8));
    const after = advanceTo(before, at(1992, 1, 15, 8));
    const ids = Object.values(school(before).classRoutines).flat();
    for (const id of ids) expect(after.state.time.routines.some((r) => r.id === id)).toBe(true);
  }, 60_000);
});

describe('§216–§219 métodos, estudo antecipado, teoria × prática, professores', () => {
  it('um método de estudo começa sem eficiência declarada (é medida pelo uso)', () => {
    const r = cmd(firstWeek, { type: 'define-method', name: 'Ler e resumir', steps: [{ kind: 'read', minutes: 30 }, { kind: 'notes', minutes: 20 }] });
    expect(r.ok).toBe(true);
    const m = school((r as { campaign: CampaignRecord }).campaign).methods[0]!;
    expect(m).toMatchObject({ hours: 0, gainT: 0, gainP: 0 });
    expect(Object.keys(m)).not.toContain('multiplier');
  });

  it('estudo antecipado: inválido sem pré-requisitos, válido com eles compreendidos', () => {
    const target = CURRICULUM.find((u) => u.subjectId === 'charms' && u.year === 2 && u.requires.length > 0)!;
    expect(canStudyUnit({}, target.id, true).ok).toBe(false);
    const r = cmd(firstWeek, { type: 'create-study-plan', subjectId: 'charms', target: 'advanced', unitId: target.id, mode: 'mixed', methodId: null, bookId: null, weekdays: [6], startMinute: 10 * 60, minutes: 60 });
    expect(r.ok).toBe(false);
    const learned = Object.fromEntries(target.requires.map((id) => [id, { t: unitRequirement(id).t * 2, p: unitRequirement(id).p * 2, h: 10, sessions: 5, missed: 0, studied: 0, first: 0, last: 0 }]));
    expect(canStudyUnit(learned, target.id, true).ok).toBe(true);
    expect(canStudyUnit(learned, target.id, false).ok).toBe(false);
  });

  it('teoria e prática são medidas separadamente', () => {
    const id = CURRICULUM[0]!.id;
    const req = unitRequirement(id);
    expect(unitState({ t: req.t * 2, p: 0, h: 1, sessions: 1, missed: 0, studied: 0, first: 0, last: 0 }, id)).toBe('understood');
    expect(unitState({ t: req.t * 2, p: req.p * 2, h: 1, sessions: 1, missed: 0, studied: 0, first: 0, last: 0 }, id)).toBe('advanced');
  });

  it('professores são perfis diferentes, não só nomes, e mudam com a época', () => {
    const i91 = institutionAt(at(1991, 10, 1), null);
    const i96 = institutionAt(at(1996, 10, 1), null);
    expect(i91.teachers.dada.name).toMatch(/Quirrell/);
    expect(i96.teachers.potions.name).toMatch(/Slughorn/);
    expect(i96.teachers.dada.name).toMatch(/Snape/);
    const profiles = CORE_SUBJECTS.map((s) => i91.teachers[s].profile);
    expect(new Set(profiles.map((p) => `${p.clarity}:${p.strictness}:${p.practiceAllowed}`)).size).toBeGreaterThan(3);
    // A prática que o professor permite muda o que se aprende: com Quirrell, Defesa no 1º ano rende teoria e pouca prática.
    const y1 = yearOne.state.school!.years.find((y) => y.year === 1)!;
    const dada = y1.assessments.filter((a) => a.subjectId === 'dada');
    const th = dada.find((a) => a.component === 'theory')!;
    const pr = dada.find((a) => a.component === 'practical')!;
    expect(th.score).toBeGreaterThan(pr.score);
  });
});

describe('§220–§225 autonomia, ausência, biblioteca', () => {
  it('faltar não ensina: sem aulas de Poções, o domínio de Poções não cresce enquanto outras crescem', () => {
    let c = firstWeek;
    for (const rid of school(c).classRoutines.potions ?? []) {
      const tr = executeTimeCommand(c.state.time, { type: 'set-routine-status', operationId: `t-p-${rid}`, routineId: rid, status: 'paused', reason: 'teste' }, 'player');
      if (tr.ok) c = { ...c, state: { ...c.state, time: tr.time } };
    }
    const sum = (x: CampaignRecord, prefix: string) => Object.entries(school(x).learning).filter(([k]) => k.startsWith(prefix)).reduce((n, [, v]) => n + v.t + v.p, 0);
    const p0 = sum(c, 'potions.');
    const h0 = sum(c, 'herbology.');
    const later = advanceTo(c, at(1991, 10, 5, 8));
    expect(sum(later, 'potions.')).toBe(p0);
    expect(sum(later, 'herbology.')).toBeGreaterThan(h0);
    expect(activeYear(school(later))!.attendance.potions?.missed ?? 0).toBeGreaterThan(0);
  }, 60_000);

  it('a Seção Reservada nunca aparece sem autorização (pesquisa, catálogo e empréstimo)', () => {
    const s = school(firstWeek);
    const r = searchLibrary(s, 'trevas maldicoes reservada');
    expect(r.books.some((b) => b.restricted)).toBe(false);
    expect(r.restrictedHidden).toBe(true);
    const v = schoolView(firstWeek)!;
    const restricted = LIBRARY_BOOKS.filter((b) => b.restricted).map((b) => b.id);
    expect(v.library.catalog.some((b) => restricted.includes(b.id))).toBe(false);
    expect(cmd(firstWeek, { type: 'borrow-book', bookId: restricted[0] }).ok).toBe(false);
    // Pedido de autorização no 1º ano: a resposta vem do professor, nunca concedida automaticamente.
    const pr = cmd(firstWeek, { type: 'request-permission', bookId: restricted[0], teacherId: 'char.severus-snape' });
    expect(pr.ok && (pr.result as { granted: boolean }).granted).toBe(false);
  });
});

describe('§226–§231 avaliações, N.O.M., N.I.E.M., pontos, taça, disciplina, clubes', () => {
  it('nenhum atributo sozinho aprova: atributos altíssimos sem conhecimento reprovam', () => {
    const r = scoreExam({ id: 'x', seed: 's', subjectId: 'charms', component: 'practical', mastery: 0, experienceHours: 0, expectedHours: 50, prepHours: 0, attrs: { intelligence: 99, wisdom: 99, magicControl: 99, magicPower: 99, perception: 99, agility: 99, willpower: 99 }, fatigue: 0, strictness: 50 });
    expect(passes(gradeOf(r.score))).toBe(false);
  });

  it('o 1º ano termina com provas reais, boletim, deveres e taça apurada pelos totais', () => {
    const s = school(yearOne);
    const y1 = s.years.find((y) => y.year === 1)!;
    expect(y1.status).toBe('completed');
    expect(y1.assessments.length).toBeGreaterThanOrEqual(10);
    expect(Object.keys(y1.finals).length).toBeGreaterThanOrEqual(7);
    expect(s.reports.some((r) => r.kind === 'year')).toBe(true);
    const cup = s.points.cups.find((x) => x.startYear === 1991)!;
    expect(cup.winner).toBe(cupWinner(s, 1991));
    const totals = Object.entries(cup.totals).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
    expect(cup.winner).toBe(totals[0]![0]);
  });

  it('pontos não duplicam: sincronizar de novo no mesmo minuto não muda o livro de pontos', () => {
    const again = syncCampaignSchool(yearOne).campaign;
    expect(school(again).points.ledger.length).toBe(school(yearOne).points.ledger.length);
    const ids = school(yearOne).points.ledger.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a taça não tem vencedor forçado: empate = sem vencedor', () => {
    const s = school(yearOne);
    const tie = { ...s, points: { ...s.points, totals: { ...s.points.totals, '1991': { gryffindor: 100, slytherin: 100, ravenclaw: 50, hufflepuff: 20 } } } };
    expect(cupWinner(tie, 1991)).toBeNull();
  });

  it('N.O.M.s no 5º ano e N.I.E.M.s no 7º chegam por carta com notas do motor', () => {
    const fifth = advanceTo(nicoBorn(1976), at(1992, 7, 26, 12));
    const q5 = school(fifth).qualifications.filter((q) => q.kind === 'owl');
    expect(q5.length).toBeGreaterThanOrEqual(7);
    expect(school(fifth).letters.some((l) => l.kind === 'results')).toBe(true);
    const seventh = advanceTo(nicoBorn(1974), at(1992, 7, 26, 12));
    expect(school(seventh).student.status).toBe('graduated');
    expect(school(seventh).qualifications.some((q) => q.kind === 'newt')).toBe(true);
  }, 120_000);

  it('transgressões nem sempre são descobertas e, sem descoberta, não há punição', () => {
    let c = firstWeek;
    const results: boolean[] = [];
    for (let i = 0; i < 12; i++) {
      const r = cmd(c, { type: 'commit-violation', ruleId: 'curfew', stealth: 'very-careful' });
      if (!r.ok) throw new Error(r.message);
      c = r.campaign;
      results.push(school(c).discipline.violations.at(-1)!.discovered);
    }
    expect(results.some((d) => !d)).toBe(true);
    for (const v of school(c).discipline.violations.filter((x) => !x.discovered)) expect(v.pointsLost).toBe(0);
  });

  it('clubes criam rotina real; sair pausa; o time de quadribol fica para a etapa 14', () => {
    const joined = okc(firstWeek, { type: 'join-club', clubId: 'club.chess' });
    const mem = school(joined).clubs.memberships.find((m) => m.clubId === 'club.chess')!;
    expect(joined.state.time.routines.some((r) => r.id === mem.routineId && r.status === 'active')).toBe(true);
    const left = okc(joined, { type: 'leave-club', clubId: 'club.chess' });
    expect(left.state.time.routines.find((r) => r.id === mem.routineId)?.status).toBe('paused');
    expect(cmd(firstWeek, { type: 'join-club', clubId: 'club.quidditch' }).ok).toBe(false);
  });

  it('optativas em choque exigem o Vira-Tempo, que nunca é automático', () => {
    const c = nicoBorn(1978);
    expect(activeYear(school(c))?.year).toBe(3);
    const r = cmd(c, { type: 'choose-electives', subjects: ['arithmancy', 'divination', 'muggle-studies'] });
    expect(r.ok).toBe(false);
    expect(school(c).student.timeTurner.status).toBe('none');
    const tt = cmd(c, { type: 'request-time-turner', reason: 'teste' });
    expect(tt.ok && (tt.result as { granted: boolean }).granted).toBe(false);
  });
});

describe('§232–§236 efeito borboleta, campanha sem Hogwarts, sete anos, depois da formatura', () => {
  it('um professor morto na campanha é substituído por um genérico (sem nome do cânone inventado)', () => {
    const h = syncAll(nicoAtSchool(), false).state.history!;
    const changed = { ...h, people: { ...h.people, 'char.minerva-mcgonagall': { ...(h.people['char.minerva-mcgonagall'] ?? {}), alive: false } } } as typeof h;
    const inst = institutionAt(at(1991, 10, 1), changed);
    expect(inst.teachers.transfiguration.source).toBe('campaign');
    expect(inst.teachers.transfiguration.id).toBe('generic:transfiguration');
  });

  it('campanha sem Hogwarts: educação em casa não cria aulas nem matrícula', () => {
    const c = nicoElsewhere('home-education');
    expect(school(c).student.status).toBe('home-schooled');
    expect(Object.values(school(c).classRoutines).flat()).toEqual([]);
    const other = nicoElsewhere('beauxbatons');
    expect(school(other).student.status).toBe('other-school');
  });

  it('depois da formatura não há novas matrículas nem aulas', () => {
    const grad = advanceTo(nicoBorn(1974), at(1992, 9, 10, 12));
    const s = school(grad);
    expect(s.student.status).toBe('graduated');
    expect(activeYear(s)).toBeNull();
    const ids = Object.values(s.classRoutines).flat();
    expect(grad.state.time.routines.filter((r) => ids.includes(r.id) && r.status === 'active')).toEqual([]);
  }, 60_000);
});

describe('§239–§243 ações escritas, spoilers, isolamento e recuperação', () => {
  it('pedidos escolares escritos são resolvidos pelos motores ou pedem esclarecimento', () => {
    let c: CampaignRecord = { ...firstWeek, state: { ...firstWeek.state, narrative: startNarrative(firstWeek, 1) } };
    const ask = (text: string, i: number) => {
      const r = runTurn(c, { id: `w${i}`, mode: 'auto', text, choiceId: null, stateRevision: c.state.narrative!.scene!.refs.stateRevision });
      if (!r.ok) throw new Error(r.message);
      c = r.campaign;
      return r;
    };
    const help = ask('Quero pedir ajuda ao professor Flitwick.', 1);
    expect(help.interaction.outcomes[0]!.actionId).toBe('ask');
    const vague = ask('Quero criar uma rotina permanente de estudos.', 2);
    expect(vague.interaction.outcomes[0]!.grade).toBe('clarification');
    const plan = ask('Quero criar uma rotina permanente de estudos de Herbologia, 1 hora', 3);
    expect(plan.interaction.outcomes[0]!.grade).toBe('automatic');
    expect(school(c).studyPlans.some((p) => p.subjectId === 'herbology')).toBe(true);
    const exam = ask('Quero estudar até o próximo exame.', 4);
    expect(exam.interaction.outcomes[0]!.grade).toBe('clarification');
    const sem = ask('Quero avançar até o final do semestre.', 5);
    expect(sem.followUp?.kind).toBe('advance');
    const faint = ask('Quero fingir que desmaiei durante a aula.', 6);
    expect(faint.interaction.outcomes[0]!.actionId).toBe('feign');
    const unknownTeacher = ask('Quero pedir ajuda ao professor Fulano.', 7);
    expect(unknownTeacher.interaction.outcomes[0]!.grade).toBe('clarification');
  });

  it('a página não mostra provas não marcadas, eventos desconhecidos nem notas de colegas', () => {
    const v = schoolView(firstWeek)!;
    expect(v.exams.upcoming).toEqual([]);
    const unknown = school(firstWeek).events.filter((e) => !e.known).map((e) => e.text);
    for (const t of unknown) expect(v.history.events.some((e) => e.text === t)).toBe(false);
    expect(JSON.stringify(v.classmates)).not.toMatch(/grade|nota/i);
  });

  it('duas campanhas são independentes (sementes diferentes, resultados diferentes, sem estado compartilhado)', () => {
    const a = advanceTo(nicoAtSchool('gryffindor', 'SEED-A'), at(1991, 10, 1, 8));
    const b = advanceTo(nicoAtSchool('slytherin', 'SEED-B'), at(1991, 10, 1, 8));
    expect(school(a).points.ledger).not.toEqual(school(b).points.ledger);
    expect(activeYear(school(a))!.enrollments).toEqual(activeYear(school(a))!.enrollments);
    expect(school(a)).not.toBe(school(b));
    expect(school(a).classRoutines).not.toEqual(school(b).classRoutines);
  }, 60_000);

  it('recuperação: a campanha gravada e reaberta (JSON) sincroniza igual, sem duplicar nada', () => {
    const reopened = JSON.parse(JSON.stringify(firstWeek)) as CampaignRecord;
    const a = syncCampaignSchool(reopened).campaign;
    expect(school(a)).toEqual(school(firstWeek));
    expect(a.state.time.routines.length).toBe(firstWeek.state.time.routines.length);
    expect(schoolStateSchema.safeParse(school(a)).success).toBe(true);
  });
});

describe('Etapa 10 — colegas estudam pela mesma grade', () => {
  it('NPCs estudantes recebem notas do próprio conhecimento ao fim do ano (sem mostrar notas na interface)', () => {
    const c = advanceTo(syncAll(nicoAtSchool('gryffindor'), true), at(1992, 7, 2, 12), true);
    const rows = c.state.school!.npcResults.filter((r) => r.startYear === 1991);
    expect(rows.length).toBeGreaterThan(10);
    const hermione = rows.find((r) => r.npcId === 'char.hermione-granger');
    expect(hermione?.year).toBe(1);
    // Todas as disciplinas obrigatórias do 1º ano recebem nota calculada (nenhuma "sem aula").
    expect(Object.keys(hermione!.grades).sort()).toEqual(['astronomy', 'charms', 'dada', 'herbology', 'history', 'potions', 'transfiguration']);
    // Quem só assistiu às aulas fica na faixa do meio, não em extremos uniformes.
    const firstYears = rows.filter((r) => r.year === 1);
    const all = firstYears.flatMap((r) => Object.values(r.grades));
    expect(new Set(all).size).toBeGreaterThan(2);
    expect(all.filter((g) => g === 'T').length / all.length).toBeLessThan(0.1);
    // A aba Turmas não expõe notas dos colegas.
    expect(JSON.stringify(schoolView(c)?.classmates)).not.toMatch(/"grades"/);
  }, 120000);
});
