// Alle lettertypes van het spel. De bestanden staan in public/assets/letters.
// We laden de kleine .woff2-versies. Herkomst en licenties: public/assets/LICENTIES.md.

export const letters = {
  /** Stencil: koppen, muntenteller, nachtnummers. */
  stencil: 'Black Ops One',
  /** Typemachine: radioberichten en uitleg. */
  typemachine: 'Special Elite',
  /** Handgeschreven: prijzen op borden, briefjes. */
  marker: 'Permanent Marker',
} as const;

const bestanden: ReadonlyArray<readonly [string, string]> = [
  [letters.stencil, 'BlackOpsOne-Regular.woff2'],
  [letters.typemachine, 'SpecialElite-Regular.woff2'],
  [letters.marker, 'PermanentMarker-Regular.woff2'],
];

/** Laadt alle lettertypes, zodat Phaser ze meteen kan gebruiken. */
export async function laadLetters(): Promise<void> {
  await Promise.all(
    bestanden.map(async ([naam, bestand]) => {
      const letter = new FontFace(naam, `url(${import.meta.env.BASE_URL}assets/letters/${bestand}) format('woff2')`);
      await letter.load();
      document.fonts.add(letter);
    }),
  );
}
