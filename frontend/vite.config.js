import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { preloadFonts, siteFiles } from './site.plugin.js';

export default defineConfig({
  plugins: [react(), tailwindcss(), siteFiles(), preloadFonts()],
  server: {
    port: 5173,
    strictPort: true, // APP_ORIGIN in backend/.env names this port
  },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.js' },
});
