/**
 * Pós-build do GitHub Pages: o Pages não conhece as rotas do jogo, então um endereço direto
 * (ex.: /rpg-HP/configuracoes) responderia 404. Copiamos o index.html para 404.html, que o Pages
 * serve nesses casos, e o roteador abre a página certa. `.nojekyll` evita o processamento Jekyll.
 */
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';

const dir = process.argv[2] ?? 'dist';
if (!existsSync(`${dir}/index.html`)) {
  console.error(`pages-postbuild: ${dir}/index.html não existe; rode o build antes.`);
  process.exit(1);
}
copyFileSync(`${dir}/index.html`, `${dir}/404.html`);
writeFileSync(`${dir}/.nojekyll`, '');
console.log(`pages-postbuild: ${dir}/404.html e ${dir}/.nojekyll criados.`);
