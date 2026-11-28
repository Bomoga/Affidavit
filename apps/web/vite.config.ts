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

export default defineConfig({
  plugins: [react(), preloadFont(/ibm-plex-mono-latin-400-normal-[\w-]+\.woff2$/)],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test-setup.ts'],
  },
});
