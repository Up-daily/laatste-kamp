import { defineConfig } from 'vite';

export default defineConfig({
  // Relatieve paden, zodat het spel overal werkt (website nu, app later).
  base: './',
  build: {
    outDir: 'dist',
    // Phaser is groot; dat is normaal voor een spelmotor.
    chunkSizeWarningLimit: 2000,
  },
});
