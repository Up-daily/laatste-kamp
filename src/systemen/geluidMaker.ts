// De geluiden van het spel, gemaakt met code (sinds 0.13.0). Geen bestanden: elk geluid is een klein recept dat
// eenmalig (bij de eerste tik op het scherm) wordt uitgerekend tot een geluidsfragment. Zo zijn er geen rechten van
// anderen, en kost het geen extra downloads. Bron van elk geluid: "zelf gemaakt met code, voor dit spel" (vrij).
//
// Stijl: grauw en droog, lage tonen, geen vrolijke piepjes. Alles mono, op 22050 metingen per seconde (klein).

export const METINGEN = 22050;

/** Een recept vult een lege reeks metingen (tussen -1 en 1). */
type Recept = (uit: Float32Array) => void;

// ---------------------------------------------------------------- bouwstenen

/** Vaste reeks "willekeurige" getallen, zodat elk geluid altijd hetzelfde klinkt. */
function maakRuis(zaad: number): () => number {
  let s = zaad >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

/** Eenvoudig laagdoorlaatfilter (maakt geluid doffer). `k` tussen 0 (dicht) en 1 (open). */
function laagdoorlaat(k: number): (x: number) => number {
  let y = 0;
  return (x) => (y += k * (x - y));
}

/** Hoogdoorlaat (haalt de bromtonen weg). */
function hoogdoorlaat(k: number): (x: number) => number {
  const laag = laagdoorlaat(k);
  return (x) => x - laag(x);
}

/** Afnemende sterkte: na `halfwaarde` seconden nog de helft. */
function verval(t: number, halfwaarde: number): number {
  return Math.exp((-0.6931 * t) / halfwaarde);
}

/** Zacht beginnen (in `aan` seconden) zodat er geen klik is. */
function aanloop(t: number, aan: number): number {
  return t < aan ? t / aan : 1;
}

/** Een toon met een paar boventonen die snel wegsterven (hout, metaal). */
function tik(uit: Float32Array, begin: number, tonen: readonly [number, number, number][], sterkte: number): void {
  const start = Math.floor(begin * METINGEN);
  // Na 12 halfwaarden is de klank weg (minder dan 1/4000): daar hoeft niet meer gerekend te worden (zuinig).
  const langst = Math.max(...tonen.map((x) => x[1]));
  const eind = Math.min(uit.length, start + Math.ceil(langst * 12 * METINGEN));
  for (let i = start; i < eind; i++) {
    const t = (i - start) / METINGEN;
    let s = 0;
    for (const [hz, halfwaarde, deel] of tonen) s += Math.sin(2 * Math.PI * hz * t) * verval(t, halfwaarde) * deel;
    uit[i] += s * sterkte * aanloop(t, 0.002);
  }
}

/** Een ruisstoot (klap, ritsel), door een laagdoorlaat met sterkte `k`. */
function stoot(uit: Float32Array, begin: number, duur: number, halfwaarde: number, k: number, sterkte: number, zaad: number): void {
  const ruis = maakRuis(zaad);
  const filter = laagdoorlaat(k);
  const start = Math.floor(begin * METINGEN);
  const eind = Math.min(uit.length, start + Math.floor(duur * METINGEN));
  for (let i = start; i < eind; i++) {
    const t = (i - start) / METINGEN;
    uit[i] += filter(ruis()) * verval(t, halfwaarde) * sterkte * aanloop(t, 0.001);
  }
}

/** Een lage plof: een toon die snel zakt (van `van` naar `naar` Hz). */
function plof(uit: Float32Array, begin: number, van: number, naar: number, halfwaarde: number, sterkte: number): void {
  const start = Math.floor(begin * METINGEN);
  const eind = Math.min(uit.length, start + Math.ceil(halfwaarde * 12 * METINGEN));
  let fase = 0;
  for (let i = start; i < eind; i++) {
    const t = (i - start) / METINGEN;
    const hz = naar + (van - naar) * Math.exp(-t * 25);
    fase += (2 * Math.PI * hz) / METINGEN;
    uit[i] += Math.sin(fase) * verval(t, halfwaarde) * sterkte * aanloop(t, 0.002);
  }
}

/** Een zachte, lage toon die aanzwelt en weer wegzakt (dag en nacht, vondst). */
function toon(uit: Float32Array, begin: number, hz: number, duur: number, sterkte: number, golf: 'sinus' | 'driehoek' = 'sinus'): void {
  const start = Math.floor(begin * METINGEN);
  const eind = Math.min(uit.length, start + Math.floor(duur * METINGEN));
  for (let i = start; i < eind; i++) {
    const t = (i - start) / METINGEN;
    const p = (hz * t) % 1;
    const g = golf === 'sinus' ? Math.sin(2 * Math.PI * p) : 1 - 4 * Math.abs(p - 0.5);
    // Zacht aan, en tegen het eind weg.
    const omhul = Math.min(1, t / 0.04) * Math.min(1, (duur - t) / (duur * 0.6));
    uit[i] += g * sterkte * omhul;
  }
}

/** Een zombie die kreunt: een lage, schurende stem met trilling, door een dof filter. */
function stem(uit: Float32Array, begin: number, duur: number, hz: number, zakt: number, sterkte: number, zaad: number): void {
  const ruis = maakRuis(zaad);
  const filter = laagdoorlaat(0.08);
  const start = Math.floor(begin * METINGEN);
  const eind = Math.min(uit.length, start + Math.floor(duur * METINGEN));
  let fase = 0;
  for (let i = start; i < eind; i++) {
    const t = (i - start) / METINGEN;
    const f = hz * (1 - zakt * (t / duur)) * (1 + 0.04 * Math.sin(2 * Math.PI * 5.5 * t) + 0.02 * ruis());
    fase += f / METINGEN;
    const zaag = (fase % 1) * 2 - 1; // schurend
    const omhul = Math.min(1, t / 0.15) * Math.min(1, (duur - t) / 0.35);
    uit[i] += filter(zaag + 0.35 * ruis()) * omhul * sterkte;
  }
}

// ---------------------------------------------------------------- de recepten

const recepten = {
  /** Pistoolschot: een harde knal met een korte, doffe galm. */
  schot: (u) => {
    stoot(u, 0, 0.06, 0.008, 0.9, 1.0, 11);
    plof(u, 0, 160, 45, 0.05, 0.9);
    stoot(u, 0.01, 0.5, 0.09, 0.12, 0.45, 12);
  },
  /** Messlag: een korte zwiep door de lucht en een doffe tik. */
  mes: (u) => {
    const ruis = maakRuis(21);
    const hoog = hoogdoorlaat(0.3);
    for (let i = 0; i < u.length; i++) {
      const t = i / METINGEN;
      const golf = Math.sin(Math.PI * Math.min(1, t / 0.11));
      u[i] += hoog(ruis()) * golf * 0.35 * (t < 0.11 ? 1 : 0);
    }
    stoot(u, 0.09, 0.05, 0.01, 0.4, 0.5, 22);
  },
  /** Bijl op een zombie: zwaarder, een natte klap. */
  bijl: (u) => {
    stoot(u, 0, 0.08, 0.015, 0.35, 0.8, 31);
    plof(u, 0, 140, 60, 0.04, 0.9);
  },
  /** Hakken in een boom: een houten tok met een korte nagalm. */
  hakken: (u) => {
    stoot(u, 0, 0.03, 0.004, 0.8, 0.7, 41);
    tik(u, 0, [[310, 0.03, 1], [520, 0.02, 0.5], [870, 0.01, 0.25]], 0.7);
  },
  /** Een boom valt om: eerst kraken, dan een zware, ruisende klap. */
  boomValt: (u) => {
    const ruis = maakRuis(51);
    const dof = laagdoorlaat(0.2);
    // Kraken: korte, onregelmatige tikjes die sneller worden.
    let volgende = 0;
    let n = 0;
    while (volgende < 0.7) {
      tik(u, volgende, [[180 + (n % 3) * 40, 0.008, 1], [420, 0.005, 0.4]], 0.35);
      volgende += 0.09 * (1 - volgende) + 0.015 * (1 + ruis());
      n++;
    }
    for (let i = 0; i < u.length; i++) {
      const t = i / METINGEN - 0.75;
      if (t > 0) u[i] += dof(ruis()) * verval(t, 0.22) * 1.1 * aanloop(t, 0.01);
    }
    plof(u, 0.75, 90, 35, 0.15, 0.9);
  },
  /** Zombie kreunt (drie varianten, zodat het niet steeds hetzelfde is). */
  kreun1: (u) => stem(u, 0, 1.1, 92, 0.15, 0.5, 61),
  kreun2: (u) => stem(u, 0, 1.4, 78, 0.25, 0.5, 62),
  kreun3: (u) => {
    stem(u, 0, 0.5, 105, 0.1, 0.45, 63);
    stem(u, 0.45, 0.8, 84, 0.3, 0.5, 64);
  },
  /** Zombie geraakt: een korte, natte plof. */
  geraakt: (u) => {
    stoot(u, 0, 0.07, 0.012, 0.25, 0.7, 71);
    plof(u, 0, 110, 70, 0.03, 0.5);
  },
  /** Zombie valt neer: een natte klap en een laatste, wegzakkende grom. */
  dood: (u) => {
    stoot(u, 0, 0.12, 0.03, 0.2, 0.8, 81);
    plof(u, 0, 100, 40, 0.06, 0.6);
    stem(u, 0.03, 0.45, 70, 0.4, 0.35, 82);
  },
  /** Kampvuur (lus van 3 seconden): een zacht geruis met losse knispers. */
  vuur: (u) => {
    const ruis = maakRuis(91);
    const dof = laagdoorlaat(0.03);
    for (let i = 0; i < u.length; i++) u[i] += dof(ruis()) * 0.5;
    const kans = maakRuis(92);
    let t = 0.02;
    while (t < 2.95) {
      tik(u, t, [[1800 + kans() * 900, 0.002, 1], [3200, 0.001, 0.5]], 0.12 + 0.1 * Math.abs(kans()));
      t += 0.03 + 0.12 * Math.abs(kans());
    }
    // Begin en eind van de lus zacht in elkaar laten overlopen (geen tik bij het herhalen).
    const rand = Math.floor(0.05 * METINGEN);
    for (let i = 0; i < rand; i++) {
      const d = i / rand;
      u[i] *= d;
      u[u.length - 1 - i] *= d;
    }
  },
  /** Looten klaar: ritselen in kleren en spullen. */
  looten: (u) => {
    const ruis = maakRuis(101);
    const band = hoogdoorlaat(0.15);
    const dof = laagdoorlaat(0.5);
    for (let i = 0; i < u.length; i++) {
      const t = i / METINGEN;
      const ritsel = 0.5 + 0.5 * Math.sin(2 * Math.PI * 9 * t + Math.sin(2 * Math.PI * 3 * t) * 2);
      u[i] += dof(band(ruis())) * ritsel * 0.5 * Math.min(1, (0.45 - t) / 0.15);
    }
  },
  /** Vondsten: een lage, gedempte klank; hoe zeldzamer, hoe meer tonen en hoe langer (mineur, niet vrolijk). */
  vondst_gewoon: (u) => {
    toon(u, 0, 196, 0.7, 0.35);
    toon(u, 0, 392, 0.5, 0.1);
  },
  vondst_ongewoon: (u) => {
    toon(u, 0, 196, 0.6, 0.3);
    toon(u, 0.16, 233, 0.8, 0.3);
  },
  vondst_zeldzaam: (u) => {
    toon(u, 0, 196, 0.6, 0.28);
    toon(u, 0.15, 233, 0.6, 0.28);
    toon(u, 0.3, 294, 1.0, 0.3);
  },
  vondst_episch: (u) => {
    toon(u, 0, 147, 1.6, 0.25, 'driehoek');
    toon(u, 0.12, 220, 0.6, 0.25);
    toon(u, 0.26, 262, 0.6, 0.25);
    toon(u, 0.4, 330, 1.2, 0.28);
  },
  vondst_legendarisch: (u) => {
    toon(u, 0, 110, 2.0, 0.3, 'driehoek');
    toon(u, 0.1, 220, 0.6, 0.22);
    toon(u, 0.24, 262, 0.6, 0.22);
    toon(u, 0.38, 330, 0.6, 0.22);
    toon(u, 0.55, 440, 1.4, 0.26);
    toon(u, 0.55, 880, 1.0, 0.05);
  },
  /** Hout neerleggen: een houten klak. */
  houtLeggen: (u) => {
    tik(u, 0, [[240, 0.02, 1], [400, 0.012, 0.6], [660, 0.008, 0.3]], 0.6);
    stoot(u, 0, 0.02, 0.004, 0.6, 0.3, 111);
  },
  /** Een stuk is af: twee hamerslagen. */
  stukAf: (u) => {
    for (const b of [0, 0.17]) {
      tik(u, b, [[520, 0.03, 1], [1100, 0.015, 0.4]], 0.5);
      stoot(u, b, 0.02, 0.003, 0.9, 0.35, 121);
    }
  },
  /** Een lap neerleggen: een zachte stoffen flap. */
  lap: (u) => stoot(u, 0, 0.12, 0.03, 0.15, 0.4, 131),
  /** Eten: een blikje dat opengaat (metalen tik en een kort gesis). */
  eten: (u) => {
    tik(u, 0, [[1250, 0.03, 1], [1830, 0.02, 0.6], [2950, 0.01, 0.3]], 0.3);
    const ruis = maakRuis(141);
    const hoog = hoogdoorlaat(0.5);
    for (let i = Math.floor(0.05 * METINGEN); i < u.length; i++) {
      const t = i / METINGEN - 0.05;
      u[i] += hoog(ruis()) * verval(t, 0.06) * 0.2;
    }
  },
  /** Level up: twee lage hoorntonen omhoog. */
  levelUp: (u) => {
    toon(u, 0, 165, 0.5, 0.3, 'driehoek');
    toon(u, 0.22, 247, 0.8, 0.32, 'driehoek');
  },
  /** De nacht valt: een lage, dreigende bromtoon die aanzwelt. */
  nacht: (u) => {
    toon(u, 0, 55, 3.0, 0.45);
    toon(u, 0, 82, 3.0, 0.2);
    toon(u, 0.6, 58, 2.4, 0.2, 'driehoek');
    stoot(u, 0, 3.0, 1.4, 0.01, 0.4, 151);
  },
  /** De zon komt op: wind die gaat liggen en twee rustige, open tonen. */
  dag: (u) => {
    stoot(u, 0, 2.4, 0.8, 0.02, 0.4, 161);
    toon(u, 0.2, 147, 2.0, 0.18);
    toon(u, 0.5, 220, 1.8, 0.16);
  },
} satisfies Record<string, Recept>;

export type GeluidNaam = keyof typeof recepten;

/** Hoe lang elk geluid duurt (seconden). */
const duur: Record<GeluidNaam, number> = {
  schot: 0.6,
  mes: 0.18,
  bijl: 0.25,
  hakken: 0.22,
  boomValt: 1.7,
  kreun1: 1.15,
  kreun2: 1.45,
  kreun3: 1.3,
  geraakt: 0.15,
  dood: 0.5,
  vuur: 3.0,
  looten: 0.45,
  vondst_gewoon: 0.75,
  vondst_ongewoon: 1.0,
  vondst_zeldzaam: 1.35,
  vondst_episch: 1.7,
  vondst_legendarisch: 2.1,
  houtLeggen: 0.12,
  stukAf: 0.3,
  lap: 0.14,
  eten: 0.3,
  levelUp: 1.05,
  nacht: 3.0,
  dag: 2.5,
};

export const geluidNamen = Object.keys(recepten) as GeluidNaam[];

/** Reken één geluid uit. Daarna wordt het niet meer opnieuw gemaakt. */
export function maakGeluid(naam: GeluidNaam): Float32Array {
  const uit = new Float32Array(Math.ceil(duur[naam] * METINGEN));
  recepten[naam](uit);
  // Niet harder dan 0,9 (geen kraak), en eindig op stilte.
  let max = 0;
  for (const x of uit) max = Math.max(max, Math.abs(x));
  const schaal = max > 0.9 ? 0.9 / max : 1;
  const staart = Math.min(uit.length, Math.floor(0.01 * METINGEN));
  for (let i = 0; i < uit.length; i++) {
    const v = uit.length - 1 - i < staart ? (uit.length - 1 - i) / staart : 1;
    uit[i] *= schaal * (naam === 'vuur' ? 1 : v);
  }
  return uit;
}
