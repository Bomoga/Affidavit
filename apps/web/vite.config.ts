import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// DESIGN.md section 4: preload the one face every screen needs, so the record does not reflow
// when it swaps in. The hashed file name exists only in a build, so the dev server skips this.
function preloadFont(file: RegExp): Plugin {
  return {
    name: 'affidavit-preload-font',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const href = Object.keys(ctx.bundle ?? {}).find((name) => file.test(name));
        if (!href) return [];
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              href: `/${href}`,
              crossorigin: 'anonymous',
            },
            injectTo: 'head',
          },
        ];
      },
    },
  };
}

// In the preview the API and web app are on different host ports, which are different sites
// (the base domain is on the Public Suffix List). SameSite=Lax session cookies do not travel on
// cross-site fetch requests, so the Vite dev server proxies the API under /api on the web app's
// own origin. The API sees same-origin requests and the session cookie works. Gate on the
// preview flag so local development (pnpm dev) is unaffected.
const previewMode = process.env.BASE44_PREVIEW_MODE === '1';
const proxyTarget = process.env.VITE_AFFIDAVIT_API_PROXY_TARGET || 'http://api:8000';

export default defineConfig({
  plugins: [react(), preloadFont(/ibm-plex-mono-latin-400-normal-[\w-]+\.woff2$/)],
  ...(previewMode
    ? {
        server: {
          proxy: {
            '/api': {
              target: proxyTarget,
              rewrite: (path: string) => path.replace(/^\/api/, ''),
            },
            // The GitHub OAuth callback must land on the web origin (not under /api) so the API's
            // state cookie, scoped to path /auth/github, is sent back on the callback request.
            '/auth': {
              target: proxyTarget,
            },
          },
        },
      }
    : {}),
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test-setup.ts'],
  },
});
