// Opnames laden (sinds 0.13.1): kleine .kgl-bestanden in public/geluid/ (gemaakt met scripts/geluid-omzetten.mjs).
// - Formaat: "KGL1", metingen per seconde, aantal metingen, dan IMA-ADPCM (4 bits per meting). We pakken het hier zelf
//   uit, dus het werkt op elke telefoon (geen afhankelijkheid van wat de browser kan afspelen).
// - Ontbreekt een bestand of lukt laden niet, dan geeft dit null en speelt het spel gewoon door (zonder dat geluid,
//   of met het gemaakte geluid als terugval).
// - Het kampvuur: van de korte opname maken we een langere, naadloze lus. Stukjes uit de opname in wisselende volgorde,
//   zacht in elkaar overlopend, en het eind loopt zacht over in het begin. Zo is er geen gat en geen herhaling te horen.

const STAPPEN = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118,
  130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060,
  1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484,
  7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];
const INDEX_ERBIJ = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];

export interface Opname {
  metingen: Float32Array;
  rate: number;
}

/** Een .kgl-bestand uitpakken. Geeft null als het geen goed bestand is. */
export function pakUit(bytes: ArrayBuffer): Opname | null {
  if (bytes.byteLength < 12) return null;
  const kop = new DataView(bytes);
  const merk = String.fromCharCode(kop.getUint8(0), kop.getUint8(1), kop.getUint8(2), kop.getUint8(3));
  if (merk !== 'KGL1') return null;
  const rate = kop.getUint32(4, true);
  const n = kop.getUint32(8, true);
  const data = new Uint8Array(bytes, 12);
  if (data.length < Math.ceil(n / 2) || rate < 8000) return null;
  const uit = new Float32Array(n);
  let waarde = 0;
  let index = 0;
  for (let i = 0; i < n; i++) {
    const byte = data[i >> 1];
    const code = i % 2 === 0 ? byte & 15 : byte >> 4;
    const stap = STAPPEN[index];
    let verschil = stap >> 3;
    if (code & 4) verschil += stap;
    if (code & 2) verschil += stap >> 1;
    if (code & 1) verschil += stap >> 2;
    waarde += code & 8 ? -verschil : verschil;
    waarde = Math.max(-32768, Math.min(32767, waarde));
    index = Math.max(0, Math.min(88, index + INDEX_ERBIJ[code]));
    uit[i] = waarde / 32768;
  }
  return { metingen: uit, rate };
}

/** Een opname ophalen en uitpakken (null als het niet lukt: geen bestand, geen netwerk, kapot). */
export async function laadOpname(pad: string): Promise<Opname | null> {
  try {
    const antwoord = await fetch(pad);
    if (!antwoord.ok) return null;
    return pakUit(await antwoord.arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * Van een korte opname een lange, naadloze lus maken (`seconden` lang): stukjes van `stuk` seconden uit willekeurige
 * plekken, elk zacht in het volgende overlopend (gelijke sterkte), en het eind zacht over in het begin.
 */
export function maakNaadlozeLus(bron: Opname, seconden: number, stuk: [number, number] = [0.5, 0.9], overloop = 0.08): Float32Array {
  const { metingen, rate } = bron;
  const n = Math.floor(seconden * rate);
  const ol = Math.floor(overloop * rate);
  // Eén stukje extra aan het eind, dat straks over het begin heen valt.
  const uit = new Float32Array(n + ol);
  let plek = 0;
  let zaad = 12345;
  const kans = (): number => {
    zaad = (zaad * 1103515245 + 12345) & 0x7fffffff;
    return zaad / 0x7fffffff;
  };
  while (plek < n) {
    // Het eerste stukje begint vol (het overlopen naar het begin regelt de lus zelf); het laatste loopt vol door tot
    // voorbij het eind, zodat er bij het overlopen naar het begin geen dipje is.
    const eerste = plek === 0;
    let lengte = Math.floor((stuk[0] + kans() * (stuk[1] - stuk[0])) * rate);
    const laatste = plek + lengte >= n;
    if (laatste) lengte = uit.length - plek;
    const van = Math.floor(kans() * Math.max(1, metingen.length - lengte - ol));
    for (let i = 0; i < lengte + ol && plek + i < uit.length; i++) {
      // Gelijke sterkte bij het overlopen: in met sinus, uit met cosinus.
      const inDeel = !eerste && i < ol ? Math.sin((Math.PI / 2) * (i / ol)) : 1;
      const uitDeel = !laatste && i >= lengte ? Math.cos((Math.PI / 2) * ((i - lengte) / ol)) : 1;
      uit[plek + i] += metingen[(van + i) % metingen.length] * inDeel * uitDeel;
    }
    plek += lengte;
  }
  // Het stuk na n valt over het begin: zo loopt het eind naadloos door in het begin.
  const lus = uit.slice(0, n);
  for (let i = 0; i < ol; i++) {
    const t = i / ol;
    lus[i] = lus[i] * Math.sin((Math.PI / 2) * t) + uit[n + i] * Math.cos((Math.PI / 2) * t);
  }
  return lus;
}
