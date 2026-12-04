/*
 * Auditoria de contraste (WCAG 2.2 AA) da interface renderizada.
 *
 * Uso (com o build servido por `npx vite preview --port 4173`):
 *   node scripts/contrast-audit.cjs [baseURL] [--quick] [--shots=DIR]
 *
 * Para cada página, tema e largura, calcula a cor FINAL de cada texto visível (com alfa,
 * opacidade herdada e fundos sobrepostos) contra o fundo real e exige 4,5:1 (texto comum) ou
 * 3:1 (texto grande). Também verifica bordas de controles (3:1), estados hover e o indicador de
 * foco por teclado. Não faz parte do bundle do jogo (Playwright é ferramenta de desenvolvimento).
 * Sai com código 1 se encontrar problemas.
 */
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const BASE = (args.find((a) => !a.startsWith('--')) || 'http://localhost:4173').replace(/\/$/, '');
const QUICK = args.includes('--quick');
const SHOTS = (args.find((a) => a.startsWith('--shots=')) || '').slice(8);
const THEMES = ['arcane', 'gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'];
const WIDTHS = QUICK ? [1440] : [360, 768, 1024, 1440];
const STEPS = ['campanha', 'identidade', 'aparencia', 'origem', 'personalidade', 'talentos', 'potencial', 'contexto', 'regras', 'revisao'];

/* ---------- Executado dentro da página ---------- */
function scanPage(opts) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  const rgba = (c) => {
    if (cache.has(c)) return cache.get(c);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    const v = [d[0], d[1], d[2], d[3] / 255];
    cache.set(c, v);
    return v;
  };
  const over = (top, a, under) => top.map((t, i) => t * a + under[i] * (1 - a));
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  /** Fundo efetivo (interno e externo ao primeiro grupo com opacidade) e opacidade acumulada. */
  function backdrop(el) {
    const chain = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    chain.reverse();
    let inner = [255, 255, 255];
    let outer = null;
    let op = 1;
    for (const n of chain) {
      const cs = getComputedStyle(n);
      const o = parseFloat(cs.opacity);
      if (o < 1 && outer === null) outer = inner.slice();
      op *= o;
      const bg = rgba(cs.backgroundColor);
      if (bg[3] > 0) inner = over(bg.slice(0, 3), bg[3], inner);
    }
    return { inner, outer: outer || inner, op };
  }
  const finalColors = (el, colorStr) => {
    const { inner, outer, op } = backdrop(el);
    const fg = rgba(colorStr);
    const fgIn = over(fg.slice(0, 3), fg[3], inner);
    return { fg: over(fgIn, op, outer), bg: over(inner, op, outer), op };
  };
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const visible = (el) => {
    if (el.closest('.ww-sr-only,[hidden],[aria-hidden="true"] svg')) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const label = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${(el.textContent || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  const isDisabled = (el) => !!el.closest(':disabled,[aria-disabled="true"]');

  const issues = [];
  const root = opts.root ? document.querySelector(opts.root) : document.body;
  if (!root) return { issues, count: 0 };
  let count = 0;
  const els = opts.only ? [root, ...root.querySelectorAll('*')] : root.querySelectorAll('*');
  for (const el of els) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const { fg, bg } = finalColors(el, svg ? cs.fill : cs.color);
    const size = parseFloat(cs.fontSize);
    const bold = parseInt(cs.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    count++;
    if (r + 0.005 < need) {
      issues.push({ kind: isDisabled(el) ? 'disabled-text' : 'text', el: label(el), cls: String(el.className.baseVal ?? el.className).slice(0, 90), fg: hex(fg), bg: hex(bg), ratio: +r.toFixed(2), need });
    }
  }
  // Placeholders
  for (const el of root.querySelectorAll('input[placeholder],textarea[placeholder]')) {
    if (!visible(el) || el.value) continue;
    const { fg, bg } = finalColors(el, getComputedStyle(el, '::placeholder').color);
    const r = ratio(fg, bg);
    count++;
    if (r < 4.5) issues.push({ kind: 'placeholder', el: label(el), fg: hex(fg), bg: hex(bg), ratio: +r.toFixed(2), need: 4.5 });
  }
  // Bordas de controles (WCAG 1.4.11): campo/caixa/interruptor identificável contra o fundo.
  for (const el of root.querySelectorAll('input:not([type=hidden]):not([type=range]),select,textarea,[role=switch]')) {
    if (!visible(el) || isDisabled(el)) continue;
    const cs = getComputedStyle(el);
    const target = el.getAttribute('role') === 'switch' ? el.querySelector('span') || el : el;
    const tcs = getComputedStyle(target);
    if (parseFloat(tcs.borderTopWidth) === 0) continue;
    const outside = backdrop(el.parentElement).inner;
    const border = rgba(tcs.borderTopColor);
    const b = over(border.slice(0, 3), border[3], outside);
    const fill = rgba(tcs.backgroundColor);
    const f = over(fill.slice(0, 3), fill[3], outside);
    const r = Math.max(ratio(b, outside), ratio(f, outside));
    count++;
    if (r < 3 && cs.appearance !== 'auto') issues.push({ kind: 'control-border', el: label(el), fg: hex(b), bg: hex(outside), ratio: +r.toFixed(2), need: 3 });
  }
  return { issues, count };
}

function focusCheck() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const has = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
  return { el: `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`, ok: !!has, outline: cs.outlineColor };
}

/* ---------- Orquestração ---------- */
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  const all = new Map();
  let checked = 0;
  let screens = 0;
  const record = (where, res) => {
    checked += res.count;
    screens++;
    for (const i of res.issues) {
      const key = `${i.kind}|${i.el}|${i.fg}|${i.bg}`;
      if (!all.has(key)) all.set(key, { ...i, where: [] });
      const w = all.get(key).where;
      if (w.length < 6) w.push(where);
    }
  };
  let theme = 'arcane';
  const applyTheme = () => page.evaluate((t) => {
    document.documentElement.dataset.wwTheme = t;
    document.documentElement.dataset.motion = 'reduced';
  }, theme);
  const go = async (path) => {
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' });
    await page.locator('main, [role=main], h1').first().waitFor({ timeout: 4000 }).catch(() => {});
    // Seções carregadas sob demanda: espera sair do estado "Carregando…".
    await page.waitForFunction(() => !/Carregando/.test(document.body.innerText), null, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(120);
    await applyTheme();
  };
  const scan = async (where, opts = {}) => record(where, await page.evaluate(scanPage, opts));

  // Rascunho com erros visíveis (antes de preencher), depois campanha real.
  await go('/');
  await page.getByRole('button', { name: /Nova campanha/ }).click();
  await page.getByRole('button', { name: /Configuração recomendada/ }).click();
  await page.waitForURL('**/nova-campanha/campanha');

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    for (theme of THEMES) {
      const tag = (p) => `${theme}@${w} ${p}`;
      for (const s of STEPS) { await go('/nova-campanha/' + s); await scan(tag('criação/' + s)); }
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await go('/nova-campanha/identidade');
  await page.getByRole('textbox', { name: /^Nome/ }).fill('Luíza');
  await go('/nova-campanha/revisao');
  await page.getByRole('button', { name: /Iniciar campanha/ }).click();
  await page.waitForURL('**/campanha');

  await go('/campanha');
  const navLinks = await page.$$eval('nav a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  const routes = ['/', '/nova-campanha', '/carregar', '/enciclopedia', '/configuracoes', '/creditos', '/rota-inexistente', '/demo', '/demo/ficha', ...navLinks.filter((h) => h.startsWith('/'))];
  const uniq = [...new Set(routes)];

  // Etapa 5: dados reais de memória e salvamento criados pela interface (anotação, objetivo,
  // promessa não; salvamento manual) e as telas de importação e recuperação.
  const campaignId = await page.evaluate(() => localStorage.getItem('wwrpg:last-campaign'));
  await go('/campanha/diario?aba=notas');
  await page.getByRole('textbox', { name: /^Título/ }).fill('Suspeita sobre o zelador').catch(() => {});
  await page.getByRole('textbox', { name: /^Texto/ }).fill('Ele sabia da passagem secreta no terceiro andar.').catch(() => {});
  await page.getByRole('button', { name: 'Criar anotação' }).click().catch(() => {});
  await page.waitForTimeout(300);
  await go('/campanha/memorias?aba=objetivos');
  await page.getByRole('textbox', { name: /Novo objetivo/ }).fill('Entrar para o clube de duelos').catch(() => {});
  await page.getByRole('button', { name: 'Registrar objetivo' }).click().catch(() => {});
  await page.waitForTimeout(300);
  await go('/campanha/salvamentos');
  await page.getByRole('button', { name: 'Criar salvamento' }).click().catch(() => {});
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click().catch(() => {});
  await page.waitForTimeout(400);
  const stage5 = ['/importar', ...(campaignId ? [`/recuperacao/${campaignId}`] : [])];

  // Etapa 6: História jogável — tela inicial, primeira cena, uma escolha e uma ação livre reais.
  await go('/campanha');
  await scan('arcane@1440 história/início');
  await page.getByRole('button', { name: /Começar a história/ }).click().catch(() => {});
  await page.getByRole('heading', { name: 'O que você faz?' }).waitFor({ timeout: 5000 }).catch(() => {});
  await page.getByRole('list', { name: 'Escolhas disponíveis' }).getByRole('button').first().click().catch(() => {});
  await page.waitForTimeout(400);
  await page.getByRole('radio', { name: 'Fala' }).check({ force: true }).catch(() => {});
  await page.getByRole('textbox', { name: /Exatamente o que o personagem diz/ }).fill('Posso me sentar aqui?').catch(() => {});
  await page.getByRole('button', { name: 'Enviar', exact: true }).click().catch(() => {});
  await page.waitForTimeout(400);
  // Etapa 7.2: "Continuar a história" — passagem narrada como livro (quando há acontecimentos).
  await page.getByRole('button', { name: /Continuar a história/ }).click().catch(() => {});
  await page.waitForTimeout(600);

  // Etapa 4: dados reais para as telas de tempo (modelo de rotinas, projeto, compromisso,
  // lembrete e uma semana vivida), criados pela própria interface.
  const dlg = () => page.getByRole('dialog');
  await go('/campanha/rotinas');
  await page.getByRole('tab', { name: 'Modelos', exact: true }).click();
  await page.getByRole('button', { name: /^Aplicar modelo/ }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Aplicar modelo' }).click();
  await page.waitForTimeout(300);
  // §32: um método de treino e a sequência de fases criada a partir dele.
  await page.getByRole('tab', { name: /^Métodos de treino/ }).click();
  await page.getByRole('button', { name: 'Novo método' }).click();
  await dlg().getByRole('textbox', { name: /^Nome/ }).fill('Método da coruja');
  await dlg().getByRole('button', { name: 'Salvar método' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /^Criar sequência de fases/ }).first().click();
  await dlg().getByRole('button', { name: 'Criar sequência' }).click();
  await page.waitForTimeout(300);
  await go('/campanha/projetos');
  await page.getByRole('button', { name: 'Novo projeto' }).click();
  await dlg().getByRole('textbox', { name: /^Nome/ }).fill('Herbário pessoal');
  await dlg().getByRole('button', { name: 'Criar projeto' }).click();
  await page.waitForTimeout(300);
  await go('/campanha/calendario');
  await page.getByRole('tab', { name: 'Compromissos e lembretes', exact: true }).click();
  await page.getByRole('button', { name: 'Novo compromisso' }).click();
  await dlg().getByRole('textbox', { name: /^Título/ }).fill('Visita ao Beco Diagonal');
  await dlg().getByRole('button', { name: 'Marcar compromisso' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Novo lembrete' }).click();
  await dlg().getByRole('textbox', { name: /^Título/ }).fill('Comprar pena nova');
  await dlg().getByRole('button', { name: 'Criar lembrete' }).click();
  await page.waitForTimeout(300);
  await go('/campanha/tempo');
  await page.getByRole('button', { name: '1 semana', exact: true }).click();
  await page.getByRole('button', { name: 'Avançar o tempo' }).click();
  await page.getByRole('region', { name: 'Último avanço do tempo' }).waitFor({ timeout: 60000 });

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    for (theme of THEMES) {
      console.error(`… ${theme}@${w}`);
      const tag = (p) => `${theme}@${w} ${p}`;
      for (const r of uniq) { await go(r); await scan(tag(r)); }
      // Etapa 5 — Salvamentos, Diário e Memórias: todas as abas; detalhe de registro; importação e recuperação.
      for (const r of stage5) { await go(r); await scan(tag(r)); }
      // Etapa 6 — História: relatório mecânico aberto e confirmação de concluir capítulo.
      await go('/campanha');
      for (const d of await page.locator('details').all()) await d.evaluate((el) => { el.open = true; }).catch(() => {});
      await scan(tag('história/cena com relatório'));
      const finish = page.getByRole('button', { name: 'Concluir capítulo' });
      if (await finish.count() && await finish.isEnabled()) { await finish.click().catch(() => {}); await page.waitForTimeout(150); await scan(tag('história/concluir capítulo'), { root: '[role=dialog],[role=alertdialog]' }); await page.keyboard.press('Escape'); }
      if (SHOTS && w === 1440) await page.screenshot({ path: `${SHOTS}/${theme}-historia.png`, fullPage: true });
      // Etapa 7.2 — modo leitura (painéis recolhidos, atalhos) e saída.
      const reading = page.getByRole('button', { name: 'Modo leitura' });
      if (await reading.count()) {
        await reading.click().catch(() => {});
        await page.waitForTimeout(150);
        await scan(tag('história/modo leitura'));
        await page.getByRole('button', { name: 'Sair do modo leitura' }).click().catch(() => {});
      }
      // Etapa 6 — Configurações: narrativa da campanha e provedor de IA (modo proxy com campos visíveis).
      await go('/campanha/configuracoes');
      await page.getByRole('combobox', { name: 'Provedor' }).selectOption('proxy').catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('configurações/narrativa e IA'));
      for (const mod of ['salvamentos', 'diario', 'memorias', 'linha-do-tempo', 'relacionamentos', 'hogwarts']) {
        await go('/campanha/' + mod);
        for (const t of await page.getByRole('tab').allTextContents()) {
          await page.getByRole('tab', { name: t, exact: true }).click().catch(() => {});
          await page.waitForFunction(() => !/Carregando/.test(document.body.innerText), null, { timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(150);
          await scan(tag(`${mod}/${t.replace(/ \(\d+\)$/, '')}`));
          if (SHOTS && w === 1440) await page.screenshot({ path: `${SHOTS}/${theme}-${mod}-${t.replace(/[^a-z]/gi, '')}.png` });
        }
      }
      // Etapa 8 — Linha do tempo: comparação com os livros ligada (tabela com spoilers e selos).
      await go('/campanha/linha-do-tempo?aba=configuracao');
      const cmp = page.getByRole('switch', { name: 'Comparar com os livros' });
      if (await cmp.count() && (await cmp.getAttribute('aria-checked')) !== 'true') { await cmp.click().catch(() => {}); await page.waitForTimeout(300); }
      await scan(tag('linha do tempo/configuração ligada'));
      await page.getByRole('tab', { name: 'Comparar com os livros', exact: true }).click().catch(() => {});
      await page.waitForTimeout(200);
      await scan(tag('linha do tempo/comparação'));
      // Etapa 9 — Relacionamentos: ficha de uma pessoa (com ação real) e números ligados.
      await go('/campanha/relacionamentos?aba=pessoas');
      await page.getByRole('combobox', { name: 'Mostrar' }).selectOption('all').catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('relacionamentos/todos'));
      const person = page.getByRole('button', { name: /Abrir a ficha de/ }).first();
      if (await person.count()) {
        await person.click().catch(() => {});
        await page.waitForTimeout(200);
        await page.getByRole('button', { name: 'Conversar', exact: true }).click().catch(() => {});
        await page.waitForTimeout(300);
        await scan(tag('relacionamentos/ficha'));
      }
      await go('/campanha/relacionamentos?aba=configuracao');
      const nums = page.getByRole('switch', { name: 'Mostrar números das relações' });
      if (await nums.count() && (await nums.getAttribute('aria-checked')) !== 'true') { await nums.click().catch(() => {}); await page.waitForTimeout(300); }
      await scan(tag('relacionamentos/configuração ligada'));
      // Etapa 10 — Hogwarts: unidades abertas, plano de estudo criado e pesquisa na biblioteca.
      await go('/campanha/hogwarts?aba=disciplinas');
      await page.getByRole('button', { name: 'Ver unidades' }).first().click().catch(() => {});
      await page.waitForTimeout(150);
      await page.getByRole('button', { name: 'Criar plano de estudo' }).click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(300);
      await scan(tag('hogwarts/unidades e plano'));
      await go('/campanha/hogwarts?aba=biblioteca');
      await page.getByRole('searchbox', { name: 'Assunto, título ou autor' }).fill('poções').catch(() => {});
      await page.getByRole('button', { name: 'Pesquisar', exact: true }).click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(300);
      await scan(tag('hogwarts/pesquisa na biblioteca'));
      await go('/campanha/diario?aba=notas');
      const entry = page.getByRole('button', { name: /Suspeita sobre o zelador/ }).first();
      if (await entry.count()) { await entry.click().catch(() => {}); await page.waitForTimeout(250); await scan(tag('diário/detalhe'), { root: '[role=dialog]' }); await page.keyboard.press('Escape'); }
      // Etapa 7 (lore): Enciclopédia — abas, verbete aberto; Configurações com livros de referência já entram em /configuracoes.
      await go('/enciclopedia');
      await page.waitForFunction(() => !/Carregando/.test(document.body.innerText), null, { timeout: 5000 }).catch(() => {});
      for (const t of await page.getByRole('tab').allTextContents()) {
        await page.getByRole('tab', { name: t, exact: true }).click().catch(() => {});
        await page.waitForTimeout(150);
        await scan(tag(`enciclopédia/${t}`));
      }
      await page.getByRole('tab', { name: 'Verbetes', exact: true }).click().catch(() => {});
      await page.getByRole('textbox', { name: 'Pesquisar verbetes' }).fill('Hogwarts').catch(() => {});
      await page.waitForTimeout(200);
      const lore = page.getByRole('table').getByRole('button').first();
      if (await lore.count()) { await lore.click().catch(() => {}); await page.waitForTimeout(250); await scan(tag('enciclopédia/verbete'), { root: '[role=dialog]' }); await page.keyboard.press('Escape'); }
      await go('/carregar');
      const more = page.getByRole('button', { name: /Mais ações/ }).first();
      if (await more.count()) { await more.click().catch(() => {}); await page.waitForTimeout(150); await scan(tag('carregar/mais ações')); await page.keyboard.press('Escape'); }
      // Ficha: todas as abas.
      await go('/campanha/ficha');
      for (const t of await page.getByRole('tab').allTextContents()) {
        await page.getByRole('tab', { name: t, exact: true }).click();
        await scan(tag('ficha/' + t));
        if (SHOTS && w === 1440) await page.screenshot({ path: `${SHOTS}/${theme}-ficha-${t}.png` });
      }
      // Laboratório: todas as abas, com resultados gerados.
      await go('/laboratorio');
      for (const t of await page.getByRole('tab').allTextContents()) {
        await page.getByRole('tab', { name: t, exact: true }).click();
        for (const b of ['Prévia', 'Simular', 'Comparar']) {
          const btn = page.getByRole('button', { name: new RegExp(b) });
          if (await btn.count()) { await btn.first().click().catch(() => {}); await page.waitForTimeout(700); }
        }
        await scan(tag('lab/' + t));
      }
      // Etapa 7.1 — Protótipo WebLLM: relatório de compatibilidade e diálogo de download (nunca confirmado).
      await go('/laboratorio/webllm');
      await page.waitForFunction(() => /Contexto seguro/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
      await scan(tag('webllm'));
      const dl = page.getByRole('button', { name: /Baixar e carregar/ }).first();
      if (await dl.count()) {
        // Arquivos acessíveis (respostas simuladas, nada é baixado): sondagem ok → diálogo de confirmação.
        const okBody = JSON.stringify({ records: [{ dataPath: 'p.bin', format: 'raw-shard', nbytes: 1048576, records: [] }] });
        await page.route('https://huggingface.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: okBody }));
        await page.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' } }));
        await dl.click().catch(() => {});
        await page.locator('[role=dialog],[role=alertdialog]').first().waitFor({ timeout: 5000 }).catch(() => {});
        await scan(tag('webllm/confirmar download'), { root: '[role=dialog],[role=alertdialog]' });
        await page.keyboard.press('Escape');
        // Servidor recusa (403): mensagem precisa e "Tentar novamente".
        await page.unroute('https://huggingface.co/**');
        await page.route('https://huggingface.co/**', (r) => r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, body: 'x' }));
        await dl.click().catch(() => {});
        await page.getByRole('button', { name: 'Tentar novamente' }).first().waitFor({ timeout: 5000 }).catch(() => {});
        await scan(tag('webllm/erro de acesso'));
        await page.unroute('https://huggingface.co/**');
        await page.unroute('https://raw.githubusercontent.com/**');
      }
      // Etapa 4 — Passagem do tempo: prévia, avanço concluído, aviso, abas e confirmação longa.
      const pick = async (name) => { await page.getByRole('tab', { name, exact: true }).click().catch(() => {}); await page.waitForTimeout(120); };
      await go('/campanha/tempo');
      await page.getByRole('button', { name: '1 hora', exact: true }).click().catch(() => {});
      await scan(tag('tempo/prévia'));
      await page.getByRole('button', { name: 'Avançar o tempo' }).click().catch(() => {});
      await page.waitForFunction(() => /Avanço (concluído|interrompido)/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
      await scan(tag('tempo/após avanço'));
      await scan(tag('tempo/aviso'), { root: '[aria-live]' });
      for (const t of ['Relatório', 'Histórico', 'Automação']) {
        await pick(t);
        await scan(tag('tempo/' + t));
        if (t === 'Relatório') {
          // Modo detalhado + agrupamento por dia (colunas extras da tabela por período).
          await page.getByLabel('Detalhe', { exact: true }).selectOption('detailed').catch(() => {});
          await page.getByLabel('Agrupar por', { exact: true }).selectOption('day').catch(() => {});
          await page.waitForTimeout(120);
          await scan(tag('tempo/Relatório detalhado por dia'));
        }
        if (t === 'Histórico') {
          for (const h of ['Resumos', 'Evolução', 'Relatório por período']) { await pick(h); await scan(tag('tempo/histórico/' + h)); }
          // Relatório de desenvolvimento num intervalo personalizado (campos "De" e "Até").
          await page.getByLabel('Período', { exact: true }).selectOption('custom').catch(() => {});
          await page.waitForTimeout(120);
          await scan(tag('tempo/histórico/período personalizado'));
        }
      }
      await pick('Avançar');
      await page.getByRole('button', { name: '1 mês', exact: true }).click().catch(() => {});
      await page.getByRole('button', { name: 'Avançar o tempo' }).click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('tempo/confirmação longa'), { root: '[role=dialog],[role=alertdialog]' });
      await page.keyboard.press('Escape');
      // Calendário e agenda: abas, previsão de um dia futuro e diálogos.
      await go('/campanha/calendario');
      await scan(tag('calendário/mês'));
      await page.locator('[aria-current=date]').first().click().catch(() => {});
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(120);
      await scan(tag('calendário/previsão'));
      for (const t of ['Ano', 'Semana', 'Hoje e amanhã', 'Compromissos e lembretes', 'Calendário escolar']) {
        await pick(t);
        await scan(tag('calendário/' + t));
        if (t === 'Semana') {
          // Filtro "Tudo" (sono, refeições e higiene) e a semana anterior (dias passados = registros).
          await page.getByLabel('Exibir', { exact: true }).selectOption('all').catch(() => {});
          await page.waitForTimeout(120);
          await scan(tag('calendário/Semana (tudo)'));
          await page.getByRole('button', { name: 'Semana anterior', exact: true }).click().catch(() => {});
          await page.waitForTimeout(120);
          await scan(tag('calendário/Semana anterior (registros)'));
        }
      }
      await page.getByRole('button', { name: 'Ajustar datas' }).first().click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('calendário/ajustar datas'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      await pick('Compromissos e lembretes');
      await page.getByRole('button', { name: 'Novo compromisso' }).click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('calendário/novo compromisso'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(120);
      await page.getByRole('button', { name: /^Editar o compromisso/ }).first().click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('calendário/editar compromisso'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      // Rotinas e projetos: todas as abas e os editores.
      await go('/campanha/rotinas');
      for (const t of await page.getByRole('tab').allTextContents()) { await pick(t); await scan(tag('rotinas/' + t.replace(/ \(\d+\)$/, ''))); }
      // Etapa 4: históricos das rotinas abertos (notas automáticas e do jogador).
      await pick((await page.getByRole('tab').allTextContents())[0] ?? '');
      for (const s of await page.locator('details > summary', { hasText: 'Histórico da rotina' }).all()) await s.click().catch(() => {});
      await page.waitForTimeout(120);
      await scan(tag('rotinas/históricos abertos'));
      await page.getByRole('button', { name: 'Nova rotina' }).click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('rotinas/editor'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(120);
      await page.getByRole('button', { name: /^Duplicar a rotina/ }).first().click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('rotinas/duplicar'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      // §32: editor de método e editor de sequência de fases.
      await page.getByRole('tab', { name: /^Métodos de treino/ }).click().catch(() => {});
      await page.waitForTimeout(120);
      await page.getByRole('button', { name: 'Novo método' }).click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('rotinas/novo método'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(120);
      await page.getByRole('button', { name: /^Criar sequência de fases/ }).first().click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('rotinas/sequência de fases'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      await go('/campanha/projetos');
      for (const t of await page.getByRole('tab').allTextContents()) { await pick(t); await scan(tag('projetos/' + t.replace(/ \(\d+\)$/, ''))); }
      await page.getByRole('button', { name: 'Novo projeto' }).click().catch(() => {});
      await page.waitForTimeout(150);
      await scan(tag('projetos/editor'), { root: '[role=dialog]' });
      await page.keyboard.press('Escape');
      if (SHOTS && w === 1440) await page.screenshot({ path: `${SHOTS}/${theme}-projetos.png` });

      // Menu lateral em gaveta (telas estreitas) e diálogos.
      if (w < 1024) {
        await go('/campanha');
        const open = page.getByRole('button', { name: /menu|navega/i }).first();
        if (await open.count()) { await open.click().catch(() => {}); await page.waitForTimeout(200); await scan(tag('gaveta do menu')); }
      }
      await go('/carregar');
      const del = page.getByRole('button', { name: /Excluir|Apagar/ }).first();
      if (await del.count()) { await del.click().catch(() => {}); await page.waitForTimeout(200); await scan(tag('diálogo de exclusão'), { root: '[role=dialog],[role=alertdialog]' }); await page.keyboard.press('Escape'); }
      // Notificação (salvamento manual).
      await go('/campanha');
      const save = page.getByRole('button', { name: /Salvar/ }).first();
      if (await save.count()) { await save.click().catch(() => {}); await page.waitForTimeout(250); await scan(tag('notificação'), { root: '[role=status],[role=alert],[aria-live]' }); }

      // Estados interativos (hover) e foco por teclado: só na largura maior.
      if (w === 1440) {
        for (const r of ['/', '/campanha', '/campanha/ficha', '/campanha/tempo', '/campanha/calendario', '/campanha/rotinas', '/campanha/salvamentos', '/campanha/diario', '/campanha/memorias', '/carregar', '/importar', '/configuracoes', '/laboratorio', '/laboratorio/webllm', '/nova-campanha/identidade']) {
          await go(r);
          const n = await page.$$eval('button,a[href],[role=tab],input,select,textarea', (es) => es.length);
          for (let i = 0; i < Math.min(n, 40); i++) {
            const h = page.locator('button,a[href],[role=tab],input,select,textarea').nth(i);
            if (!(await h.isVisible().catch(() => false))) continue;
            await h.hover({ timeout: 300, force: true }).catch(() => {});
            const id = await h.evaluate((e) => { e.dataset.auditHover = '1'; return true; }).catch(() => false);
            if (id) { await scan(tag(`${r} [hover]`), { root: '[data-audit-hover]', only: true }); await h.evaluate((e) => delete e.dataset.auditHover).catch(() => {}); }
          }
          // Tooltip visível após hover, se houver.
          const tip = await page.$('[role=tooltip]');
          if (tip) await scan(tag(`${r} tooltip`), { root: '[role=tooltip]', only: true });
          await page.mouse.move(0, 0);
          await page.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => {});
          for (let k = 0; k < 25; k++) {
            await page.keyboard.press('Tab');
            const f = await page.evaluate(focusCheck);
            if (f && !f.ok) record(tag(`${r} [foco]`), { count: 1, issues: [{ kind: 'focus', el: f.el, fg: f.outline, bg: '', ratio: 0, need: 3 }] });
          }
          await page.mouse.move(0, 0);
        }
      }
    }
  }

  // Etapa 4 — avanço interrompido (tempo avançado/restante, relatório parcial, "Alterar rotinas"):
  // lembrete "Sempre interromper" (data padrão: daqui a 7 dias) e um avanço de 1 mês confirmado.
  await page.setViewportSize({ width: 1440, height: 900 });
  await go('/campanha/calendario');
  await page.getByRole('tab', { name: 'Compromissos e lembretes', exact: true }).click();
  await page.getByRole('button', { name: 'Novo lembrete' }).click();
  await dlg().getByRole('textbox', { name: /^Título/ }).fill('Coruja urgente');
  await dlg().getByLabel('Interrupção do avanço', { exact: true }).selectOption('always');
  await dlg().getByRole('button', { name: 'Criar lembrete' }).click();
  await page.waitForTimeout(300);
  await go('/campanha/tempo');
  await page.getByRole('button', { name: '1 mês', exact: true }).click();
  await page.getByRole('button', { name: 'Avançar o tempo' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Avançar', exact: true }).click({ timeout: 3000 }).catch(() => {});
  await page.waitForFunction(() => /Avanço (concluído|interrompido)/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  if (!(await page.getByRole('button', { name: 'Ver relatório parcial' }).count())) console.error('aviso: o estado "avanço interrompido" não foi alcançado; telas abaixo sem o cartão de interrupção');
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    for (theme of THEMES) {
      const tag = (p) => `${theme}@${w} ${p}`;
      await go('/campanha/tempo');
      await scan(tag('tempo/avanço interrompido'));
    }
  }

  await browser.close();
  const list = [...all.values()].sort((a, b) => a.ratio - b.ratio);
  const blocking = list.filter((i) => i.kind !== 'disabled-text');
  console.log(`Telas verificadas: ${screens} · elementos medidos: ${checked} · problemas únicos: ${blocking.length} (+${list.length - blocking.length} em componentes desabilitados, isentos)`);
  for (const i of list) console.log(`[${i.kind}] ${i.ratio}:1 (mín ${i.need}) ${i.el} fg ${i.fg} bg ${i.bg} ${i.cls ? 'cls=' + i.cls : ''}\n    em: ${i.where.join(' | ')}`);
  if (errors.length) console.log('Erros de página:', errors.slice(0, 5));
  process.exit(blocking.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
