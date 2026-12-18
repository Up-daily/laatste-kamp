// Zet een WAV-opname om naar het kleine geluidsformaat van het spel (sinds 0.13.1).
//
// Gebruik:  node scripts/geluid-omzetten.mjs <invoer.wav> <uitvoer.kgl> [begin-seconden] [eind-seconden] [metingen-per-seconde]
//   (begin en eind: '-' = vanzelf inkorten tot het stuk waar geluid zit; metingen per seconde: standaard 22050)
//
// Tip (sinds 0.13.2): reken eerst met ffmpeg om naar mono 16-bit WAV op de goede snelheid, dat klinkt beter dan het
// eenvoudige omrekenen hieronder, bijvoorbeeld:  ffmpeg -i in.wav -ac 1 -ar 22050 -c:a pcm_s16le tussen.wav
//
// Wat het doet: naar mono, naar 22050 metingen per seconde, inkorten tot het stuk waar geluid zit (of tot begin en
// eind), zacht in- en uitfaden, op dezelfde sterkte zetten, en inpakken met IMA-ADPCM (4 bits per meting: 4 keer zo
// klein als gewone 16-bit WAV). Het spel pakt het zelf weer uit (src/systemen/geluidBestand.ts), dus het werkt op
// elke telefoon, ook op een iPhone. Er is geen extra programma nodig (geen ffmpeg).
//
// Bestandsopbouw .kgl: "KGL1" (4 tekens), metingen per seconde (uint32), aantal metingen (uint32), dan de ADPCM-bytes.

import fs from 'node:fs';
import { adpcmInpakken } from './adpcm.mjs';

const DOEL = Number(process.argv[6] ?? 22050);

function leesWav(pad) {
  const b = fs.readFileSync(pad);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${pad} is geen WAV`);
  let p = 12;
  let fmt = null;
  let data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4);
    const len = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { code: b.readUInt16LE(p + 8), kanalen: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') data = b.subarray(p + 8, p + 8 + len);
    p += 8 + len + (len % 2);
  }
  if (!fmt || !data || fmt.code !== 1) throw new Error(`${pad}: alleen gewone PCM-WAV`);
  const breed = fmt.bits / 8;
  const n = Math.floor(data.length / breed / fmt.kanalen);
  const uit = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let som = 0;
    for (let k = 0; k < fmt.kanalen; k++) {
      const o = (i * fmt.kanalen + k) * breed;
      if (fmt.bits === 16) som += data.readInt16LE(o) / 32768;
      else if (fmt.bits === 24) som += data.readIntLE(o, 3) / 8388608;
      else if (fmt.bits === 8) som += (data[o] - 128) / 128;
      else som += data.readInt32LE(o) / 2147483648;
    }
    uit[i] = som / fmt.kanalen;
  }
  return { rate: fmt.rate, metingen: uit };
}

/** Naar 22050: met een eenvoudig filter tegen ruis (gemiddelde over de stap) en lineair tussen twee metingen. */
function naarDoel(metingen, rate) {
  if (rate === DOEL) return metingen;
  const stap = rate / DOEL;
  const n = Math.floor(metingen.length / stap);
  const uit = new Float32Array(n);
  const breed = Math.max(1, Math.round(stap));
  for (let i = 0; i < n; i++) {
    const midden = i * stap;
    let som = 0;
    let tel = 0;
    for (let k = 0; k < breed; k++) {
      const j = Math.floor(midden) + k;
      if (j < metingen.length) {
        som += metingen[j];
        tel++;
      }
    }
    uit[i] = tel ? som / tel : 0;
  }
  return uit;
}

const [, , invoer, uitvoer, beginTekst, eindTekst] = process.argv;
if (!invoer || !uitvoer) {
  console.error('Gebruik: node scripts/geluid-omzetten.mjs <invoer.wav> <uitvoer.kgl> [begin] [eind]');
  process.exit(1);
}
const wav = leesWav(invoer);
let s = naarDoel(wav.metingen, wav.rate);

// Inkorten: opgegeven stuk, of anders het stuk waar geluid zit (boven 1,8% van de piek), met een randje.
let piek = 0;
for (const x of s) piek = Math.max(piek, Math.abs(x));
let a;
let e;
if (beginTekst !== undefined && beginTekst !== '-') {
  a = Math.floor(Number(beginTekst) * DOEL);
  e = eindTekst !== undefined && eindTekst !== '-' ? Math.floor(Number(eindTekst) * DOEL) : s.length;
} else {
  a = 0;
  e = s.length - 1;
  while (a < s.length && Math.abs(s[a]) < piek * 0.018) a++;
  while (e > a && Math.abs(s[e]) < piek * 0.018) e--;
  a = Math.max(0, a - Math.floor(0.01 * DOEL));
  e = Math.min(s.length, e + Math.floor(0.03 * DOEL));
}
s = s.slice(a, e);

// Op sterkte (piek 0,9) en zacht in en uit (5 ms), zodat er geen klik is.
piek = 0;
for (const x of s) piek = Math.max(piek, Math.abs(x));
const schaal = piek > 0 ? 0.9 / piek : 1;
const fade = Math.floor(0.005 * DOEL);
for (let i = 0; i < s.length; i++) {
  const rand = Math.min(1, i / fade, (s.length - 1 - i) / fade);
  s[i] *= schaal * rand;
}

const pcm = new Int16Array(s.length);
for (let i = 0; i < s.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(s[i] * 32767)));
const ingepakt = adpcmInpakken(pcm);
const kop = Buffer.alloc(12);
kop.write('KGL1', 0, 'ascii');
kop.writeUInt32LE(DOEL, 4);
kop.writeUInt32LE(pcm.length, 8);
fs.writeFileSync(uitvoer, Buffer.concat([kop, Buffer.from(ingepakt)]));
console.log(`${uitvoer}: ${(pcm.length / DOEL).toFixed(2)} s, ${((12 + ingepakt.length) / 1024).toFixed(1)} KB`);
