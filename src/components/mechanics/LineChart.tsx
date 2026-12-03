import { useId } from 'react';

export interface ChartPoint {
  x: number;
  y: number;
  label: string;
}

/**
 * Gráfico de linha leve em SVG (sem biblioteca). Recebe no máximo algumas centenas de pontos
 * (os dados já chegam agrupados). Uma tabela oculta acompanha para leitores de tela.
 *
 * Os rótulos dos eixos são HTML (não texto SVG) para manterem tamanho legível em qualquer
 * largura de tela; o SVG só desenha linhas, com traço que não escala.
 */
export function LineChart({
  points,
  title,
  yLabel,
  height = 180,
  format,
}: {
  points: readonly ChartPoint[];
  title: string;
  yLabel: string;
  height?: number;
  /** Formato dos valores (eixo e tabela acessível). Padrão: eixo em inteiros; tabela com o valor exato. */
  format?: (v: number) => string;
}) {
  const id = useId();
  if (points.length === 0) return <p className="text-sm text-ink-muted">Sem dados.</p>;
  const W = 1000;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs, xMin + 1);
  const yMax = Math.max(...ys, 1);
  const fx = (x: number) => (x - xMin) / (xMax - xMin);
  const fy = (y: number) => 1 - y / yMax;
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${(fx(p.x) * W).toFixed(1)},${(fy(p.y) * height).toFixed(1)}`).join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const ticks = [1, 0.5, 0].map((t) => t * yMax);
  const fmt = format ?? ((v: number) => Math.round(v).toLocaleString('pt-BR'));
  const cell = format ?? ((v: number) => String(v));
  return (
    <figure className="min-w-0">
      <div className="flex min-w-0 gap-2">
        <div aria-hidden className="flex shrink-0 flex-col justify-between text-right text-xs tabular-nums text-ink-muted" style={{ height }}>
          {ticks.map((t) => <span key={t} className="leading-none">{fmt(t)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height }}>
          <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" role="img" aria-labelledby={`${id}-t`} className="absolute inset-0 size-full overflow-visible">
            <title id={`${id}-t`}>{title}</title>
            {ticks.map((t) => (
              <line key={t} x1={0} x2={W} y1={fy(t) * height} y2={fy(t) * height} className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={d} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {points.length <= 40 && points.map((p) => (
            <span key={p.x} aria-hidden className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${fx(p.x) * 100}%`, top: `${fy(p.y) * 100}%` }} />
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-1 flex justify-between gap-2 pl-8 text-xs text-ink-muted">
        <span>{first?.label}</span>
        {last && last !== first && <span>{last.label}</span>}
      </div>
      <figcaption className="mt-1 text-xs text-ink-muted">{yLabel}</figcaption>
      <table className="ww-sr-only">
        <caption>{title}</caption>
        <tbody>
          {points.filter((_, i) => i % Math.max(1, Math.ceil(points.length / 30)) === 0 || i === points.length - 1).map((p) => (
            <tr key={p.x}><th scope="row">{p.label}</th><td>{cell(p.y)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
