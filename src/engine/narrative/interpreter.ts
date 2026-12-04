/**
 * ActionInterpreter LOCAL (etapa 6, §33–§41, §92–§93, §101). Puro e determinístico.
 *
 * Interpreta português em linguagem natural por regras: preserva o texto original e as falas entre
 * aspas, separa ações compostas e condicionais, identifica alvos presentes, converte resultados
 * declarados em objetivos pretendidos e separa instruções ao mestre. NUNCA "melhora" a intenção:
 * uma piada continua piada, uma provocação continua provocação (§34). Quando não há confiança
 * suficiente, pede reformulação em vez de inventar (§101).
 */
import { normalizeText } from '@/engine/memory/normalize';
import { findAction } from '@/data/narrative/actionCatalog';
import { ActionTiming } from '@/data/rules/narrativeRules';
import type { InputMode, IntentStep, ParsedIntent, ScenePerson } from '@/services/validation/narrativeSchemas';

export interface InterpretContext {
  present: ScenePerson[];
  /** Hora do dia do relógio do mundo (0–1439), para "até o jantar". */
  minuteOfDay: number;
  /** Existe um resultado anterior (para "você está errado" poder ser correção). */
  hasLastOutcome: boolean;
}

interface Rule {
  action: string;
  re: RegExp;
}

/** Regras em ordem de especificidade (a primeira que casar vence). Texto já normalizado. */
const RULES: Rule[] = [
  { action: 'declare-reality', re: /\bdeclaro que (eu )?(sou|tenho|todos|ninguem)\b|\btodos (me obedecem|se curvam)\b|\bsou (o|a) (bruxa?|mais poderos\w*) (mais poderos\w* )?do mundo\b|\b(aparece|surge|materializ\w*|crio do nada)\b.*\b(na minha mao|do nada|magicamente)\b|\beu (ja )?(tenho|possuo) (uma?|o|a) .*(lendari|invencivel|infinit)|\b(meu|minha) (rank|atributo|forca|poder|nivel)\b.*\b(vira|passa a ser|agora e|e) (ex|maximo|infinit|\d+)/ },
  { action: 'routine-status', re: /\b(paus\w*|retom\w*|suspend\w*)\b.*\brotina\b/ },
  { action: 'project-status', re: /\b(paus\w*|retom\w*)\b.*\bprojeto\b/ },
  { action: 'quidditch', re: /\bquadribol\b/ },
  { action: 'duel', re: /\b(duel\w*|lut[ao]\w*|briga\w*|ataco|atacar|soco|socar)\b/ },
  { action: 'transform', re: /\b(animag\w*|me transformo|transformar-me|metamorfomag\w*)\b/ },
  { action: 'brew', re: /\b(poc(ao|oes)|alquimi\w*|caldeirao fervendo)\b/ },
  { action: 'cast-spell', re: /\b(feitic\w*|encantament\w*|conjur\w*|lanco um|aponto a varinha|varinha e digo|tento fazer magia|faco magia)\b/ },
  { action: 'trade', re: /\b(compr[oa]r?|vend[oe]r?|pago|pagar)\b/ },
  { action: 'promise', re: /\b(prometo|prometer|juro que)\b/ },
  { action: 'write-note', re: /\b(anoto|anotar|escrevo no diario|escrever no diario|registro no diario)\b/ },
  { action: 'project-work', re: /\btrabalh\w* (no|em|n[oa]) (meu )?projeto\b/ },
  { action: 'query', re: /\b(mostr\w*|consult\w*|ver|veja|quais sao|como esta|como estao)\b.*\b(atributos?|agenda|projetos?|rotinas?|energia|fadiga|ficha)\b/ },
  { action: 'advance-time', re: /\b(pul\w*|avanc\w*|pass\w*|resum\w* o restante|adiant\w*|salt\w*)\b.*\b(amanha|dia|dias|semana|semanas|mes|meses|ano|anos|horas?|decadas?|ferias|semestre|periodo|ano letivo|fim de semana|final de semana|proxima aula|proxima refeicao)\b/ },
  { action: 'sleep', re: /\b(durmo|dormir|vou dormir|cochil\w*|deito para dormir)\b/ },
  { action: 'eat', re: /\b(como|comer|almoc\w*|janto|jantar|tomo cafe|lanch\w*)\b(?!.*\bse\b)/ },
  { action: 'review', re: /\b(revis\w*)\b/ },
  { action: 'study', re: /\b(estud\w*)\b/ },
  { action: 'meditate', re: /\b(medit\w*)\b/ },
  { action: 'practice', re: /\b(exercit\w*|exercicios|treino fisico|corro pelo|malho|flexoes)\b/ },
  { action: 'read', re: /\b(leio|ler|lendo)\b/ },
  { action: 'rest', re: /\b(descans\w*|relax\w*)\b/ },
  { action: 'walk', re: /\b(caminh\w*|passei\w*|dar uma volta)\b/ },
  { action: 'flee', re: /\b(fujo|fugir|saio correndo|corro para longe)\b/ },
  { action: 'leave', re: /\b(vou embora|ir embora|saio|sair da|me retiro|retirar-me|deixo o lugar|abandono a conversa)\b/ },
  { action: 'move', re: /\b(vou|volto|ir|sigo|caminho) (ate|para|pra|ao|a|à)\b/ },
  { action: 'sneak', re: /\b(discretamente|escondid\w*|sem ser vist\w*|na ponta dos pes|espi[oa]r?)\b/ },
  { action: 'investigate', re: /\b(investig\w*|procur\w* pistas|examin\w*|vasculh\w*|pesquis\w*)\b/ },
  { action: 'observe', re: /\b(observ\w*|olho (ao|em) (redor|volta)|presto atencao|reparo|analiso)\b/ },
  { action: 'feign', re: /\b(finjo|fingir|fingindo|simulo)\b/ },
  { action: 'deceive', re: /\b(minto|mentir|invent\w* (uma )?(desculpa|historia|resposta)|engan\w*)\b/ },
  { action: 'joke', re: /\b(piada|brincadeira|brinco|zo[oa]\w*|sarcas\w*|ironi\w*|imit\w*|trocadilho|graca)\b/ },
  { action: 'provoke', re: /\b(provoc\w*|insult\w*|debocho|zombo|xingo|caçoo|cacoo)\b/ },
  { action: 'challenge', re: /\b(desafi\w*)\b/ },
  { action: 'negotiate', re: /\b(negoci\w*|proponho|propor|pechinch\w*|ofereco um acordo|faco uma proposta)\b/ },
  { action: 'persuade', re: /\b(convenc\w*|persuad\w*|tento fazer com que|peco que|peco para)\b/ },
  { action: 'apologize', re: /\b(desculp\w*|perdao)\b/ },
  { action: 'refuse', re: /\b(recuso|recusar|nao aceito|digo que nao)\b/ },
  { action: 'accept', re: /\b(aceito|aceitar|concordo)\b/ },
  { action: 'help', re: /\b(ajud\w*)\b/ },
  { action: 'change-subject', re: /\b(mudo de assunto|mudar de assunto|troco de assunto)\b/ },
  { action: 'stay-silent', re: /\b(fico em silencio|fico calad\w*|nao digo nada|permaneco em silencio|silencio)\b/ },
  { action: 'ignore', re: /\b(ignor\w*|finjo que nao ouvi)\b/ },
  { action: 'wait', re: /\b(espero|esperar|aguardo|aguardar)\b/ },
  { action: 'continue-activity', re: /\b(continuo (o que|estudando|trabalhando|lendo)|sigo (com|fazendo))\b/ },
  { action: 'perform', re: /\b(danc\w*|reverencia|canto|cantar|plantar bananeira|converso com (a|o) (cadeira|mesa|parede|livro|vassoura|objeto|copo|janela))\b/ },
  { action: 'ask', re: /\?\s*$|\b(pergunt\w*|questiono)\b/ },
  { action: 'say', re: /\b(digo|falo|respondo|comento|grito|sussurro|converso|conversar|cumprimento|me apresento|apresentar-me|conto)\b/ },
  { action: 'interact-object', re: /\b(abro|pego|mexo|toco|seguro|guardo|leio a carta)\b/ },
];

const NOTHING = /^(nada|nao faco nada|eu nao faco nada|fico parad\w*)\.?$/;

/** Instruções ao mestre (§92): nunca viram fala do protagonista. */
const MASTER_RULES: { kind: NonNullable<ParsedIntent['masterRequest']>['kind']; re: RegExp; patch?: Record<string, unknown> }[] = [
  { kind: 'prefs', re: /\b(narrativa|textos?|respostas?) mais curt/, patch: { length: 'brief' } },
  { kind: 'prefs', re: /\b(narrativa|textos?|respostas?) mais (long|detalhad)/, patch: { length: 'detailed' } },
  { kind: 'prefs', re: /\bmais (opcoes|escolhas)\b.*\b(engracad|humor)/, patch: { humor: 'frequent' } },
  { kind: 'prefs', re: /\bmenos (humor|piadas)\b/, patch: { humor: 'rare' } },
  { kind: 'prefs', re: /\bmais (opcoes|escolhas)\b/, patch: { choiceMode: 'wide' } },
  { kind: 'prefs', re: /\bmenos (opcoes|escolhas)\b/, patch: { choiceMode: 'compact' } },
  { kind: 'prefs', re: /\bmais dialogos\b/, patch: { dialogues: 'many' } },
  { kind: 'prefs', re: /\bmenos dialogos\b/, patch: { dialogues: 'few' } },
  { kind: 'prefs', re: /\b(ritmo mais rapido|acelerar o ritmo)\b/, patch: { pace: 'fast' } },
  { kind: 'prefs', re: /\b(ritmo mais lento|desacelerar)\b/, patch: { pace: 'slow' } },
  { kind: 'prefs', re: /\b(primeira pessoa)\b/, patch: { perspective: 'first' } },
  { kind: 'prefs', re: /\b(terceira pessoa)\b/, patch: { perspective: 'third' } },
  { kind: 'prefs', re: /\b(segunda pessoa)\b/, patch: { perspective: 'second' } },
  { kind: 'show-attributes', re: /\b(mostr\w*|ver|quais sao) (os )?(meus )?atributos\b/ },
  { kind: 'summarize-chapter', re: /\bresum\w* (o )?capitulo\b/ },
  { kind: 'explain-last', re: /\b(explique|explica|por que) (a acao )?(falhou|deu errado|nao funcionou)\b/ },
  { kind: 'other-options', re: /\b(outras opcoes|mostrar outras|novas opcoes|mais sugestoes)\b/ },
  { kind: 'correction', re: /\b(voce confundiu|eu nao disse isso|nao foi isso que eu|esse projeto foi abandonado|aconteceu em outra data|isso esta errado)\b/ },
];

const QUOTE_RE = /["“”«»]([^"“”«»]{1,1000})["“”«»]/;

function quoteOf(original: string): string {
  const m = QUOTE_RE.exec(original);
  return m?.[1]?.trim() ?? '';
}

const NUM_WORDS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, dez: 10, meia: 0.5 };

/** Duração pedida em minutos ("duas horas", "30 minutos", "até o jantar"). `null` = padrão da ação. */
export function parseMinutes(n: string, minuteOfDay: number): number | null {
  const m = /\b(\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|dez|meia) ?(horas?|h|minutos?|min)\b/.exec(n);
  if (m) {
    const v = /^\d/.test(m[1] as string) ? Number(m[1]) : (NUM_WORDS[m[1] as string] ?? 1);
    const minutes = (m[2] as string).startsWith('h') ? v * 60 : v;
    return Math.max(ActionTiming.minimumMinutes, Math.min(ActionTiming.maxCustomMinutes, Math.round(minutes)));
  }
  const until: [RegExp, number][] = [[/ate o (cafe da manha)/, 7 * 60], [/ate o almoco/, 12 * 60], [/ate (o fim da tarde|o lanche)/, 17 * 60], [/ate o jantar/, 19 * 60], [/ate (a noite|anoitecer)/, 20 * 60], [/ate (tarde da noite|meia-noite)/, 24 * 60]];
  for (const [re, at] of until) if (re.test(n)) return at > minuteOfDay ? Math.max(ActionTiming.minimumMinutes, at - minuteOfDay) : null;
  return null;
}

/** Pessoas citadas pelo nome ou papel (só entre as presentes). */
function mentioned(n: string, present: ScenePerson[]): ScenePerson[] {
  return present.filter((p) => {
    const names = normalizeText(p.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    const role = normalizeText(p.role);
    return names.some((w) => new RegExp(`\\b${w}\\b`).test(n)) || (role.length >= 3 && new RegExp(`\\b${role}\\b`).test(n));
  });
}

/** Nome próprio citado que NÃO está presente ("conversar com Hermione"). Não inventa a pessoa. */
function absentName(original: string, present: ScenePerson[]): string {
  const m = /\b(?:com|para|a|ao|à|desafio|convencer|provoco|pergunto a|pergunto para)\s+([A-ZÁÉÍÓÚÂÊÔÃÕ][\p{L}'-]+)/u.exec(original);
  if (!m) return '';
  const name = m[1] as string;
  const n = normalizeText(name);
  if (present.some((p) => normalizeText(p.name).includes(n))) return '';
  if (['Eu', 'Ele', 'Ela', 'Você', 'Voce'].includes(name)) return '';
  return name;
}

const PRONOUN_TARGET = /\b(com ele|com ela|para ele|para ela|a ele|a ela|dele|dela|o provoco|a provoco|lhe)\b/;

const DECLARED = /\b(e (ele |ela |eles |elas )(concorda\w*|aceita\w*|cede\w*|obedece\w*|acredita\w*|me deixa\w*)\b.*|e (o |a )?(derroto|venco|convenco|consigo|ganho|vencer|derrotar|derrotalo|derrota-lo|derrotala)\b.*|(foi convencid\w*|me deu acesso|concordou comigo|aceitou na hora|ficou impressionad\w*).*)$/;

const SPLIT_RE = /\s*(?:,?\s+e depois\s+|,?\s+depois disso\s+|;\s*depois\s+|,\s*depois\s+|\s+em seguida\s+|,?\s+e entao\s+|\.\s+)/;

function clauseStep(original: string, ctx: InterpretContext): { step: IntentStep; confidence: number; clarification: string; declared: string } {
  let n = normalizeText(original).trim();
  let declared = '';
  const dm = DECLARED.exec(n);
  if (dm && dm.index > 0) {
    declared = original.slice(dm.index).trim();
    n = n.slice(0, dm.index).trim();
  }
  const quote = quoteOf(original);
  const nNoQuote = quote ? n.replace(QUOTE_RE, ' ').replace(/["“”«»][^"“”«»]*["“”«»]/g, ' ') : n;
  let action = NOTHING.test(nNoQuote.trim()) ? 'stay-silent' : (RULES.find((r) => r.re.test(nNoQuote))?.action ?? '');
  let confidence = action ? 0.85 : 0;
  if (!action && quote) {
    action = 'say';
    confidence = 0.9;
  }
  // Ação em 1ª pessoa sem regra específica: tentativa narrada (absurdo ≠ impossível, §24).
  if (!action && /^(eu )?[a-z]+o\b/.test(nNoQuote) && nNoQuote.split(/\s+/).length >= 2) {
    action = 'improvise';
    confidence = 0.55;
  }
  const people = mentioned(n, ctx.present);
  const absent = absentName(original, ctx.present);
  const def = action ? findAction(action) : undefined;
  let targetIds = people.map((p) => p.id).slice(0, 6);
  let clarification = '';
  if (def?.needsTarget && targetIds.length === 0 && !absent) {
    const others = ctx.present;
    if (others.length === 1) targetIds = [others[0]!.id];
    else if (others.length > 1 && PRONOUN_TARGET.test(n)) clarification = `Com quem? Presentes: ${others.map((p) => p.name).join(', ')}.`;
    else if (others.length > 1) targetIds = [others[0]!.id];
  }
  const tags = def ? [...def.tags] : [];
  if (/\b(sarcas|ironi)/.test(n) && !tags.includes('humorous')) tags.push('humorous');
  if (/\b(grito|xingo|insult)/.test(n) && !tags.includes('aggressive')) tags.push('aggressive');
  const step: IntentStep = {
    actionId: action || 'improvise',
    approach: def?.approach ?? 'experiment',
    text: original.trim().slice(0, 1000),
    targetIds,
    quote: quote.slice(0, 1000),
    minutes: parseMinutes(n, ctx.minuteOfDay),
    tags: tags.slice(0, 6),
    condition: absent ? { kind: 'person-present', personId: null, personName: absent, negate: false } : null,
    otherwise: false,
  };
  return { step, confidence, clarification, declared };
}

function masterRequest(n: string): ParsedIntent['masterRequest'] {
  for (const r of MASTER_RULES) if (r.re.test(n)) return { kind: r.kind, patch: r.patch ?? {}, text: n.slice(0, 400) };
  return null;
}

function empty(mode: ParsedIntent['mode'], interpreter: ParsedIntent['interpreter'] = 'local'): ParsedIntent {
  return { mode, steps: [], declaredOutcome: '', masterRequest: null, clarification: '', confidence: 0, interpreter };
}

/** Interpreta o texto do jogador. Nunca lança; texto inválido vira pedido de esclarecimento. */
export function interpretLocal(raw: string, mode: InputMode, ctx: InterpretContext): ParsedIntent {
  const original = raw.trim().slice(0, 1000);
  const n = normalizeText(original);
  // Diálogo explícito: o texto inteiro é fala literal (§35).
  if (mode === 'dialogue') {
    const people = mentioned(n, ctx.present);
    const q = quoteOf(original) || original;
    return { ...empty('dialogue'), steps: [{ actionId: /\?\s*$/.test(original) ? 'ask' : 'say', approach: 'talk', text: original, targetIds: (people.length ? people : ctx.present.slice(0, 1)).map((p) => p.id), quote: q, minutes: null, tags: [], condition: null, otherwise: false }], confidence: 1 };
  }
  const meta = masterRequest(n);
  if (mode === 'master' || (mode === 'auto' && meta && !/^["“«]/.test(original))) {
    // "Você está errado." pode ser fala ou correção (§93): pergunta só quando os dois fazem sentido.
    return { ...empty('master'), masterRequest: meta ?? { kind: 'unknown', patch: {}, text: n.slice(0, 400) }, confidence: meta ? 0.9 : 0.3 };
  }
  if (mode === 'auto' && /^(voce esta errad\w*|voce errou)[.!]?$/.test(n) && ctx.hasLastOutcome && ctx.present.length > 0)
    return { ...empty('action'), clarification: 'É uma fala para alguém da cena ou uma correção ao mestre? Escolha o modo "Diálogo" ou "Instrução ao mestre" e envie de novo.' };

  // Condicional: "Se X estiver disponível, A. Caso contrário, B." (§38)
  const cond = /^se (.+?)(?: estiver| estiverem| for| puder)? (?:dispon[ií]vel|dispon[ií]veis|aqui|presente|livre)?,\s*(.+?)(?:[.;]?\s*(?:caso contr[aá]rio|sen[aã]o|se n[aã]o),?\s*(.+))?$/i.exec(original);
  if (cond && /^se\b/.test(n)) {
    const who = cond[1] ?? '';
    const ifText = cond[2] ?? '';
    const elseText = cond[3] ?? '';
    const wn = normalizeText(who);
    const person = ctx.present.find((p) => normalizeText(p.name).split(/\s+/).some((w) => w.length >= 3 && wn.includes(w))) ?? null;
    const a = clauseStep(ifText, ctx);
    const condition = { kind: 'person-available' as const, personId: person?.id ?? null, personName: who.replace(/^(o|a)\s+/i, '').trim().slice(0, 120), negate: false };
    const steps: IntentStep[] = [{ ...a.step, condition, targetIds: person ? [person.id] : a.step.targetIds }];
    if (elseText) {
      const b = clauseStep(elseText, ctx);
      steps.push({ ...b.step, condition, otherwise: true });
    }
    return { ...empty('action'), steps, confidence: Math.min(a.confidence || 0.5, 0.9), clarification: a.clarification };
  }

  const clauses = original.split(SPLIT_RE).map((c) => c.trim()).filter((c) => c.length > 0).slice(0, 6);
  const results = clauses.map((c) => clauseStep(c, ctx));
  const steps = results.filter((r) => r.confidence > 0).map((r) => r.step);
  const declared = results.map((r) => r.declared).filter(Boolean).join(' ');
  const clarification = results.find((r) => r.clarification)?.clarification ?? '';
  const known = results.filter((r) => r.confidence > 0).length;
  if (steps.length === 0)
    return {
      ...empty('action'),
      clarification: 'Não consegui interpretar esta ação com segurança no modo local. O texto foi preservado: reformule com um verbo de ação (por exemplo "observo a sala", "pergunto à professora…", "estudo por duas horas") ou use uma das escolhas.',
    };
  return { ...empty('action'), steps, declaredOutcome: declared.slice(0, 400), clarification, confidence: (known / results.length) * Math.min(...results.filter((r) => r.confidence > 0).map((r) => r.confidence)) };
}
