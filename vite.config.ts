/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Versão independente: `npm run dev` abre em http://localhost:5173 (contexto seguro, exigido pelo
  // WebGPU). O caminho-base vem de `--base` (GitHub Pages: `npm run build:pages`).
  server: { port: 5173, strictPort: false },
  preview: { port: 4173 },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          // Bibliotecas do React num pacote próprio (muda pouco entre versões: melhor cache).
          // `react-dom/client` e `scheduler` precisam ser listados: o ponto de entrada
          // `react-dom` sozinho deixava o renderizador inteiro no pacote principal.
          react: ['react', 'react-dom', 'react-dom/client', 'scheduler', 'react-router-dom'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    css: false,
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
