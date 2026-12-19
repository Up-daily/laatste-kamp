// Feedback van spelers ophalen (sinds 0.22.0). Starten met: npm run feedback
//
// Haalt alle nieuwe berichten op bij de Worker en zet ALLE opgehaalde berichten in _verslag/FEEDBACK.md (nieuwste
// bovenaan). _verslag/ gaat niet in git. Wat al opgehaald is, staat in _verslag/feedback.json; de volgende keer
// komen alleen de nieuwe berichten erbij.
//
// De leessleutel staat NIET in de code. Het script leest hem (zonder hem te tonen) uit:
//   1. de omgevingsvariabele LK_FEEDBACK_SLEUTEL, of
//   2. het bestand uit LK_FEEDBACK_SLEUTEL_BESTAND, of
//   3. het bestand %USERPROFILE%\Laatste-kamp-geheimen\feedback-sleutel.txt
// Dezelfde sleutel staat in Cloudflare als geheim FEEDBACK_LEESSLEUTEL bij de Worker laatste-kamp.
//
// Ander adres (bijvoorbeeld lokaal testen met wrangler dev): LK_ADRES=http://127.0.0.1:8787

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const wortel = fileURLToPath(new URL('..', import.meta.url));
const map = join(wortel, '_verslag');
const bewaard = join(map, 'feedback.json');
const verslag = join(map, 'FEEDBACK.md');
const adres = (process.env.LK_ADRES ?? 'https://laatste-kamp.mike-v-son.workers.dev').replace(/\/$/, '');

function sleutel() {
  if (process.env.LK_FEEDBACK_SLEUTEL) return process.env.LK_FEEDBACK_SLEUTEL.trim();
  const bestand = process.env.LK_FEEDBACK_SLEUTEL_BESTAND ?? join(homedir(), 'Laatste-kamp-geheimen', 'feedback-sleutel.txt');
  if (!existsSync(bestand)) {
    console.error(`Geen leessleutel gevonden. Zet hem in ${bestand} (zie docs/FEEDBACK.md).`);
    process.exit(1);
  }
  return readFileSync(bestand, 'utf8').trim();
}

function oud() {
  try {
    const lijst = JSON.parse(readFileSync(bewaard, 'utf8'));
    return Array.isArray(lijst) ? lijst : [];
  } catch {
    return [];
  }
}

/** Een tijd in UTC als Nederlandse datum en tijd. */
function datum(iso) {
  return new Date(iso).toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', dateStyle: 'medium', timeStyle: 'short' });
}

/** Tekst van een speler veilig in Markdown: elke regel als citaat, zodat er niets vreemds van gemaakt wordt. */
function citaat(tekst) {
  return tekst
    .split(/\r?\n/)
    .map((regel) => `> ${regel.replace(/[<>]/g, (t) => (t === '<' ? '&lt;' : '&gt;'))}`)
    .join('\n');
}

const alles = oud();
const hoogste = alles.reduce((m, b) => Math.max(m, b.id), 0);

const antwoord = await fetch(`${adres}/api/feedback?na=${hoogste}`, { headers: { Authorization: `Bearer ${sleutel()}` } }).catch((fout) => {
  console.error(`Kon ${adres} niet bereiken: ${fout.message}`);
  process.exit(1);
});
if (antwoord.status === 404) {
  console.error('De server kent de sleutel niet (of het eindpunt bestaat nog niet). Klopt FEEDBACK_LEESSLEUTEL in Cloudflare?');
  process.exit(1);
}
if (!antwoord.ok) {
  console.error(`De server gaf een fout: ${antwoord.status}`);
  process.exit(1);
}
const { berichten } = await antwoord.json();
const nieuweIds = new Set(berichten.map((b) => b.id));
const samen = [...berichten, ...alles.filter((b) => !nieuweIds.has(b.id))].sort((a, b) => b.id - a.id);

mkdirSync(map, { recursive: true });
writeFileSync(bewaard, JSON.stringify(samen, null, 2));

const regels = [
  '# Feedback van spelers',
  '',
  `Opgehaald op ${datum(new Date().toISOString())}: ${berichten.length} nieuw, ${samen.length} in totaal. Nieuwste bovenaan.`,
  '',
];
for (const b of samen) {
  const nieuw = nieuweIds.has(b.id) ? ' (nieuw)' : '';
  regels.push(`## ${datum(b.datum)} · ${b.naam || 'zonder naam'}${nieuw}`, '');
  regels.push(`Versie ${b.versie || '?'} · ${b.moment || '?'} · ${b.apparaat || '?'}`, '');
  regels.push(citaat(b.bericht), '');
}
writeFileSync(verslag, regels.join('\n'));
console.log(`${berichten.length} nieuw, ${samen.length} in totaal. Staat in _verslag/FEEDBACK.md`);
