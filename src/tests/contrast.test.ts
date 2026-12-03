/**
 * Contrato de contraste do sistema de cores (WCAG 2.2 AA), calculado direto de tokens.css.
 * Garante que todo papel de TEXTO funcione sobre todo FUNDO do jogo, em todos os temas e no
 * modo de alto contraste. Teste puro (sem navegador): roda junto com `npm run test`.
 * A auditoria da interface renderizada fica em scripts/contrast-audit.cjs.
 */
import { describe, expect, it } from 'vitest';

// Lê o arquivo-fonte (o Vitest esvazia importações de CSS). Módulo nativo do Node via
// getBuiltinModule para não exigir os tipos do Node no projeto do navegador.
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): { readFileSync(p: string, enc: 'utf8'): string } } }).process;
const tokensCss = nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/styles/tokens.css`, 'utf8');
const css = tokensCss.replace(/\/\*[\s\S]*?\*\//g, '');

function block(selector: string): Record<string, string> {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error(`bloco ausente: ${selector}`);
  const body = css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

const THEMES = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'] as const;
const base = block(':root');
const high = block(":root[data-contrast='high']");

function tokens(theme: string | null, highContrast: boolean) {
  const t = { ...base, ...(theme ? block(`:root[data-ww-theme='${theme}']`) : {}), ...(highContrast ? high : {}) };
  const get = (name: string, depth = 0): string => {
    const v = t[name];
    if (!v) throw new Error(`token ausente: ${name}`);
    const ref = v.match(/^var\((--[\w-]+)\)$/);
    return ref && depth < 10 ? get(ref[1]!, depth + 1) : v;
  };
  return get;
}

type RGB = [number, number, number];
const rgb = (hex: string): RGB => {
  const h = hex.replace('#', '');
  expect(h, `cor deve ser hexadecimal: ${hex}`).toMatch(/^[0-9a-f]{6}$/i);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
};
const mix = (top: RGB, a: number, under: RGB): RGB => top.map((v, i) => v * a + under[i]! * (1 - a)) as RGB;
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: RGB, b: RGB) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const TEXT_ROLES = ['--ww-text', '--ww-text-secondary', '--ww-text-muted', '--ww-text-disabled', '--ww-placeholder', '--ww-heading', '--ww-accent', '--ww-accent-strong', '--ww-danger', '--ww-warning', '--ww-success', '--ww-info', '--ww-arcane'];
/** Papéis usados dentro de itens selecionados (bg-accent/15: abas, escolhas, chips). */
const SELECTED_ROLES = ['--ww-text', '--ww-text-secondary', '--ww-text-muted', '--ww-heading', '--ww-accent-strong'];
const SURFACES = ['--ww-bg', '--ww-bg-secondary', '--ww-surface', '--ww-surface-raised'];

describe.each([
  ...[null, ...THEMES].map((t) => [t ?? 'arcane', t, false] as const),
  ...[null, ...THEMES].map((t) => [`${t ?? 'arcane'} + alto contraste`, t, true] as const),
])('tema %s', (_name, theme, hc) => {
  const get = tokens(theme, hc);
  const c = (n: string) => rgb(get(n));

  it('todo papel de texto tem ≥ 4,5:1 sobre todo fundo (inclusive superfícies tingidas pela cor de destaque)', () => {
    const fails: string[] = [];
    for (const s of SURFACES) {
      const tinted = mix(c('--ww-accent'), 0.15, c(s)); // estados selecionados (bg-accent/15)
      for (const role of TEXT_ROLES) {
        const bgs: Array<readonly [string, RGB]> = [[s, c(s)]];
        if (SELECTED_ROLES.includes(role)) bgs.push([`${s}+accent/15`, tinted]);
        for (const [label, bg] of bgs) {
          const r = ratio(c(role), bg);
          if (r < 4.5) fails.push(`${role} sobre ${label}: ${r.toFixed(2)}`);
        }
      }
    }
    expect(fails).toEqual([]);
  });

  it('texto sobre fundo de destaque preenchido (botão principal) tem ≥ 4,5:1 em repouso e hover', () => {
    expect(ratio(c('--ww-on-accent'), c('--ww-accent-fill'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c('--ww-on-accent'), c('--ww-accent-fill-hover'))).toBeGreaterThanOrEqual(4.5);
  });

  it('bordas de controles, foco e cor de destaque são perceptíveis (≥ 3:1)', () => {
    for (const s of SURFACES) {
      expect(ratio(c('--ww-border-control'), c(s)), `borda de controle sobre ${s}`).toBeGreaterThanOrEqual(3);
      expect(ratio(c('--ww-focus'), c(s)), `foco sobre ${s}`).toBeGreaterThanOrEqual(3);
      expect(ratio(c('--ww-accent'), c(s)), `destaque sobre ${s}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('desabilitado continua legível com a opacidade padrão', () => {
    const op = Number(get('--ww-disabled-opacity'));
    expect(op).toBeGreaterThanOrEqual(0.6);
    for (const s of SURFACES) {
      const bg = c(s);
      expect(ratio(mix(c('--ww-text'), op, bg), bg), `texto desabilitado sobre ${s}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('hierarquia preservada: principal > secundário > auxiliar em luminância', () => {
    expect(lum(c('--ww-text'))).toBeGreaterThan(lum(c('--ww-text-secondary')));
    expect(lum(c('--ww-text-secondary'))).toBeGreaterThanOrEqual(lum(c('--ww-text-muted')));
  });
});
