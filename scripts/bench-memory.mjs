// Medições reais da persistência e da memória (etapa 5): `npm run bench:memory [-- ids...]`.
// Empacota src/bench/memoryBenchmark.ts com o esbuild e executa no Node com fake-indexeddb
// (IndexedDB em memória). Números de Node NÃO equivalem aos de um navegador; registre-os em
// docs/TESTS.md com data, ambiente e esta limitação.
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const outDir = join('node_modules', '.tmp');
mkdirSync(outDir, { recursive: true });
const outfile = join(outDir, 'bench-memory.mjs');
await build({
  entryPoints: ['src/bench/memoryBenchmark.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile,
  tsconfig: 'tsconfig.app.json',
  external: ['fake-indexeddb'],
  logLevel: 'warning',
});
const { runMemoryBenchmarks } = await import(pathToFileURL(join(process.cwd(), outfile)).href);
const only = process.argv.slice(2);
const f = (n) => (n === null ? '—' : n.toLocaleString('pt-BR'));
console.log(`Node ${process.version} · ${os.cpus()[0]?.model ?? 'CPU desconhecida'} · ${os.cpus().length} núcleos · fake-indexeddb (em memória)`);
console.log('');
console.log('| Cenário | Registros | Gravar dados (ms) | Carregar (ms) | Salvar (ms) | Pesquisa (ms) | Contexto (ms) | Checkpoint (ms) | Exportar (ms) | Importar (ms) | Exportado (KB) | Guardado (KB) | Heap Δ (MB) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
await runMemoryBenchmarks(() => performance.now(), only, (r) =>
  console.log(`| ${r.label} | ${f(r.entries)} | ${f(r.seedMs)} | ${f(r.loadMs)} | ${f(r.saveMs)} | ${f(r.searchMs)} | ${f(r.contextMs)} | ${f(r.checkpointMs)} | ${f(r.exportMs)} | ${f(r.importMs)} | ${f(r.exportKB)} | ${f(r.storedKB)} | ${f(r.heapMB)} |`),
);
rmSync(outfile, { force: true });
console.log('');
console.log(`Pico de memória residente do processo: ${Math.round(process.resourceUsage().maxRSS / 1024)} MB (inclui o Node e o banco em memória).`);
