# Executar o RPG fora do Claude (versão independente)

O WebLLM baixa o modelo (por exemplo `Qwen3-4B-q4f16_1-MLC`, ≈ 2,3 GB) direto do Hugging Face e a
biblioteca WebGPU do GitHub. Isso **não funciona dentro da visualização do Claude** e funciona na
versão independente: no seu computador ou publicada no GitHub Pages. Nenhuma das duas usa API paga
ou tem cota.

## De quem é a política de segurança (CSP)

- A visualização do Claude abre o jogo em `*.frame.claudeusercontent.com` com a política
  `connect-src 'self' blob: https://fonts.googleapis.com https://fonts.gstatic.com`. Ela é
  **definida pelo Claude**, não pelo RPG, e bloqueia `huggingface.co` e `raw.githubusercontent.com`.
  O RPG não tenta contorná-la: detecta o ambiente e mostra o aviso "Download de modelos só na versão
  independente" no gerenciador de modelos.
- O RPG **não define nenhuma CSP própria** (nem em `index.html`, nem no Vite, nem no servidor).
  Por isso a versão independente não precisa liberar nada. Se um dia uma CSP for adicionada (por
  exemplo num servidor próprio), libere só estas origens em `connect-src`:
  - `https://huggingface.co` (manifesto, configuração, tokenizador e pesos);
  - os destinos de redirecionamento dos pesos do Hugging Face: `https://cdn-lfs.hf.co`,
    `https://cdn-lfs-us-1.hf.co` e `https://cas-bridge.xethub.hf.co` (conferir no DevTools, aba Rede,
    porque o Hugging Face muda esses domínios);
  - `https://raw.githubusercontent.com` (biblioteca WebGPU `.wasm` do modelo).
  E em `worker-src`: `'self'` (worker de inferência em `assets/webllm.worker-*.js`).

## Opção 1: no seu computador (Windows + Chrome)

Faça uma vez:

1. Instale o **Node.js LTS** (versão 22 ou mais nova) em https://nodejs.org. Aceite as opções padrão.
2. Baixe o código: no GitHub, abra o repositório `lucsdurt-cell/rpg-HP`, escolha o branch
   `claude/project-thread-qqlrud` (até ele ser mesclado; depois, `main`), clique em **Code →
   Download ZIP** e extraia numa pasta, por exemplo `C:\Jogos\rpg-HP`.
   (Com Git: `git clone -b claude/project-thread-qqlrud https://github.com/lucsdurt-cell/rpg-HP.git`.)

Para jogar:

3. Na pasta extraída, dê dois cliques em **`INICIAR-RPG.bat`**. Na primeira vez ele roda
   `npm install` (alguns minutos). Depois abre o jogo em **http://localhost:5173** no navegador padrão.
   - Sem o arquivo `.bat`: abra o Prompt de Comando na pasta e rode `npm install` (só na primeira vez)
     e `npm run local`.
4. Se o navegador padrão não for o Chrome ou o Edge, copie `http://localhost:5173` para o Chrome.
   O endereço precisa ser `localhost` (contexto seguro, exigido pelo WebGPU); não use o IP da máquina.
5. Para encerrar, feche a janela preta do `.bat`.

Versão de produção local (opcional): `npm run build` e `npx vite preview`, em http://localhost:4173.

## Opção 2: GitHub Pages (gratuito)

O repositório é público, então o Pages é gratuito. Endereço depois de publicado:
**https://lucsdurt-cell.github.io/rpg-HP/**.

1. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. O workflow `.github/workflows/pages.yml` ("Publicar no GitHub Pages") roda em cada push na `main`
   ou manualmente em **Actions → Publicar no GitHub Pages → Run workflow** (escolha o branch).
3. Ele roda `tsc -b`, `vite build --base /<nome-do-repositório>/` e `scripts/pages-postbuild.mjs`,
   que cria `404.html` (cópia do `index.html`, para endereços diretos como
   `/rpg-HP/configuracoes` funcionarem) e `.nojekyll`.

Para conferir localmente o mesmo build: `npm run build:pages` e
`npx vite preview --base /rpg-HP/`, em http://localhost:4173/rpg-HP/.

Caminhos tratados para o subcaminho `/rpg-HP/`: assets e fontes (Vite, `--base`), rotas
(`basename` do roteador a partir de `import.meta.env.BASE_URL`), workers (`new URL(..., import.meta.url)`)
e biblioteca WebLLM (chunk sob demanda). Pesos e `.wasm` vêm dos servidores oficiais, nunca do site.

## Levar a campanha entre a visualização do Claude e a versão independente

Cada endereço tem seu próprio armazenamento (IndexedDB): campanhas da visualização do Claude não
aparecem sozinhas na versão independente, nem o contrário. Para levar uma campanha:

1. Na origem: **Salvamentos → Exportar** (inclui checkpoints e anexos). Na visualização do Claude o
   arquivo sai como `.json` sem compressão e o Claude pede para confirmar o download (capacidade
   oficial `downloads`); na versão independente sai como `.json.gz`.
2. No destino: menu principal → **Importar salvamento** → escolher o arquivo → "nova campanha" ou
   "cópia". A importação valida, migra versões antigas e nunca sobrescreve sem confirmação.

O modelo baixado fica no cache do navegador de cada endereço (localhost e GitHub Pages têm caches
separados) e nunca entra no arquivo exportado.
