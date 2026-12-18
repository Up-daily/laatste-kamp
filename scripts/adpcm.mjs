// IMA-ADPCM: 4 bits per meting (sinds 0.13.1). Inpakken gebeurt hier (bij het omzetten); uitpakken doet het spel
// met precies dezelfde rekenregels (src/systemen/geluidBestand.ts). Eén blok, zonder tussenkoppen.

export const STAPPEN = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118,
  130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060,
  1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484,
  7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];
export const INDEX_ERBIJ = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];

/** Eén code van 4 bits terug naar een meting; geeft de nieuwe stand terug. */
export function uitpakStap(code, stand) {
  const stap = STAPPEN[stand.index];
  let verschil = stap >> 3;
  if (code & 4) verschil += stap;
  if (code & 2) verschil += stap >> 1;
  if (code & 1) verschil += stap >> 2;
  stand.waarde += code & 8 ? -verschil : verschil;
  stand.waarde = Math.max(-32768, Math.min(32767, stand.waarde));
  stand.index = Math.max(0, Math.min(88, stand.index + INDEX_ERBIJ[code]));
  return stand.waarde;
}

/** Int16Array -> bytes (twee metingen per byte, eerst de lage helft). */
export function adpcmInpakken(pcm) {
  const uit = new Uint8Array(Math.ceil(pcm.length / 2));
  const stand = { waarde: 0, index: 0 };
  for (let i = 0; i < pcm.length; i++) {
    const stap = STAPPEN[stand.index];
    let verschil = pcm[i] - stand.waarde;
    let code = 0;
    if (verschil < 0) {
      code = 8;
      verschil = -verschil;
    }
    if (verschil >= stap) {
      code |= 4;
      verschil -= stap;
    }
    if (verschil >= stap >> 1) {
      code |= 2;
      verschil -= stap >> 1;
    }
    if (verschil >= stap >> 2) code |= 1;
    // Met dezelfde regels als het uitpakken verder rekenen, zodat inpakken en uitpakken precies gelijk lopen.
    uitpakStap(code, stand);
    if (i % 2 === 0) uit[i >> 1] = code;
    else uit[i >> 1] |= code << 4;
  }
  return uit;
}
