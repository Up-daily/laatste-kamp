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

/** Het versienummer van deze bouw: datum en tijd in Nederland, bijvoorbeeld "17-12 14:05". */
function maakVersie(): string {
  const nu = new Date();
  try {
    return nu.toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  } catch {
    return nu.toISOString().slice(5, 16).replace('T', ' ');
  }
}

const versie = maakVersie();

/** Zet versie.json naast het spel, zodat een draaiend spel kan zien dat er een nieuwere versie is. */
function versieBestand(): Plugin {
  return {
    name: 'versie-bestand',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'versie.json', source: JSON.stringify({ versie }) });
    },
  };
}

export default defineConfig({
  // Relatieve paden, zodat het spel overal werkt (website nu, app later).
  base: './',
  plugins: [tekstenInHtml(), versieBestand()],
  define: {
    __VERSIE__: JSON.stringify(versie),
  },
  build: {
    outDir: 'dist',
    // Phaser is groot; dat is normaal voor een spelmotor.
    chunkSizeWarningLimit: 2000,
  },
});
