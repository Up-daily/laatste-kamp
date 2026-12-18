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
    testTimeout: 30000,
    pool: 'forks',
  },
});
