/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "memory" no build para hospedagem como página do claude.ai. */
  readonly VITE_ROUTER?: 'memory' | 'browser';
}
