// Balans-simulatie van de eerste dagen (voorbereiding op B9, sinds 0.19.1).
//
// Een eenvoudige computerspeler speelt de nachten en dagen 1 tot en met 8, met de echte getallen uit
// src/config/instellingen.ts en src/config/wapens.ts (rechtstreeks ingelezen: verander je daar iets, dan rekent dit
// script vanzelf mee). Er is geen beeld: elke nacht en dag is een paar sommetjes.
//
// Let op: dit is een MODEL, niet het echte spel. Wat de speler in een nacht klaarspeelt (hoeveel zombies hij doodt,
// hoe lang een zombie op het vuur slaat) is een aanname. Die aannames staan hieronder bij elkaar (AANNAMES), zodat je
// ze kunt bijstellen. De spelregels zelf (eten per nacht, buit, honger, kosten, overlevenden) volgen het spel.
//
// Draaien:  node scripts/balans-simulatie.mjs                    (20 keer per spelertype)
//           node scripts/balans-simulatie.mjs 100                (vaker)
//           node scripts/balans-simulatie.mjs 20 --vuurHerstel   (probeer: het vuur is elke ochtend weer helemaal heel)
//           node scripts/balans-simulatie.mjs 20 --zonderHerstel (zoals tot 0.20.0: het vuur herstelt nooit)
//
// Sinds 0.20.0 rekent het script met het herstellende vuur (overdag vanzelf tot de helft, en stammen erin tot vol)
// en met 1 lap per verslagen zombie (die regels staan in instellingen.ts; het script volgt ze vanzelf).
//           node scripts/balans-simulatie.mjs 20 --aanVuur=5     (probeer: zombies slaan korter op het vuur)
//           node scripts/balans-simulatie.mjs 20 --bijlOpDag=3   (probeer: de eerste hakbijl op een andere dag)
// Uitvoer:  een tabel per spelertype op het scherm, en _verslag/balans-simulatie.md.

import { writeFileSync, mkdirSync } from 'node:fs';
import { instellingen } from '../src/config/instellingen.ts';
import { wapens } from '../src/config/wapens.ts';

const I = instellingen;
const KEER = Number(process.argv.find((a) => /^\d+$/.test(a))) || 20;
const VUUR_HERSTEL = process.argv.includes('--vuurHerstel');
const ZONDER_HERSTEL = process.argv.includes('--zonderHerstel');
const AAN_VUUR = Number(process.argv.find((a) => a.startsWith('--aanVuur='))?.split('=')[1]) || null;
// Sinds 0.24.0: probeer een andere dag voor de eerste hakbijl (standaard held.bijlOpDag uit instellingen.ts).
const BIJL_ARG = Number(process.argv.find((a) => a.startsWith('--bijlOpDag='))?.split('=')[1]) || null;
const BIJL_DAG = BIJL_ARG ?? I.held.bijlOpDag;
const DAGEN = 8;

// ---------------------------------------------------------------------------------------------- aannames (model)
const AANNAMES = {
  // Wie niet gedood wordt, komt bij het kamp. De helft gaat op de held af, de helft slaat op het vuur, gemiddeld zo
  // lang voor de held of een overlevende hem alsnog neerlegt of de zon opkomt.
  deelNaarVuur: 0.5,
  secondenAanVuur: AAN_VUUR ?? 10,
  secondenAanHeld: 4,
  // Een ring muur (af) houdt zoveel van de zombies tegen die anders bij het vuur komen (ze slaan op de muur).
  muurTegen: 0.85,
  // Een overlevende raakt met zoveel van zijn schoten.
  overlevendeRaakt: 0.7,
  // Zonder muur: kans per overlevende per nacht dat hij door zombies sterft, keer het deel zombies dat doorkomt.
  overlevendeKwetsbaar: 0.3,
  // Hoe lang (seconden) loopt de held heen en weer tussen bos en bouwplek per stam (lopen en neerleggen).
  loopPerStam: 4.5,
  // Een tekening af maken kost lopen: per bouwwerk zoveel seconden extra.
  loopPerBouwwerk: 6,
  // Een stam naar het vuur brengen: hakken en oppakken zoals altijd, maar het vuur staat midden in het kamp, dus het
  // lopen is korter dan naar een bouwplek aan de rand (zoveel keer de gewone looptijd).
  loopNaarVuur: 0.7,
};

// ---------------------------------------------------------------------------------------------- spelertypen
const SPELERS = {
  // vuurVol (sinds 0.20.0): tot welk deel de speler het vuur met hout bijvult (eerst het vuur, daarna bouwen).
  goed: { naam: 'Goed', doodt: 0.95, spreiding: 0.04, loot: 1.0, mis: 1.15, houtSeconden: 200, bouwVanaf: 0, ringDoel: 1.0, vuurVol: 1.0 },
  gemiddeld: { naam: 'Gemiddeld', doodt: 0.7, spreiding: 0.08, loot: 0.85, mis: 1.35, houtSeconden: 140, bouwVanaf: 1, ringDoel: 0.6, vuurVol: 0.8 },
  slecht: { naam: 'Slecht', doodt: 0.4, spreiding: 0.1, loot: 0.5, mis: 1.7, houtSeconden: 80, bouwVanaf: 2, ringDoel: 0.3, vuurVol: 0.6 },
};

// ---------------------------------------------------------------------------------------------- hulp
const rnd = Math.random;
const klem = (x, a, b) => Math.max(a, Math.min(b, x));
const tussen = ([a, b]) => a + Math.floor(rnd() * (b - a + 1));

/** Seconden per stam hout: hakken (slagen van de bijl), oppakken en lopen. */
function secondenPerStam() {
  const hakken = I.bos.hakSlagen / wapens.bijl.aanvallenPerSeconde;
  const stammen = (I.bos.stammen[0] + I.bos.stammen[1]) / 2;
  return hakken / stammen + I.dragen.oppakSeconden + I.bouwen.legSeconden + AANNAMES.loopPerStam;
}

/** De testring van het testmenu is een goede maat voor "een ommuring": zoveel stukken. */
/** Een loper slaat 10 per klap, 1 klap per seconde (src/config/zombies.ts; dat bestand kan dit script niet inlezen). */
const LOPER_SCHADE = 10;

const RING_STUKKEN = Math.max(8, Math.round((Math.PI * 2 * I.testmenu.ringStraal) / I.kaart.vakjeGrootte));

// ---------------------------------------------------------------------------------------------- één spel

function speel(type) {
  const s = SPELERS[type];
  const st = {
    kogels: I.start.kogels, // bij de held
    wapenkamer: null, // kogels in de wapenkamer (null = nog niet gebouwd)
    eigenEten: 0, // blikjes bij de held (hooguit eten.dragen)
    proviand: 0,
    proviandMax: I.proviand.kist.eten,
    lappen: 0,
    hout: 0, // in de opslag (of in handen)
    opslag: false,
    bijl: false,
    tenten: [], // nieuwe tenten (elk tent.slaapplekken plekken)
    overlevenden: [], // { gemist: aantal ochtenden zonder eten op rij }
    wachtend: [], // { dagen }
    ring: 0, // deel van de ommuring dat af is (0 tot 1)
    poort: false,
    vuur: I.kampvuur.leven,
    xp: 0,
    heldHonger: false,
  };
  const log = [];
  let eersteTent = null;
  let vuurUit = null;

  for (let n = 1; n <= DAGEN; n++) {
    const nacht = I.nachten[Math.min(n, I.nachten.length) - 1];
    const golf = nacht.golf[0];
    const Z = nacht.aantal;
    const L = golf.leven;
    const mensen = 1 + st.overlevenden.length;
    const dag = { n, zombies: Z, gedood: 0, heldDood: 0, overlevendeHonger: 0, overlevendeZombie: 0, kogelsOp: 0, vuurStammen: 0 };

    // ---- nacht
    // Eten van deze nacht (verborgen regel): mensen x perPersoon, plus een deel van spreiding, naar beneden afgerond.
    const etenNacht = Math.floor(mensen * I.eten.perPersoon + rnd() * I.eten.spreiding);
    // De held: zijn doodkans van deze nacht (zwak met honger).
    let doodt = klem(s.doodt + (rnd() * 2 - 1) * s.spreiding - (st.heldHonger ? 0.1 : 0), 0, 1);
    const schotenPerZombie = Math.ceil(L / wapens.pistool.schade) * s.mis;
    let heldKills = Math.round(Z * doodt);
    const kanSchieten = Math.floor(st.kogels / schotenPerZombie);
    if (heldKills > kanSchieten) {
      dag.kogelsOp = 1;
      // Kogels op: de rest met het mes, half zo goed.
      const metMes = Math.round((heldKills - kanSchieten) * 0.5);
      heldKills = kanSchieten + metMes;
      st.kogels -= Math.round(kanSchieten * schotenPerZombie);
    } else {
      st.kogels -= Math.round(heldKills * schotenPerZombie);
    }
    st.kogels = Math.max(0, st.kogels);
    // Overlevenden schieten mee: zonder wapenkamer 12 kogels per nacht, met wapenkamer vullen ze aan.
    let overKills = 0;
    const schotenOver = Math.ceil(L / I.overlevenden.wapen.schade) / AANNAMES.overlevendeRaakt;
    for (const _ of st.overlevenden) {
      let kogels = I.overlevenden.kogelsDragen;
      if (st.wapenkamer !== null) {
        const extra = Math.min(st.wapenkamer, Math.round(schotenOver * Z * 0.2));
        st.wapenkamer -= extra;
        kogels += extra;
      }
      overKills += Math.floor(kogels / schotenOver);
    }
    dag.gedood = Math.min(Z, heldKills + overKills);
    const over = Z - dag.gedood;
    st.xp += dag.gedood * I.ervaring.perZombie;

    // Wie niet gedood is, komt bij het kamp: op het vuur of de held. Een muur houdt een deel tegen.
    const tegen = st.ring >= 1 ? AANNAMES.muurTegen : AANNAMES.muurTegen * st.ring * 0.5;
    const doorgekomen = over * (1 - tegen);
    const zombieSchade = LOPER_SCHADE;
    st.vuur -= doorgekomen * AANNAMES.deelNaarVuur * AANNAMES.secondenAanVuur * zombieSchade;
    const heldLeven = I.held.leven * (st.heldHonger ? I.honger.heldLeven : 1);
    const opHeld = doorgekomen * (1 - AANNAMES.deelNaarVuur) * AANNAMES.secondenAanHeld * zombieSchade;
    dag.heldDood = opHeld > heldLeven * (0.8 + rnd() * 0.6) ? 1 : 0;
    if (st.ring < 1) {
      for (let i = st.overlevenden.length - 1; i >= 0; i--) {
        if (rnd() < AANNAMES.overlevendeKwetsbaar * (doorgekomen / Z)) {
          st.overlevenden.splice(i, 1);
          dag.overlevendeZombie++;
        }
      }
    }
    if (st.vuur <= 0 && vuurUit === null) vuurUit = n;
    const vuurNaNacht = Math.max(0, Math.round(st.vuur));
    if (VUUR_HERSTEL && st.vuur > 0) st.vuur = I.kampvuur.leven;

    // ---- looten (nacht en ochtend): deel van de lichamen
    const gelooted = Math.round(dag.gedood * s.loot);
    let kogelsBuit = 0;
    let lappenBuit = 0;
    for (let i = 0; i < gelooted; i++) {
      const gemiddeld = Math.ceil(L / wapens.pistool.schade) * I.looten.kogelsPerSchot;
      kogelsBuit += Math.max(0, Math.round(gemiddeld * (1 - I.looten.kogelSpreiding + rnd() * 2 * I.looten.kogelSpreiding)));
      if (n >= I.lappen.vanafNacht && rnd() < I.lappen.kans) lappenBuit++;
    }
    // Het eten van de nacht is eerlijk verdeeld over alle zombies: wie er minder doodt en loot, vindt minder.
    let etenBuit = 0;
    for (let i = 0; i < etenNacht; i++) if (rnd() < (gelooted / Z)) etenBuit++;
    // Kogels: hooguit maxKogels bij je, de rest in de wapenkamer (als die er is), anders blijft het liggen.
    const ruimte = I.held.maxKogels - st.kogels;
    st.kogels += Math.min(ruimte, kogelsBuit);
    if (st.wapenkamer !== null) st.wapenkamer += Math.max(0, kogelsBuit - ruimte);
    st.lappen += lappenBuit;
    // Eten: eerst zijn eigen 2, de rest naar de proviand (tot hij vol is; de rest blijft liggen en is weg).
    const eigen = Math.min(I.eten.dragen - st.eigenEten, etenBuit);
    st.eigenEten += eigen;
    st.proviand = Math.min(st.proviandMax, st.proviand + etenBuit - eigen);
    if (n >= BIJL_DAG) st.bijl = true;

    // ---- ochtend: iedereen eet
    for (let i = st.overlevenden.length - 1; i >= 0; i--) {
      const o = st.overlevenden[i];
      if (st.proviand > 0) {
        st.proviand--;
        o.gemist = 0;
      } else if (++o.gemist >= 2) {
        // Twee ochtenden op rij niet gegeten: honger sinds gisteren, dood voor de volgende ochtend (besluit 15).
        st.overlevenden.splice(i, 1);
        dag.overlevendeHonger++;
      }
    }
    if (st.eigenEten > 0) {
      st.eigenEten--;
      st.heldHonger = false;
    } else if (st.proviand > 0) {
      st.proviand--;
      st.heldHonger = false;
    } else st.heldHonger = true;
    // Bij de proviand vult hij zijn eigen blikjes weer aan.
    const bij = Math.min(I.eten.dragen - st.eigenEten, st.proviand);
    st.eigenEten += bij;
    st.proviand -= bij;

    // ---- dag: het vuur groeit vanzelf terug, tot de helft (sinds 0.20.0)
    if (!ZONDER_HERSTEL && !VUUR_HERSTEL && st.vuur > 0) {
      const tot = I.kampvuur.leven * I.kampvuur.vanzelfTot;
      if (st.vuur < tot) st.vuur = Math.min(tot, st.vuur + I.kampvuur.vanzelfPerSeconde * I.dagNacht.dagSeconden);
    }

    // ---- dag: overlevenden komen naar het vuur (dag 4, daarna om de 2)
    let komen = 0;
    if (n >= I.overlevenden.vanafDag && (n - I.overlevenden.vanafDag) % I.overlevenden.elkeNachten === 0) komen = I.overlevenden.perKeer;
    for (const w of st.wachtend) w.dagen++;
    st.wachtend = st.wachtend.filter((w) => w.dagen < I.overlevenden.wachtDagen);
    for (let i = 0; i < komen && st.wachtend.length < I.overlevenden.maxWachtend; i++) st.wachtend.push({ dagen: 0 });

    // ---- dag: bouwen. Eerst de tent (lappen), dan met de bijl hout hakken en bouwen.
    const plan = () => {
      // Lappen: eerst een tent (als er wachtenden zijn of komen), daarna muurstukken.
      if (n >= 1 + s.bouwVanaf && st.lappen >= I.lappen.perTent && vrijePlekken(st) < st.wachtend.length + 2) {
        st.lappen -= I.lappen.perTent;
        st.tenten.push(I.tent.slaapplekken);
        if (eersteTent === null) eersteTent = n;
        return true;
      }
      return false;
    };
    while (plan());
    // Rekruteren: zoveel als er vrije plekken zijn.
    while (st.wachtend.length > 0 && vrijePlekken(st) > 0) {
      st.wachtend.shift();
      st.overlevenden.push({ gemist: 0 });
    }

    if (st.bijl && n >= BIJL_DAG + s.bouwVanaf) {
      const extraDragen = Math.min(I.ervaring.dragen.niveaus, verbeterpunten(st.xp) > 2 ? 1 : 0);
      const perStam = secondenPerStam() / (1 + extraDragen * 0.3);
      let houtVandaag = Math.floor(s.houtSeconden / perStam);
      // Volgorde (goed bouwt slim): opslag, wapenkamer, muren tot de ring dicht is (met poort), proviandhut.
      const lijst = [
        ['opslag', I.opslag.hout, () => !st.opslag, () => (st.opslag = true)],
        ['wapenkamer', I.wapenkamer.hout, () => st.wapenkamer === null, () => (st.wapenkamer = 0)],
        ['muur', I.muur.houtPerStuk, () => st.ring < s.ringDoel, () => (st.ring = Math.min(1, st.ring + 1 / RING_STUKKEN))],
        ['poort', I.poort.hout * 2, () => st.ring >= 1 && !st.poort, () => (st.poort = true)],
        ['proviandhut', I.proviand.hut.hout, () => st.proviandMax === I.proviand.kist.eten, () => (st.proviandMax = I.proviand.hut.eten)],
      ];
      // Eerst het vuur (sinds 0.20.0): stammen erin tot het deel dat deze speler aanhoudt (en alleen als het vuur hout
      // wil: minstens een halve stam schade). Hout uit de opslag mag ook. Een stam naar het vuur is iets sneller.
      if (!ZONDER_HERSTEL && !VUUR_HERSTEL) {
        const K = I.kampvuur;
        const doel = K.leven * s.vuurVol;
        let tijd = s.houtSeconden;
        const perVuurStam = perStam - AANNAMES.loopPerStam * (1 - AANNAMES.loopNaarVuur);
        while (st.vuur < doel && K.leven - st.vuur >= K.houtHerstel / 2) {
          if (st.hout >= I.dragen.houtPerStam) st.hout -= I.dragen.houtPerStam;
          else if (tijd >= perVuurStam) tijd -= perVuurStam;
          else break;
          st.vuur = Math.min(K.leven, st.vuur + K.houtHerstel);
          dag.vuurStammen++;
        }
        houtVandaag = Math.floor(tijd / perStam);
      }
      st.hout += houtVandaag;
      for (const [soort, kost, nodig, doe] of lijst) {
        while (nodig() && st.hout >= kost) {
          // Een stuk muur kost sinds 0.19.0 ook een lap.
          if (soort === 'muur') {
            if (st.lappen < I.muur.lappenPerStuk) break;
            st.lappen -= I.muur.lappenPerStuk;
          }
          st.hout -= kost;
          doe();
        }
      }
      st.hout = Math.min(st.hout, st.opslag ? I.opslag.max.hout : I.ervaring.dragen.basis);
    }

    log.push({
      ...dag,
      vuurDag: Math.max(0, Math.round(st.vuur)),
      kogels: st.kogels + (st.wapenkamer ?? 0),
      eten: st.eigenEten + st.proviand,
      lappen: st.lappen,
      hout: st.hout,
      ring: st.ring,
      overlevenden: st.overlevenden.length,
      wachtend: st.wachtend.length,
      vrij: vrijePlekken(st),
      vuur: vuurNaNacht,
      heldHonger: st.heldHonger ? 1 : 0,
    });
    if (vuurUit !== null) break;
  }
  return { log, eersteTent, vuurUit };
}

function vrijePlekken(st) {
  return st.tenten.reduce((a, b) => a + b, 0) - st.overlevenden.length;
}

function verbeterpunten(xp) {
  let nodig = I.ervaring.eersteVerbeterpunt;
  let punten = 0;
  while (xp >= nodig) {
    xp -= nodig;
    punten++;
    nodig += I.ervaring.erbijPerVerbeterpunt;
  }
  return punten;
}

// ---------------------------------------------------------------------------------------------- 20 keer per type

const gem = (lijst) => (lijst.length ? lijst.reduce((a, b) => a + b, 0) / lijst.length : NaN);
const f1 = (x) => (Number.isNaN(x) ? '-' : x.toFixed(1).replace('.', ','));
const pct = (x) => `${Math.round(x * 100)}%`;

let md = `# Balans-simulatie (model), ${KEER} keer per spelertype${VUUR_HERSTEL ? ', vuur elke ochtend heel' : ''}${ZONDER_HERSTEL ? ', vuur herstelt nooit' : ''}${AAN_VUUR ? `, ${AAN_VUUR} s aan het vuur` : ''}\n\n`;
md += `Gemaakt met scripts/balans-simulatie.mjs. Een seconde per stam hout: ${f1(secondenPerStam())}. Ring: ${RING_STUKKEN} stukken.\n\n`;
for (const type of Object.keys(SPELERS)) {
  const spellen = Array.from({ length: KEER }, () => speel(type));
  const s = SPELERS[type];
  const kop = `| Dag | Nog bezig | Gedood | Held dood | Kogels op | Kogels | Eten | Lappen | Hout | Ring | Overlevenden | Wachtend | Vrije plek | Overl. dood (honger/zombie) | Vuur na nacht | Stammen in vuur | Vuur na dag | Held honger |`;
  let tabel = `${kop}\n|${'---|'.repeat(18)}\n`;
  for (let d = 1; d <= DAGEN; d++) {
    const r = spellen.map((x) => x.log[d - 1]).filter(Boolean);
    const v = (k) => gem(r.map((x) => x[k]));
    tabel += `| ${d} | ${r.length}/${KEER} | ${f1(v('gedood'))} van ${r[0]?.zombies ?? '-'} | ${pct(v('heldDood'))} | ${pct(v('kogelsOp'))} | ${f1(v('kogels'))} | ${f1(v('eten'))} | ${f1(v('lappen'))} | ${f1(v('hout'))} | ${pct(v('ring'))} | ${f1(v('overlevenden'))} | ${f1(v('wachtend'))} | ${f1(v('vrij'))} | ${f1(v('overlevendeHonger'))}/${f1(v('overlevendeZombie'))} | ${f1(v('vuur'))} | ${f1(v('vuurStammen'))} | ${f1(v('vuurDag'))} | ${pct(v('heldHonger'))} |\n`;
  }
  const gehaald = spellen.filter((x) => x.vuurUit === null).length;
  const tenten = spellen.map((x) => x.eersteTent).filter((x) => x !== null);
  const uit = spellen.map((x) => x.vuurUit).filter((x) => x !== null);
  md += `## ${s.naam}\n\nHaalt dag 8: ${gehaald} van ${KEER}. Vuur uit (gemiddeld in nacht): ${f1(gem(uit))}. Eerste tent af op dag: ${f1(gem(tenten))} (${tenten.length} van ${KEER} spellen).\n\n${tabel}\n`;
}
console.log(md);
mkdirSync('_verslag', { recursive: true });
writeFileSync(`_verslag/balans-simulatie${VUUR_HERSTEL ? '-vuurherstel' : ''}${ZONDER_HERSTEL ? '-zonderherstel' : ''}${AAN_VUUR ? '-aanvuur' + AAN_VUUR : ''}${BIJL_ARG ? '-bijldag' + BIJL_ARG : ''}.md`, md);
