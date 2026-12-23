// Overzichtelijker borden (0.39.0, deel B van de nachtopdracht na de test van 0.37): het bouwbord en het testmenu in
// groepen met tabbladen bovenaan. Ze onthouden de laatste groep. Op het bouwbord staat bij elk gebouw de prijs; wat
// (nog) niet kan, is grijs.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { lees } from '../src/systemen/opslag';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';
import { startSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const teksten = (c: Ding) => c.list.flatMap((d: Ding) => (d.type === 'Text' ? [d.text] : d.list ? teksten(d) : []));

describe('het bouwbord', () => {
  test('vier groepen; elke groep zijn eigen knoppen met de prijs; de laatste groep wordt onthouden', async () => {
    const t = await startSpel();
    t.dag(1);
    const hud = t.hud as Ding;
    expect(nl.bouwen.groepen.length).toBe(4);
    expect(en.bouwen.groepen.length).toBe(4);
    const verwacht: Record<string, string[]> = {
      wonen: [nl.bouwen.tent, nl.bouwen.hut, nl.bouwen.proviandhut, nl.bouwen.keuken],
      werk: [nl.bouwen.opslag, nl.bouwen.wapenkamer, nl.bouwen.houthakkershut, nl.bouwen.werkplaats, nl.bouwen.verzamelpost, nl.bouwen.barak],
      verdediging: [nl.bouwen.muur, nl.bouwen.steenMuur, nl.bouwen.poort, nl.bouwen.muurtoren, nl.bouwen.uitkijktoren, nl.bouwen.fakkel],
      overig: [nl.bouwen.brug, nl.bouwen.omroepmast, nl.bouwen.weghalen],
    };
    for (const [groep, namen] of Object.entries(verwacht)) {
      hud.bouwGroep = groep;
      hud.openBouwBord();
      const op = teksten(hud.bouwBord);
      for (const naam of namen) expect(op).toContain(naam);
      // Niets uit een andere groep.
      for (const [ander, andereNamen] of Object.entries(verwacht)) if (ander !== groep) for (const n of andereNamen) if (!namen.includes(n)) expect(op).not.toContain(n);
      hud.sluitBouwBord();
    }
    // De prijs staat erbij, ook bij wat (zonder hakbijl) nog grijs is.
    hud.bouwGroep = 'werk';
    hud.openBouwBord();
    expect(teksten(hud.bouwBord)).toContain(hud.prijsVan('opslag'));
    const opslagKnop = hud.bouwBord.list.find((d: Ding) => d.list && teksten(d).includes(nl.bouwen.opslag));
    expect(opslagKnop.alpha).toBeLessThan(1);
    // Op een tabblad tikken: die groep, en die wordt onthouden.
    const tab = hud.bouwBord.list.find((d: Ding) => d.list && teksten(d).includes(nl.bouwen.groepen[2]));
    tab.emit('pointerdown');
    tab.emit('pointerup');
    expect(hud.bouwGroep).toBe('verdediging');
    expect(lees('bouwGroep')).toBe('verdediging');
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.muur);
    // Een nieuw bord (zoals na opnieuw opstarten) begint bij de onthouden groep.
    const t2 = await startSpel();
    t2.dag(1);
    expect((t2.hud as Ding).bouwGroep).toBe('verdediging');
    expect(hud.prijsVan('muur')).toContain('per stuk');
  });

  test('de prijs van een muur is per stuk; een poort heeft twee deuren', async () => {
    const t = await startSpel();
    const hud = t.hud as Ding;
    expect(hud.prijsVan('poort')).toBe(nl.bouwen.hout(2 * instellingen.poort.hout));
    expect(hud.prijsVan('tent')).toBe(nl.bouwen.lappen(instellingen.lappen.perTent));
    expect(hud.prijsVan('muur')).toBe(nl.bouwen.perStuk(nl.bouwen.houtEnLappen(instellingen.muur.houtPerStuk, instellingen.muur.lappenPerStuk)));
  });
});

describe('het testmenu', () => {
  test('zes groepen; geen tweede bladzijde meer; de laatste groep wordt onthouden', async () => {
    const t = await startSpel();
    const hud = t.hud as Ding;
    expect(nl.testmenu.groepen).toEqual(['Tijd', 'Spullen', 'Kamp', 'Mensen', 'Zombies', 'Overig']);
    expect(en.testmenu.groepen.length).toBe(6);
    expect('meer' in nl.testmenu).toBe(false);
    hud.testAan = true;
    const groepen = ['tijd', 'spullen', 'kamp', 'mensen', 'zombies', 'overig'];
    let alles = 0;
    for (const g of groepen) {
      hud.testGroep = g;
      hud.openTestmenu();
      const op = teksten(hud.testmenu);
      expect(op).toContain(nl.testmenu.sluiten);
      for (const naam of nl.testmenu.groepen) expect(op).toContain(naam);
      alles += op.length - 7;
      hud.sluitTestmenu();
    }
    expect(alles).toBeGreaterThan(40);
    hud.testGroep = 'spullen';
    hud.openTestmenu();
    expect(teksten(hud.testmenu)).toContain(nl.testmenu.geefRadio);
    // Een tik op een tabblad bewaart de groep.
    const tab = hud.testmenu.list.find((d: Ding) => d.list && teksten(d).includes('Zombies'));
    tab.emit('pointerdown');
    tab.emit('pointerup');
    expect(hud.testGroep).toBe('zombies');
    expect(lees('testGroep')).toBe('zombies');
    expect(teksten(hud.testmenu)).toContain(nl.testmenu.stuurBaas);
  });
});
