// Medições reais do sistema temporal (etapa 4): `npm run bench:time [-- ids...]`.
// Empacota src/bench/timeBenchmark.ts com o esbuild (já presente via Vite) e executa no Node.
// Os números variam com a máquina; registre-os em docs/TESTS.md com a data e o ambiente.
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const outDir = join('node_modules', '.tmp');
mkdirSync(outDir, { recursive: true });
const outfile = join(outDir, 'bench-time.mjs');
await build({
  entryPoints: ['src/bench/timeBenchmark.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile,
  tsconfig: 'tsconfig.app.json',
  logLevel: 'warning',
});
const { runTimeBenchmarks, runOperationBenchmarks } = await import(pathToFileURL(join(process.cwd(), outfile)).href);
const only = process.argv.slice(2);
const rows = runTimeBenchmarks(() => performance.now(), only);
const ops = runOperationBenchmarks(() => performance.now(), only);
rmSync(outfile, { force: true });

console.log(`Node ${process.version} · ${os.cpus()[0]?.model ?? 'CPU desconhecida'} · ${os.cpus().length} núcleos`);
console.log('');
console.log('| Caso | Mediana (ms) | Execuções | Blocos | Semanas agrupadas | Estado temporal (KB) |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.label} | ${r.ms.toLocaleString('pt-BR')} | ${r.runs} | ${r.blocks} | ${r.batchedWeeks} | ${r.stateKB.toLocaleString('pt-BR')} |`);
if (ops.length) {
  console.log('');
  console.log('| Operação | Mediana (ms) | Execuções | Quantidades |');
  console.log('|---|---:|---:|---|');
  for (const r of ops) console.log(`| ${r.label} | ${r.ms.toLocaleString('pt-BR')} | ${r.runs} | ${r.detail} |`);
}
// Memória: pico de memória residente do processo Node durante toda a medição (inclui o próprio Node).
console.log('');
console.log(`Pico de memória residente do processo: ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`);
