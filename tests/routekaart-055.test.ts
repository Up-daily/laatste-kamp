// De routekaart verdeeld over een paar beelden, en na een brug of kanaal alleen dat stukje land opnieuw (0.55.0, deel B).
import { describe, expect, it } from 'vitest';
import { startSpel } from './spel';
import { instellingen, kaartMaat } from '../src/config/instellingen';
import { Gebieden } from '../src/systemen/gebieden';
import { LandRaster } from '../src/systemen/landraster';
import { Landschap, landschap } from '../src/systemen/landschap';
import { Stroming, type StroomMuur } from '../src/systemen/stroming';

/** Toeval met een vast begin: elke keer dezelfde proef. */
function toeval(zaad: number): () => number {
  let s = zaad;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** De gewone, langzame manier: vanaf één vakje alles aflopen wat eraan vastzit. */
function loopAf(open: (i: number) => boolean, breed: number, hoog: number, begin: number): Uint8Array {
  const bij = new Uint8Array(breed * hoog);
  const rij: number[] = [];
  const zet = (i: number) => {
    if (bij[i] || !open(i)) return;
    bij[i] = 1;
    rij.push(i);
  };
  zet(begin);
  for (let k = 0; k < rij.length; k++) {
    const i = rij[k];
    const x = i % breed;
    if (x > 0) zet(i - 1);
    if (x < breed - 1) zet(i + 1);
    if (i >= breed) zet(i - breed);
    if (i < (hoog - 1) * breed) zet(i + breed);
  }
  return bij;
}

const midden = { x: kaartMaat.breedte / 2, y: kaartMaat.hoogte / 2 };
/** Een kaart zonder water en bergen. */
const vlakte = { versie: 0, hard: () => false };

/** Een ring van muren om het midden, met een opening als \`open\` waar is. */
function ring(straal: number, open: boolean): StroomMuur[] {
  const muren: StroomMuur[] = [];
  const n = 16;
  const p = (i: number) => ({ x: midden.x + Math.cos((i / n) * Math.PI * 2) * straal, y: midden.y + Math.sin((i / n) * Math.PI * 2) * straal });
  for (let i = open ? 1 : 0; i < n; i++) muren.push({ ax: p(i).x, ay: p(i).y, bx: p(i + 1).x, by: p(i + 1).y, af: true, leven: 100 });
  return muren;
}

/** Alle afstanden op de kaart. */
function afstanden(st: Stroming): number[] {
  const uit: number[] = [];
  for (let y = st.cel / 2; y < kaartMaat.hoogte; y += st.cel) for (let x = st.cel / 2; x < kaartMaat.breedte; x += st.cel) uit.push(st.afstandBij(x, y));
  return uit;
}

describe('Gebieden', () => {
  it('zegt hetzelfde als alles aflopen, op allerlei willekeurige rasters', () => {
    const w = toeval(7);
    for (let keer = 0; keer < 40; keer++) {
      const breed = 5 + Math.floor(w() * 40);
      const hoog = 5 + Math.floor(w() * 40);
      const deel = 0.15 + w() * 0.5;
      const vakken = new Uint8Array(breed * hoog).map(() => (w() < deel ? 1 + Math.floor(w() * 2) : 0));
      const g = new Gebieden(breed, hoog);
      for (const open of [1, 5]) {
        g.vul(vakken, open);
        const begin = Math.floor(w() * vakken.length);
        const bij = loopAf((i) => ((open >> vakken[i]) & 1) === 1, breed, hoog, begin);
        for (let i = 0; i < vakken.length; i++) expect(g.verbonden(begin, i)).toBe(bij[i] === 1);
      }
    }
  });
});

describe('Het harde land', () => {
  it('klopt na elke brug, elk kanaal en elke tunnel, ook als er weer iets weggaat', () => {
    const land = new Landschap();
    const w = toeval(11);
    const rasters = [32, 16].map((cel) => new LandRaster(land, cel, kaartMaat.breedte / cel, kaartMaat.hoogte / cel));
    const plek = () => ({ x: midden.x + (w() - 0.5) * 3600, y: midden.y + (w() - 0.5) * 3600 });
    const vlak = () => {
      const p = plek();
      return { cx: p.x, cy: p.y, hoek: w() * Math.PI, halfLang: 40 + w() * 120, halfBreed: 20 + w() * 20 };
    };
    const stuk = () => {
      const p = plek();
      const h = w() * Math.PI * 2;
      return { ax: p.x, ay: p.y, bx: p.x + Math.cos(h) * 60, by: p.y + Math.sin(h) * 60 };
    };
    for (const [bruggen, kanalen, tunnels] of [[0, 0, 0], [3, 0, 0], [3, 12, 0], [1, 12, 5], [0, 4, 5], [0, 0, 0]]) {
      land.zetBruggen(Array.from({ length: bruggen }, vlak));
      land.zetKanalen(Array.from({ length: kanalen }, stuk), instellingen.gracht.breedte / 2);
      land.zetTunnels(Array.from({ length: tunnels }, vlak));
      for (const [n, cel] of [32, 16].entries()) {
        const r = rasters[n];
        r.bij();
        const breed = kaartMaat.breedte / cel;
        let fout = 0;
        for (let i = 0; i < r.hard.length; i++) if ((r.hard[i] === 1) !== land.hard(((i % breed) + 0.5) * cel, (Math.floor(i / breed) + 0.5) * cel)) fout++;
        expect(fout).toBe(0);
        // Verandert er niets, dan hoeft er ook niets opnieuw.
        expect(r.bij()).toHaveLength(0);
      }
    }
  });

  it('weet nog steeds precies wat vanaf het vuur te bereiken is', () => {
    const land = new Landschap();
    // Een brug recht over de rivier: zoek een plek waar het water hooguit 200 breed is.
    let brug = null;
    for (let x = midden.x - 1500; x < midden.x + 1500 && !brug; x += 40) {
      for (let y = midden.y - 1500; y < midden.y + 1500 && !brug; y += 40) {
        if (land.op(x, y) !== 1) continue;
        if (land.hard(x, y - 100) || land.hard(x, y + 100) || land.bereikbaar(x, y - 100) === land.bereikbaar(x, y + 100)) continue;
        brug = { cx: x, cy: y, hoek: Math.PI / 2, halfLang: 130, halfBreed: 30 };
      }
    }
    expect(brug).not.toBeNull();
    const tel = () => {
      const cel = 16;
      const breed = kaartMaat.breedte / cel;
      const plek = (i: number) => [((i % breed) + 0.5) * cel, (Math.floor(i / breed) + 0.5) * cel] as const;
      const begin = Math.floor(midden.y / cel) * breed + Math.floor(midden.x / cel);
      const bij = loopAf((i) => land.opBrug(...plek(i)) || !land.raaktHard(...plek(i), 10), breed, breed, begin);
      let fout = 0;
      let aantal = 0;
      for (let i = 0; i < bij.length; i++) {
        if (land.bereikbaar(...plek(i)) !== (bij[i] === 1)) fout++;
        aantal += bij[i];
      }
      expect(fout).toBe(0);
      return aantal;
    };
    const zonder = tel();
    land.zetBruggen([brug as NonNullable<typeof brug>]);
    expect(tel()).toBeGreaterThan(zonder);
    land.zetBruggen([]);
    expect(tel()).toBe(zonder);
  });
});

describe('De routekaart', () => {
  it('wordt verdeeld uitgerekend, en komt op precies hetzelfde uit', () => {
    const muren = ring(300, true);
    const ineens = new Stroming(midden, landschap, () => muren);
    ineens.werkBij();
    const verdeeld = new Stroming(midden, landschap, () => muren);
    verdeeld.nodig();
    let beelden = 0;
    while (!verdeeld.isBij && beelden < 1000) {
      verdeeld.reken(500);
      beelden++;
      if (!verdeeld.isBij) expect(verdeeld.keer).toBe(0);
    }
    // Hooguit 500 vakjes per beeld: bij duizenden vakjes zijn dat veel beelden.
    expect(beelden).toBeGreaterThan(10);
    expect(verdeeld.keer).toBe(1);
    expect(afstanden(verdeeld)).toEqual(afstanden(ineens));
  });

  it('blijft de oude tot de nieuwe af is, en begint daarna opnieuw als er intussen weer iets veranderde', () => {
    const muren = ring(300, false);
    const st = new Stroming(midden, vlakte, () => muren);
    st.werkBij();
    const p = { x: midden.x + 420, y: midden.y };
    const dicht = st.afstandBij(p.x, p.y);
    // Er gaat een stuk muur kapot.
    muren[0].af = false;
    st.veranderd();
    st.nodig();
    let beelden = 0;
    let nogEen = 0;
    while (!st.isBij && beelden < 1000) {
      const keer = st.keer;
      st.reken(1000);
      beelden++;
      if (keer === 1 && st.keer === 1) expect(st.afstandBij(p.x, p.y)).toBe(dicht);
      if (beelden === 3) {
        // Halverwege gaat er nog een stuk kapot: eerst deze kaart af, dan nog een.
        muren[8].af = false;
        st.veranderd();
        st.nodig();
        nogEen = st.keer;
      }
    }
    expect(nogEen).toBe(1);
    expect(st.keer).toBe(3);
    expect(st.afstandBij(p.x, p.y)).toBeLessThan(dicht);
    const vers = new Stroming(midden, vlakte, () => muren);
    vers.werkBij();
    expect(afstanden(st)).toEqual(afstanden(vers));
  });

  it('kost niets als niemand hem gebruikt', () => {
    let gevraagd = 0;
    const st = new Stroming(midden, vlakte, () => {
      gevraagd++;
      return [];
    });
    st.werkBij();
    expect(gevraagd).toBe(1);
    st.veranderd();
    for (let i = 0; i < 50; i++) expect(st.reken(3000)).toBe(3000);
    expect(gevraagd).toBe(1);
    expect(st.keer).toBe(1);
  });

  it('gaat er in het spel een muur kapot, dan is de nieuwe kaart er na een paar beelden en volgt elke zombie hem', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    s.ommuringRondVuur();
    s.bouw.lichtBij = () => null;
    s.startNacht();
    s.zombieSchade = false;
    s.held.kogels = 0;
    t.stap(30);
    s.extraZombies(40);
    let n = 0;
    while (!s.stroming.isBij && n++ < 60) t.stap(1);
    expect(s.stroming.isBij).toBe(true);
    const keer = s.stroming.keer;
    const muur = s.bouw.lijst.find((b: any) => b.soort === 'muur' && b.af && !b.poort);
    s.bouw.raak(muur, 1e9);
    // In dit beeld nog niet: dan zou alles in één keer moeten.
    t.stap(1);
    expect(s.stroming.keer).toBe(keer);
    expect(s.stroming.isBij).toBe(false);
    for (n = 1; n < 40 && s.stroming.keer === keer; n++) t.stap(1);
    expect(s.stroming.keer).toBe(keer + 1);
    expect(n).toBeGreaterThan(3);
    // En binnen een paar beelden heeft elke zombie op zijn route de nieuwe kaart gelezen.
    t.stap(instellingen.stroming.nieuweKaartBeelden);
    const op = s.zombies.lijst.filter((z: any) => z.actief && !z.sluip && z.doel === 'vuur' && !z.vrijeWeg && z.routeVak >= 0 && !z.slaat && !z.slaatGebouw);
    expect(op.length).toBeGreaterThan(5);
    for (const z of op) expect(z.routeKeer).toBe(s.stroming.keer);
  });
});
