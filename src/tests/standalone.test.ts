import { describe, expect, it } from 'vitest';
import { routerBasename } from '@/app/basePath';
import { detectViewerEnvironment } from '@/services/webllm/diagnostics';

describe('versão independente', () => {
  it('caminho-base das rotas: local, GitHub Pages e build do artifact', () => {
    expect(routerBasename('/')).toBe('/');
    expect(routerBasename('/rpg-HP/')).toBe('/rpg-HP');
    expect(routerBasename('./')).toBe('/');
    expect(routerBasename(undefined)).toBe('/');
  });

  it('detecta a visualização do Claude pelo endereço ou pelo build do artifact', () => {
    expect(detectViewerEnvironment('abc123.frame.claudeusercontent.com', undefined).restricted).toBe(true);
    expect(detectViewerEnvironment('claude.ai', undefined).restricted).toBe(true);
    expect(detectViewerEnvironment('localhost', 'memory').restricted).toBe(true);
    const r = detectViewerEnvironment('abc.claudeusercontent.com', undefined);
    expect(r.reason).toMatch(/versão independente/);
    expect(r.reason).toMatch(/Exportar/);
  });

  it('não acusa restrição na versão independente', () => {
    for (const h of ['localhost', '127.0.0.1', 'lucsdurt-cell.github.io', 'claude.ai.exemplo.com']) {
      expect(detectViewerEnvironment(h, undefined)).toEqual({ restricted: false, reason: null });
    }
  });
});

describe('entrega de arquivos', () => {
  it('na visualização do Claude usa a capacidade oficial de downloads', async () => {
    const { deliverFile, inClaudeViewer } = await import('@/services/persistence/fileDelivery');
    const saved: string[] = [];
    const g = globalThis as { claude?: unknown };
    g.claude = { use: async (n: string) => (n === 'downloads' ? { save: async (r: { filename: string }) => (saved.push(r.filename), { status: 'saved' }) } : null) };
    try {
      expect(inClaudeViewer()).toBe(true);
      expect(await deliverFile(new Blob(['{}']), 'campanha.wwrpg.json')).toEqual({ via: 'claude' });
      expect(saved).toEqual(['campanha.wwrpg.json']);
      g.claude = { use: async () => ({ save: async () => Promise.reject({ code: 'declined', message: 'x' }) }) };
      await expect(deliverFile(new Blob(['{}']), 'a.json')).rejects.toThrow(/cancelado/);
    } finally {
      delete g.claude;
    }
    expect(inClaudeViewer()).toBe(false);
  });
});
