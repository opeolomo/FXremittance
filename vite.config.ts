import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `npm run dev:web` talks to the API started by `npm run dev:api`.
  server: { proxy: { '/api': 'http://localhost:8080' } },
  build: {
    // Never inline fonts as data: URIs — the Content-Security-Policy only allows fonts from 'self'.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
  test: { environment: 'node' },
});
