import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetAllStores } from './utils';

/**
 * matchMedia simulado: responde a (min-width)/(max-width) com base em
 * window.innerWidth, permitindo testar layouts de 360, 768, 1024 e 1440 px.
 */
function installMatchMedia() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const w = window.innerWidth;
    const matches = (min ? w >= Number(min[1]) : true) && (max ? w <= Number(max[1]) : true) && !query.includes('prefers-reduced-motion');
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  });
}

/** Erros de console durante os testes são tratados como falha. */
const consoleError = console.error;
beforeEach(() => {
  window.innerWidth = 1440;
  installMatchMedia();
  localStorage.clear();
  resetAllStores();
  console.error = (...args: unknown[]) => {
    consoleError(...args);
    throw new Error(`console.error chamado durante o teste: ${String(args[0])}`);
  };
});

afterEach(() => {
  cleanup();
  console.error = consoleError;
  document.documentElement.removeAttribute('data-ww-theme');
});
