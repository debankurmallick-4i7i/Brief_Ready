import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { devApiPlugin } from './scripts/dev-api-plugin';
import { criticalCssPlugin } from './scripts/critical-css-plugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), devApiPlugin(), criticalCssPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
