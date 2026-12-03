/**
 * Caminho-base das rotas na versão independente: "/" localmente, "/rpg-HP" no GitHub Pages.
 * Vem de `import.meta.env.BASE_URL`, definido pelo `--base` do Vite. Caminhos relativos ("./",
 * usados no build do artifact, que tem rotas em memória) resultam em "/".
 */
export function routerBasename(baseUrl: string | undefined): string {
  if (!baseUrl || !baseUrl.startsWith('/')) return '/';
  const trimmed = baseUrl.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}
