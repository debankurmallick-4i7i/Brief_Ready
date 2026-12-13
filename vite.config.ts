import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { devApiPlugin } from './scripts/dev-api-plugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), devApiPlugin()],
  test: { include: ['tests/**/*.test.ts'] },
});
