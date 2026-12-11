/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "hash" switches to HashRouter for static hosting without SPA fallback. */
  readonly VITE_ROUTER?: string;
}
