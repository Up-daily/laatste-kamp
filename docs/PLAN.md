# Laatste Kamp: plan

Dit is het plan voor het spel. De gemaakte keuzes staan in hoofdstuk 8 ("Besluiten"). Ideeën voor na fase 1 staan in hoofdstuk 9.

---

## 1. Techniek

### Keuze

| Onderdeel | Keuze | Waarom, in gewone taal |
|---|---|---|
| Spelmotor | **Phaser 3** | Een gratis, veelgebruikte motor voor 2D-spellen in de browser. Hij regelt tekenen, camera, aanraken, botsingen en animaties. Werkt goed op telefoons. |
| Taal | **TypeScript** | JavaScript met extra controle. Veel fouten vallen al op voordat het spel draait. |
| Bouwgereedschap | **Vite** | Zet de code om in een website. Snel en eenvoudig. |
| App voor iPhone/Android | **Capacitor** (fase 4) | Verpakt dezelfde website als echte app. We hoeven het spel dus niet opnieuw te bouwen. |

### Hoe dit later de GTA 2-stijl (2,5D) aankan

GTA 2 ziet er van bovenaf uit, maar gebouwen lijken hoogte te hebben. Dat kunnen we in 2D nabootsen:

- **Gebouwen en muren met hoogte:** elk gebouw krijgt een dak en zijmuren. Hoe hoger het dak, hoe verder het meeschuift als de camera beweegt. Zo lijkt het hoger dan de grond (dit heet parallax). Het is een bekend trucje en draait goed op telefoons.
- **Schaduwen:** een donkere, schuine vorm naast elk gebouw, in één vaste lichtrichting.
- **Dag en nacht:** Phaser kan het hele beeld donker maken en daarin "gaten" van licht laten: het kampvuur, de lamp van de held, de vuurflitsen van torens. Dat geeft het warme oranje licht in een donkere nacht.
- **Lagen:** grond, schaduw, figuren, muren, daken, licht en menu's worden elk op een eigen laag getekend. Daardoor kunnen we in fase 4 de plaatjes vervangen zonder de spelregels te raken.

**Twijfelpunt:** wil je later precies het schuine perspectief van GTA 2 (waarbij je de zijkanten van gebouwen echt ziet kantelen), dan past **Three.js** (3D in de browser) beter. Dat is wel zwaarder en lastiger. Voor "het gevoel van GTA 2" is Phaser met de trucjes hierboven genoeg. Advies: **Phaser**.

### Hoe we later een app maken (fase 4)

- **Capacitor** pakt de website in als app. Opslaan, trillen en geluid werken dan zoals in een gewone app.
- **Android:** eenmalig ca. 25 dollar voor een Google Play-ontwikkelaarsaccount. Bouwen kan op Windows.
- **iPhone:** ca. 99 dollar per jaar voor het Apple Developer Program. Voor het bouwen is een Mac nodig, of een online bouwdienst (bijvoorbeeld Codemagic, met een gratis tegoed per maand).
- Tot fase 4 speel je gewoon in de browser. Met "Zet op beginscherm" voelt het dan al bijna als een app (schermvullend, eigen pictogram).

---

## 2. Testen op je telefoon

### Besluit: Cloudflare Workers met statische bestanden (gratis)

Het spel draait op **Cloudflare Workers**, niet op Cloudflare Pages. Er is geen eigen servercode: Cloudflare stuurt alleen de gebouwde bestanden uit de map `dist` naar de speler. De instellingen daarvoor staan in `wrangler.jsonc` in de repository.

1. Het Cloudflare-account is gekoppeld aan de GitHub-repository `Up-daily/laatste-kamp`. De instellingen in Cloudflare zijn:
   - bouwcommando `npm run build`;
   - deploycommando `npx wrangler deploy`;
   - commando voor proefversies `npx wrangler preview`;
   - proefversies (preview builds) aan.
2. **Vast adres:** elke keer dat je een pull request samenvoegt in `main`, wordt het spel automatisch bijgewerkt op `https://laatste-kamp.<subdomein>.workers.dev`. Het `<subdomein>` is de naam van je Cloudflare-account. Je vindt het hele adres in Cloudflare onder **Workers & Pages**, project **laatste-kamp** (bij "Domains & Routes" of rechtsboven bij "Visit").
3. **Proeflink per pull request:** bij elke push naar een branch met een pull request bouwt Cloudflare een proefversie. De link vind je zo:
   - **in de pull request op GitHub:** onderaan bij de controles (checks), op de regel van Cloudflare, via "Details". Cloudflare zet de link vaak ook als reactie in de pull request.
   - **in Cloudflare:** Workers & Pages, project laatste-kamp, tabblad **Deployments** (of "Builds"). Klik op de build van jouw branch.
4. Open de link op je telefoon en kies **"Zet op beginscherm"**. Daarna start het spel schermvullend vanaf je beginscherm.

**Accounts die je nodig hebt**

| Account | Nodig voor | Kosten |
|---|---|---|
| GitHub | De code (heb je al) | Gratis |
| Cloudflare | Het spel online zetten | Gratis |
| Google Play (fase 4) | Android-app | Eenmalig ca. 25 dollar |
| Apple Developer (fase 4) | iPhone-app | Ca. 99 dollar per jaar |

**Besluit:** we gebruiken Cloudflare Workers (statische bestanden). De repository blijft privé. (GitHub Pages valt af, omdat dat alleen gratis is voor openbare repositories.)

**Spelen op de telefoon:** het spel staat **rechtop** (portret) en vult het hele scherm.

---

## 3. Fase 1 in kleine stappen

Elke stap past in één werksessie. Na elke stap kun je het spel openen en iets nieuws zien of doen.

| # | Wat er komt | Hoe test je het | Zwaarte |
|---|---|---|---|
| 1 | **Basis en online zetten.** Project opgezet, het spel staat online. Je ziet een donkere kaart met een raster en het kampvuur (oranje rondje dat flakkert) in het midden. Het kleurenpalet en het instellingenbestand bestaan al. | Open de link op je telefoon. Zie je het kampvuur en de donkere kaart? Draai je telefoon: past het beeld zich aan? | Licht |
| 2 | **Held, joystick en camera.** Een blokje als held. Waar je je duim neerzet, verschijnt een joystick. De camera volgt de held, die niet van de kaart af kan. | Loop rond met je duim. Volgt de camera soepel? Zoomt of scrollt de browser per ongeluk? Kom je bij de rand van de kaart? | Middel |
| 3 | **Zombies en game over.** Zombies (groenige rondjes) verschijnen aan de rand en lopen naar het kampvuur. Het kampvuur heeft een levensbalk. Gaat het uit, dan komt een "game over"-bord en begin je opnieuw. | Wacht af en laat het kampvuur sneuvelen. Verschijnt het game over-bord? Werkt "Opnieuw"? | Middel |
| 4 | **Automatisch schieten en raakgevoel.** De held schiet vanzelf op de dichtstbijzijnde zombie. Een geraakte zombie licht kort wit op en wordt een stukje teruggeduwd. Dode zombies vallen uiteen in een paar snippers. | Loop naar zombies toe. Schiet de held op de dichtstbijzijnde? Voelt elke treffer duidelijk? | Middel |
| 5 | **Held sterft en komt terug.** Zombies doen de held pijn. Bij nul leven valt hij neer, je ziet een aftelling en hij komt terug bij het kampvuur. | Laat de held doodgaan. Klopt de wachttijd met het instellingenbestand? | Licht |
| 6 | **Munten.** Dode zombies laten munten vallen. Die springen weg en blijven even liggen. Munten binnen bereik van de held vliegen naar hem toe en dan naar de teller. De teller "tikt" op. | Schiet zombies neer en loop in de buurt van munten. Vliegen ze naar je toe? Klopt de teller? | Middel |
| 7 | **Nachten en golven.** Een nacht heeft een ingestelde tijd en golven uit het instellingenbestand. Elke nacht komen er meer en sterkere zombies. De nacht eindigt pas als **de tijd om is én alle zombies dood zijn**. Munten die dan nog liggen, gaan bij zonsopgang vanzelf naar de teller. Daarna verschijnt het bord "De zon komt op". | Speel 3 nachten. Worden ze zwaarder? Gaat de nacht door zolang er nog een zombie leeft? Komen achtergebleven munten op de teller? | Middel |
| 8 | **Dag, de knop "Start de nacht" en pauze.** Overdag is het licht, komen er geen zombies en staat er een houten bord met "Start de nacht". Er is geen wachttijd en de held hoeft overdag niets op te rapen. De nacht wordt donker met het kampvuurlicht. Er komt een **pauzeknop**. Het spel pauzeert ook vanzelf als je naar een andere app gaat. | Wissel een paar keer tussen dag en nacht. Druk op pauze. Ga midden in een nacht naar een andere app en kom terug: staat het spel stil? | Middel |
| 9a | **Winkel.** Overdag open je de winkel (een houten bord) en geef je munten uit. Wat je koopt, komt in je voorraad. Zonder genoeg munten kun je niets kopen. | Open de winkel en koop iets. Gaan de munten eraf? Werkt kopen zonder munten niet? | Middel |
| 9b | **Muren plaatsen.** Je plaatst een muur uit je voorraad door **op een vakje te tikken** (slepen eventueel later). Zombies blijven staan bij een muur en slaan hem kapot. | Bouw een muurtje en kijk of zombies erop stuklopen. Kun je geen muur plaatsen op een bezet vakje? | Zwaar |
| 10 | **Torens.** Koop en plaats een toren. Die schiet vanzelf op zombies binnen bereik, met een kleine vuurflits. | Zet een toren neer en kijk of hij helpt. | Middel |
| 11 | **Upgradekeuze in de ochtend.** Na elke nacht kies je één van twee upgrades, getoond als twee briefjes die aan een prikbord hangen. | Kies verschillende upgrades. Merk je het effect de volgende nacht? | Middel |
| 12 | **Afwerking en balans.** Het scherm trilt licht bij grote klappen. Kleine verbeteringen aan het spelgevoel. Samen spelen we nachten 1 tot 10 en stellen we de waarden bij. | Speel 10 nachten. Is het spannend maar haalbaar? Noteer wat te makkelijk of te moeilijk is. | Middel |

**Over stap 9b (zombies en muren):** in fase 1 lopen zombies rechtstreeks naar het kampvuur. Staat er een muur in de weg, dan blijven ze staan en slaan ze erop tot hij kapot is. Slim om muren heen lopen (padzoeken) is veel zwaarder. Dat bewaren we voor later, als het nodig blijkt.

---

## 4. Instellingenbestand (alle spelwaarden op één plek)

Alle getallen komen in **`src/config/instellingen.ts`**. Bij elke waarde staat in het Nederlands wat hij doet. Wil je iets aanpassen, dan verander je alleen het getal. Dat kan ook op de GitHub-website zelf (potloodje, opslaan). Na het samenvoegen staat de nieuwe versie vanzelf online.

Voorbeeld van hoe het eruit gaat zien:

```ts
export const instellingen = {
  kaart: {
    breedte: 2560,          // in beeldpunten (40 vakjes van 64)
    hoogte: 2560,
    vakjeGrootte: 64,       // raster voor muren en torens
  },
  held: {
    leven: 100,
    snelheid: 160,          // beeldpunten per seconde
    schade: 10,             // per kogel
    schotenPerSeconde: 2,
    bereik: 220,
    terugkomenNaSeconden: 5,
  },
  kampvuur: { leven: 500 },
  nacht: {
    duurSeconden: [75, 80, 85, 90, 95, 100, 105, 110, 115, 120],
  },
  // ... zombies, munten, prijzen, upgrades
};
```

Tijdens het ontwikkelen komt er ook een verborgen testknop (alleen op de proeflinks) waarmee je meteen naar nacht 5 of 10 springt. Zo hoef je niet elke keer opnieuw te beginnen.

---

## 5. Eerste voorstel voor de balans (nachten 1 tot 10)

### Vaste waarden

| Wat | Waarde |
|---|---|
| Startmunten | 20 |
| Held | 100 leven, 10 schade per kogel, 2 schoten per seconde (= 20 schade per seconde) |
| Held terugkomen | na 5 seconden |
| Kampvuur | 500 leven |
| Zombie-schade | 10 per klap, 1 klap per seconde |
| **Muur** (1 vakje) | **8 munten**, 150 leven |
| **Toren** | **35 munten**, elke volgende toren 10 munten duurder. 8 schade, 1,5 schot per seconde, bereik 200 |
| Bonus na een overleefde nacht | 10 + 5 × nachtnummer |

### Per nacht

| Nacht | Zombies | Leven per zombie | Snelheid | Munten per zombie | Nachtduur (s) | Munten totaal (ongeveer, met bonus) |
|---|---|---|---|---|---|---|
| 1 | 12 | 20 | 55 | 1 | 75 | 27 |
| 2 | 16 | 22 | 56 | 1 | 80 | 36 |
| 3 | 20 | 25 | 58 | 1 | 85 | 45 |
| 4 | 26 | 28 | 60 | 1 | 90 | 56 |
| 5 | 32 | 32 | 62 | 1 (soms 2) | 95 | 70 |
| 6 | 38 | 36 | 64 | 2 | 100 | 116 |
| 7 | 45 | 40 | 66 | 2 | 105 | 135 |
| 8 | 52 | 45 | 68 | 2 | 110 | 154 |
| 9 | 60 | 50 | 70 | 2 | 115 | 175 |
| 10 | 70 | 56 | 72 | 2 | 120 | 200 |

**Doel (besluit):** nacht 10 is haalbaar voor een gemiddelde speler, maar met moeite.

**Idee achter deze getallen:** na nacht 1 kun je net een toren of een paar muren kopen. Rond nacht 4 tot 5 heb je zonder torens het gevoel dat je het niet redt. In nacht 10 komt bijna 4000 zombie-leven op je af. Dat kan alleen met een paar torens en goede upgrades. Dit is een begin; in stap 12 stellen we het samen bij.

### Upgrades in de ochtend (je krijgt er twee willekeurige te zien)

- Scherpere kogels: +25% schade
- Snelle trekker: +20% schoten per seconde
- Extra schutter: de held schiet 1 kogel extra
- Lichte schoenen: +15% loopsnelheid
- Groter vuur: kampvuur +100 leven en weer helemaal heel
- Sterke muren: muren +30% leven
- Betere torens: torens +20% schade
- Taaie held: sneller terug (-1 seconde) en +20 leven
- Muntmagneet: munten komen van verder naar je toe

---

## 6. Stijl borgen

### Afspraken

1. **Eén plek voor het palet:** `src/stijl/palet.ts`. Geen enkele andere plek in de code mag zelf een kleur bedenken.
2. **Eén plek voor lettertypes:** `src/stijl/letters.ts`. De lettertypes staan in de repository zelf (niet van een externe website) en hebben een vrije licentie.
3. **Geen HTML-menu's.** Alle knoppen, borden en teksten tekent Phaser in het spel zelf. Zo kan het er nooit uitzien als een website.
4. **Menu's als voorwerpen uit de spelwereld:**
   - de winkel als houten bord met handgeschreven prijzen;
   - de upgradekeuze als twee briefjes op een prikbord;
   - de nachtmelding als tekst van een krakende radio;
   - de muntenteller als blikje met munten, in stencilletters.
5. **Spelgevoel komt in één bestand:** `src/stijl/gevoel.ts` met vaste effecten (oplichten, terugslag, trillen, wegspringen) die overal hetzelfde werken.
6. **Automatische controle** (komt in stap 1): een klein script dat waarschuwt als er een kleur buiten het palet of een emoji in de code staat.
7. **Stijlcontrole bij elke pull request.** Een vast lijstje in de beschrijving:
   - [ ] geen kleuren buiten het palet
   - [ ] geen emoji, geen standaard-lettertype
   - [ ] geen witte kaartjes, ronde hoeken of kleurverlopen
   - [ ] elke nieuwe actie heeft een zichtbare reactie

### Voorstel kleurenpalet: "Asfalt en kampvuur"

| Naam | Kleur | Gebruik |
|---|---|---|
| Nachtzwart | `#0E0F10` | Achtergrond, donkerte 's nachts |
| Asfalt | `#1D1F1E` | Wegen, donkere vlakken |
| Beton | `#4A4C47` | Muren, gebouwen |
| Mosgrauw | `#2E3628` | Gras, ondergrond |
| Aarde | `#4B3D2E` | Zandpaden, kampgrond |
| Hout | `#6E4B2C` | Borden, muren van hout, menu's |
| Oud papier | `#D6CBB0` | Tekst, briefjes |
| Kampvuur | `#E8842A` | Vuur, licht, belangrijke knoppen |
| Gloed | `#F3C25B` | Vonken, munten, felste licht |
| Zombiegroen | `#7A8B4C` | Zombies |
| Roest | `#8E3B25` | Schade, gevaar, levensbalk |
| Bot | `#B9B29E` | Held (in fase 1) |

De kleuren zijn bewust doffe, grauwe tinten. Alleen het vuur en de munten zijn warm en fel. Zo trekt het kampvuur altijd de aandacht.

### Voorstel lettertypes (vrije licentie, controleren vóór gebruik)

- **Black Ops One** (stencil): koppen, de muntenteller, de nachtnummers.
- **Special Elite** (typemachine): radioberichten en uitleg.
- **Permanent Marker** (handgeschreven): prijzen op de borden, briefjes.

### Plaatjes in fase 4

We kiezen één pakket dat door mensen gemaakt is, in één stijl, met een vrije licentie (bijvoorbeeld CC0). Voordat we het gebruiken, leggen we de licentie vast in `public/assets/LICENTIES.md`. Er komen geen AI-plaatjes in het spel.

---

## 7. Mapstructuur

```
laatste-kamp/
├─ docs/
│  └─ PLAN.md                  dit plan
├─ public/
│  └─ assets/
│     ├─ letters/              lettertypes (fase 1)
│     ├─ plaatjes/             fase 4: sprites en tegels
│     ├─ geluid/               fase 4
│     └─ LICENTIES.md          herkomst en licentie van alles hierboven
├─ src/
│  ├─ main.ts                  start het spel
│  ├─ config/
│  │  ├─ instellingen.ts       ALLE spelwaarden (hoofdstuk 4)
│  │  ├─ wapens.ts             wapens als kaartjes met eigenschappen
│  │  └─ zombies.ts            zombiesoorten en golven per nacht
│  ├─ teksten/
│  │  └─ nl.ts                 ALLE teksten die de speler ziet (Nederlands)
│  ├─ stijl/
│  │  ├─ palet.ts              alle kleuren
│  │  ├─ letters.ts            alle lettertypes
│  │  └─ gevoel.ts             oplichten, trillen, terugslag
│  ├─ uiterlijk/
│  │  ├─ uiterlijk.ts          "hoe ziet X eruit?" (één ingang)
│  │  ├─ vormen.ts             fase 1: blokjes en rondjes
│  │  └─ plaatjes.ts           fase 4: echte plaatjes
│  ├─ scenes/                  opstarten, spel, game over
│  ├─ figuren/                 held, zombie, kampvuur, muur, toren, munt
│  ├─ systemen/                golven, schieten, munten, bouwen, upgrades, dag/nacht
│  └─ menu/                    joystick, houten bord, prikbord, radio, teller
└─ scripts/
   └─ stijlcontrole            controleert palet en emoji
```

**De sleutel voor fase 4:** een figuur (bijvoorbeeld een zombie) tekent zichzelf nooit rechtstreeks. Hij vraagt aan `uiterlijk.ts`: "geef mij het uiterlijk van een zombie". In fase 1 geeft dat een groen rondje uit `vormen.ts`. In fase 4 zetten we één schakelaar om, en dan komt het uit `plaatjes.ts`. De spelregels veranderen daarbij niet.

---

## 8. Risico's en open vragen

### Risico's

| Risico | Wat we eraan doen |
|---|---|
| Veel zombies tegelijk maken oude telefoons traag | Zombies en kogels hergebruiken in plaats van steeds nieuwe maken. Een maximum aan het aantal op het scherm. Vroeg testen op jouw telefoon. |
| De browser zoomt of scrollt mee met je duim | In stap 2 zetten we dat uit en testen we het op iPhone en Android. |
| Op iPhone werkt schermvullend alleen via "Zet op beginscherm" | Uitleggen bij het testen. In de app-versie (fase 4) speelt dit niet meer. |
| Een iPhone-app bouwen vraagt een Mac of een betaalde bouwdienst | Pas nodig in fase 4. Tot die tijd speel je in de browser. |
| Zombies die om muren heen lopen is lastig | In fase 1 slaan ze muren kapot. Padzoeken pas later, als het nodig is. |
| Het spel groeit sneller dan gepland | We houden ons strikt aan de fasen en bouwen niets uit fase 2 tot en met 5 in fase 1. |
| Een passend pakket plaatjes met vrije licentie is moeilijk te vinden | Op tijd zoeken (al tijdens fase 2 tot 3) en eerst de licentie controleren. |

### Besluiten

1. **Rechtop.** Het spel wordt gespeeld met de telefoon rechtop (portret).
2. **Nederlands.** Alle teksten die de speler ziet, staan in één bestand: `src/teksten/nl.ts`. Zo is vertalen later makkelijk.
3. **Cloudflare Workers** (statische bestanden, zie hoofdstuk 2). Het spel komt online via een gratis Cloudflare-account. De repository blijft privé.
4. **GitHub-account Up-daily.** Deze repository hoort bij Up-daily. De algemene GitHub-inlog op deze computer (GreenzRotterdam, voor ander werk) blijft ongewijzigd. Pull requests opent de eigenaar zelf; Claude geeft steeds de directe link.
5. **Moeilijkheid.** Nacht 10 is haalbaar voor een gemiddelde speler, maar met moeite.
6. **Muren plaatsen** door per vakje te tikken. Slepen eventueel later.
7. **Munten.** 's Nachts vliegen munten binnen bereik naar de held. Munten die blijven liggen, gaan bij zonsopgang vanzelf naar de teller. Overdag hoeft de held niets op te rapen.

### Aanvullingen op het stappenplan

8. **Pauze** (stap 8): een pauzeknop. Het spel pauzeert ook vanzelf als de speler naar een andere app gaat.
9. **Einde van de nacht** (stap 7): een nacht eindigt pas als de tijd om is én alle zombies dood zijn.
10. **Stap 9 gesplitst:** 9a (winkel openen en munten uitgeven) en 9b (muren plaatsen en zombies die muren kapotslaan).

### Later besloten

11. **Waarschuwing via de radio** (fase 3): overdag hoor je via de radio uit welke richting de horde die nacht komt.
12. **Doodgaan.**
    - **Held dood:** hij komt terug bij het kampvuur. Zijn ervaring blijft. Later, als er kleding is, blijft zijn kleding liggen op de plek waar hij stierf.
    - **Kampvuur gedoofd:** dan is het af. De precieze gevolgen zijn nog open.
    - **Eis:** er moeten gevolgen zijn, maar je raakt niet alles kwijt. En er mag geen neerwaartse spiraal ontstaan: na een verlies ben je niet zo zwak dat je de volgende nacht toch niet overleeft.
    - **Mogelijke oplossingen:**
      - je gaat terug naar een mijlpaal (bijvoorbeeld nacht 5);
      - er volgt een genadeperiode met rustigere nachten;
      - de golven passen zich aan de sterkte van het kamp aan.
    - **Voorlopig:** vuur gedoofd = opnieuw vanaf nacht 1, met de startmunten.

---

## 9. Ideeën voor later (fase 2 tot en met 5)

Fase 1 is het speelbare begin: één held, één kampvuur, nachten, munten, muren en torens. Daarna groeit het spel in fasen. Ook hier geldt: niets uit een latere fase bouwen in een eerdere.

**Al voorbereid in fase 1:** wapens en zombiesoorten zijn "kaartjes met eigenschappen" (`src/config/wapens.ts` en `src/config/zombies.ts`). Een nieuw wapen of een nieuwe zombiesoort is dan alleen een extra regel. Een golf kan al een mix van soorten aangeven.

### Fase 2: het kamp

- **Overlevenden op posten:** je zet overlevenden zelf op een post: houthakken, looten (spullen zoeken) of de muur bewaken.
- **Muurwachten per kant:** wachten staan aan een kant van het kamp (links, rechts, boven of onder). De speler verplaatst ze.

### Fase 3: verdieping

- **Wisselende aanvallen:** zombies komen elke nacht van andere kanten en met een andere aanpak.
- **Radio (besloten):** overdag hoor je via de radio uit welke richting de horde komt (zie besluit 11).
- **Obstakels:** er staan obstakels in het terrein, en je kunt zelf obstakels bouwen om de routes van zombies te sturen.
- **Padzoeken:** zombies lopen om obstakels heen.
- **Zombiesoorten met eigen krachten:** bijvoorbeeld snel en zwak, of langzaam met veel leven.
- **Wapens:**
  - elk wapen heeft een eigen vuursnelheid en schade;
  - je vindt ze bij het looten of koopt ze bij een handelaar, alleen met spelgeld;
  - je kunt wapens uitdelen aan overlevenden;
  - er zijn opzetstukken, zoals een geluiddemper.
- **Geluid:** een normaal wapen lokt zombies in de buurt naar je toe. Met een demper komen ze pas op je af als ze heel dichtbij zijn. (Het pistool heeft nu al een "geluid"-afstand.)
- **Kleding en snelheid-upgrades.**
- **Ervaring:** na elke nacht krijg je ervaring om te besteden.
- **Spelkaarten:** een kaart per zombie en per personage, met sterke en zwakke punten. Kaarten speel je vrij.

### Fase 4: echte plaatjes, geluid en de app

Zoals al gepland in hoofdstuk 1 en 6: plaatjes in GTA 2-stijl (via `plaatjes.ts`), geluid, en een echte app voor iPhone en Android met Capacitor.

### Fase 5: commanders

- **Promoveren:** overlevenden kunnen promoveren tot commander. Elke commander heeft een specialiteit:
  - **leiding:** wachters zijn sneller op hun plek;
  - **trainen:** wachters doen meer schade;
  - **zuinig:** het kamp gebruikt minder eten.
- **Belangrijkste taak:** de commander zet de wachters vanzelf aan de kant waar de zombies vandaan komen.
