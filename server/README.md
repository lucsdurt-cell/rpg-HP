# Proxy narrativo (opcional, etapa 6)

Serve para usar um modelo de IA externo **sem expor a chave no navegador**. O jogo funciona sem ele.

```bash
cd server
npm install
cp .env.example .env      # preencha ANTHROPIC_API_KEY (ou use `ant auth login` nesta máquina)
node --env-file=.env narrative-proxy.mjs
```

No jogo: Configurações → Narrador e inteligência artificial → "IA externa via proxy próprio" →
`http://localhost:8787/narrate`.

- Escuta só em `127.0.0.1`. Origens permitidas em `ALLOWED_ORIGINS`.
- Modelo padrão `claude-opus-5-5` (`NARRATIVE_MODEL`), esforço `medium` (`NARRATIVE_EFFORT`).
- O uso tem custo cobrado pelo provedor. O jogo limita chamadas por sessão e mostra os tokens
  informados.
- **Não testado contra a API real neste projeto** (sem credenciais no ambiente de desenvolvimento).
