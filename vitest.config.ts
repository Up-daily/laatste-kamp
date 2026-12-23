// Automatische tests (sinds 0.19.1): npm run test. Het echte spel draait zonder scherm (Phaser HEADLESS in jsdom).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // De kant-en-klare Phaser (de losse bronbestanden zoeken een pakket dat er niet is).
  define: { __VERSIE__: JSON.stringify('test'), __DATUM__: JSON.stringify('test'), __BOUW__: JSON.stringify('test') },
  resolve: { alias: { phaser: 'phaser/dist/phaser.js' } },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/opzet.ts'],
    include: ['tests/**/*.test.ts'],
    // Sinds 0.33.0 ruimer: met alle bestanden tegelijk kan een zware test op een drukke computer net boven 30 s komen.
    // Sinds 0.36.0 nog ruimer (36 bestanden tegelijk): een test die los een paar seconden duurt, liep zo tot boven 60 s.
    // Sinds 0.46.0 nog ruimer (46 bestanden tegelijk): een test die los 2 s duurt, liep tot 126 s.
    testTimeout: 240000,
    pool: 'forks',
  },
});
