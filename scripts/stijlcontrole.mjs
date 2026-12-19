// Stijlcontrole voor Laatste Kamp. Starten met: npm run stijl
//
// Controleert:
//  1. Kleuren: elke kleurcode moet uit het palet (src/stijl/palet.ts) komen.
//     Ook rgb(...) en hsl(...) met vaste getallen worden afgekeurd.
//  2. Emoji: nergens in de code of in teksten.
//
// Vindt de controle iets, dan toont hij waar en eindigt hij met een fout.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const wortel = fileURLToPath(new URL('..', import.meta.url));
const paletBestand = join(wortel, 'src', 'stijl', 'palet.ts');

// Te controleren mappen en losse bestanden.
const mappen = ['src', 'public', 'scripts', 'worker'];
const losseBestanden = ['index.html', 'vite.config.ts'];
const extensies = new Set(['.ts', '.js', '.mjs', '.html', '.css', '.json', '.webmanifest', '.md', '.svg']);

// Het palet uitlezen.
const paletTekst = readFileSync(paletBestand, 'utf8');
const toegestaan = new Set(
  [...paletTekst.matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => m[1].toUpperCase()),
);
if (toegestaan.size === 0) {
  console.error('Kon geen kleuren vinden in src/stijl/palet.ts.');
  process.exit(1);
}

const hexKleur = /#([0-9a-fA-F]{3,8})\b/g;
const getalKleur = /\b0x([0-9a-fA-F]{6})\b/g;
const functieKleur = /\b(rgba?|hsla?)\(\s*\d/g;
const emoji = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/gu;

function bestanden(pad) {
  const info = statSync(pad, { throwIfNoEntry: false });
  if (!info) return [];
  if (info.isFile()) return extensies.has(extname(pad)) ? [pad] : [];
  return readdirSync(pad).flatMap((naam) => bestanden(join(pad, naam)));
}

const meldingen = [];
const teControleren = [
  ...mappen.flatMap((m) => bestanden(join(wortel, m))),
  ...losseBestanden.map((b) => join(wortel, b)).flatMap((b) => bestanden(b)),
];

for (const bestand of teControleren) {
  const naam = relative(wortel, bestand).replaceAll('\\', '/');
  const regels = readFileSync(bestand, 'utf8').split(/\r?\n/);

  regels.forEach((regel, i) => {
    const plek = `${naam}:${i + 1}`;

    for (const m of regel.matchAll(emoji)) {
      meldingen.push(`${plek}  emoji gevonden: "${m[0]}"`);
    }

    // Het palet zelf hoeft niet op kleuren gecontroleerd te worden.
    if (bestand === paletBestand) return;
    // Licentieteksten bevatten soms nummers met een # (geen kleuren).
    if (naam.startsWith('public/assets/letters/')) return;

    for (const m of regel.matchAll(hexKleur)) {
      const code = m[1].toUpperCase();
      // Alleen echte kleurcodes (3, 6 of 8 tekens), en geen lettertype-namen of ankers.
      if (![3, 6, 8].includes(code.length)) continue;
      if (code.length === 6 && toegestaan.has(code)) continue;
      meldingen.push(`${plek}  kleur buiten het palet: #${m[1]}`);
    }
    for (const m of regel.matchAll(getalKleur)) {
      if (toegestaan.has(m[1].toUpperCase())) continue;
      meldingen.push(`${plek}  kleur buiten het palet: 0x${m[1]}`);
    }
    for (const m of regel.matchAll(functieKleur)) {
      meldingen.push(`${plek}  vaste kleur met ${m[1]}(): gebruik het palet`);
    }
  });
}

if (meldingen.length > 0) {
  console.error(`Stijlcontrole: ${meldingen.length} probleem/problemen gevonden:\n`);
  for (const melding of meldingen) console.error('  ' + melding);
  console.error('\nGebruik alleen kleuren uit src/stijl/palet.ts en geen emoji.');
  process.exit(1);
}

console.log(
  `Stijlcontrole geslaagd: ${teControleren.length} bestanden bekeken, alleen paletkleuren, geen emoji.`,
);
