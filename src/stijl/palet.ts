// HET kleurenpalet "Asfalt en kampvuur".
// Dit is de ENIGE plek waar kleuren staan. Elders in de code gebruik je palet.naam.
// De stijlcontrole (npm run stijl) keurt elke andere kleur af.

function kleur(hex: string) {
  return {
    /** Als tekst, bijvoorbeeld voor teksten in het spel. */
    hex,
    /** Als getal, zoals Phaser het graag heeft voor vormen. */
    getal: Number.parseInt(hex.slice(1), 16),
  } as const;
}

export const palet = {
  nachtzwart: kleur('#0E0F10'), // achtergrond, donkerte 's nachts
  asfalt: kleur('#1D1F1E'), //     wegen, donkere vlakken, de kaart
  beton: kleur('#4A4C47'), //      muren, gebouwen, rasterlijnen
  mosgrauw: kleur('#2E3628'), //   gras, ondergrond
  aarde: kleur('#4B3D2E'), //      zandpaden, kampgrond
  hout: kleur('#6E4B2C'), //       borden, houten muren, menu's
  oudPapier: kleur('#D6CBB0'), //  tekst, briefjes
  kampvuur: kleur('#E8842A'), //   vuur, licht, belangrijke knoppen
  gloed: kleur('#F3C25B'), //      vonken, munten, felste licht
  zombiegroen: kleur('#7A8B4C'), // zombies
  roest: kleur('#8E3B25'), //      schade, gevaar, levensbalk
  bot: kleur('#B9B29E'), //        de held (fase 1)
  blauwdruk: kleur('#5E8FB8'), //  bouwtekeningen (doorschijnend), de bouwgrens tijdens het bouwen
  wit: kleur('#F4F1E8'), //        zeldzaamheid "gewoon" (sinds 0.9.0)
  bladgroen: kleur('#6DBA4F'), //  zeldzaamheid "ongewoon" (sinds 0.9.0; zombiegroen blijft van de zombies)
  paars: kleur('#9B5FC0'), //      zeldzaamheid "episch" (sinds 0.9.0)
  helderblauw: kleur('#2F6FE8'), // zeldzaamheid "zeldzaam" (sinds 0.10.0; blauwdruk leek te veel op wit)
} as const;

export type Kleur = (typeof palet)[keyof typeof palet];

/** De kleur van elke zeldzaamheid (de gloed bij een vondst, later de rand van een voorwerpkaart). */
export const zeldzaamheidKleur = {
  gewoon: palet.wit,
  ongewoon: palet.bladgroen,
  zeldzaam: palet.helderblauw,
  episch: palet.paars,
  legendarisch: palet.kampvuur,
} as const;

/** Een paletkleur met doorzichtigheid, als CSS-tekst (voor kleurverlopen in gloed). */
export function doorzichtig(k: Kleur, alpha: number): string {
  const r = (k.getal >> 16) & 255;
  const g = (k.getal >> 8) & 255;
  const b = k.getal & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Twee paletkleuren gemengd (t = 0: alleen a, t = 1: alleen b), als CSS-tekst. Voor geschilderde tussentinten in de
 * iconen (sinds 0.15.0): zo blijft alles uit het palet afgeleid.
 */
export function meng(a: Kleur, b: Kleur, t: number, alpha = 1): string {
  const kanaal = (k: Kleur, schuif: number) => (k.getal >> schuif) & 255;
  const m = (schuif: number) => Math.round(kanaal(a, schuif) * (1 - t) + kanaal(b, schuif) * t);
  return `rgba(${m(16)}, ${m(8)}, ${m(0)}, ${alpha})`;
}

/** Twee paletkleuren gemengd, als kleur (met getal en tekst), om verder mee te mengen (sinds 0.15.0). */
export function mengKleur(a: Kleur, b: Kleur, t: number): Kleur {
  const m = (schuif: number) => Math.round(((a.getal >> schuif) & 255) * (1 - t) + ((b.getal >> schuif) & 255) * t);
  const getal = (m(16) << 16) | (m(8) << 8) | m(0);
  return { hex: `#${getal.toString(16).padStart(6, '0')}`, getal } as unknown as Kleur;
}
