import { defineConfig, type Plugin } from 'vite';
import { teksten } from './src/teksten/nl.ts';

/** Zet teksten uit src/teksten/nl.ts in index.html (zoals %LADEN%), zodat alle teksten op één plek blijven. */
function tekstenInHtml(): Plugin {
  return {
    name: 'teksten-in-html',
    transformIndexHtml(html) {
      return html.replaceAll('%NAAM%', teksten.naam).replaceAll('%LADEN%', teksten.laden);
    },
  };
}

export default defineConfig({
  // Relatieve paden, zodat het spel overal werkt (website nu, app later).
  base: './',
  plugins: [tekstenInHtml()],
  build: {
    outDir: 'dist',
    // Phaser is groot; dat is normaal voor een spelmotor.
    chunkSizeWarningLimit: 2000,
  },
});
