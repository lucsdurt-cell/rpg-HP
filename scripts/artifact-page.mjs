// Gera dist-artifact/page.html: conteúdo do <head>/<body> do build, sem o esqueleto
// HTML (a hospedagem de páginas do claude.ai adiciona o seu próprio).
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist-artifact/index.html', 'utf8');
const tags = [...html.matchAll(/<(script|link)\b[^>]*(src|href)="\.\/assets\/[^"]+"[^>]*>(<\/script>)?/g)].map((m) => m[0]);
const page = `<title>Wizarding World RPG</title>
<meta name="description" content="Simulador de vida bruxa — projeto de fã, sem fins comerciais." />
${tags.join('\n')}
<div id="root"></div>
`;
writeFileSync('dist-artifact/page.html', page);
console.log(`page.html gerado com ${tags.length} referências de assets`);
