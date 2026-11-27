import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Multi-page setup: English (/), Tamil (/ta/), Privacy (/privacy/), Terms (/terms/), and 404
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        ta: resolve(__dirname, 'ta/index.html'),
        privacy: resolve(__dirname, 'privacy/index.html'),
        terms: resolve(__dirname, 'terms/index.html'),
        notFound: resolve(__dirname, '404.html'),
      },
    },
  },
});
