import { readFileSync } from 'node:fs';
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

/** Het versienummer (0.STAP.REPARATIE) staat in package.json. */
const versie: string = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;
const nu = new Date();
/** De datum van deze bouw in Nederland, bijvoorbeeld "17 dec" (voor op het pauzebord). */
const datum = (() => {
  try {
    return nu.toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'short' }).replace('.', '');
  } catch {
    return nu.toISOString().slice(0, 10);
  }
})();
/** Elke bouw is anders (ook een nieuwe bouw met hetzelfde versienummer): zo ziet het spel dat er iets nieuws online staat. */
const bouw = `${versie} ${nu.toISOString()}`;

/** Zet versie.json naast het spel, zodat een draaiend spel kan zien dat er een nieuwere bouw is. */
function versieBestand(): Plugin {
  return {
    name: 'versie-bestand',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'versie.json', source: JSON.stringify({ versie, datum, bouw }) });
    },
  };
}

export default defineConfig({
  // Relatieve paden, zodat het spel overal werkt (website nu, app later).
  base: './',
  plugins: [tekstenInHtml(), versieBestand()],
  define: {
    __VERSIE__: JSON.stringify(versie),
    __DATUM__: JSON.stringify(datum),
    __BOUW__: JSON.stringify(bouw),
  },
  build: {
    outDir: 'dist',
    // Phaser is groot; dat is normaal voor een spelmotor.
    chunkSizeWarningLimit: 2000,
  },
});
