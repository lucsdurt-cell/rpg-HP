// Gera dist-artifact/page.html: conteúdo do <head>/<body> do build, sem o esqueleto
// HTML (a hospedagem de páginas do claude.ai adiciona o seu próprio).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist-artifact/index.html', 'utf8');
const tags = [...html.matchAll(/<(script|link)\b[^>]*(src|href)="\.\/assets\/[^"]+"[^>]*>(<\/script>)?/g)].map((m) => m[0]);
const page = `<title>Wizarding World RPG</title>
<meta name="description" content="Simulador de vida bruxa — projeto de fã, sem fins comerciais." />
${tags.join('\n')}
<div id="root"></div>
`;
writeFileSync('dist-artifact/page.html', page);
console.log(`page.html gerado com ${tags.length} referências de assets`);

// A hospedagem recusa arquivos com U+FFFD literal. No código gerado (WebLLM) ele só aparece dentro
// de literais de texto, onde o escape \uFFFD é equivalente.
for (const f of readdirSync('dist-artifact/assets')) {
  if (!f.endsWith('.js')) continue;
  const path = `dist-artifact/assets/${f}`;
  const src = readFileSync(path, 'utf8');
  if (src.includes('\uFFFD')) {
    writeFileSync(path, src.replaceAll('\uFFFD', '\\uFFFD'));
    console.log(`U+FFFD escapado em ${f}`);
  }
}
