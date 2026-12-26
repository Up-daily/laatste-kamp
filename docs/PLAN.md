# Laatste Kamp: plan

Dit is het plan voor het spel. De gemaakte keuzes staan in hoofdstuk 8 ("Besluiten"). Ideeën voor na fase 1 staan in hoofdstuk 9. De vaste werkafspraken staan in `docs/WERKAFSPRAKEN.md`.

## Ontwerpregels

- **Verborgen logische mechanismen.** Veel logische regels worden niet uitgelegd (niet in de tutorial, niet op kaarten, niet in meldingen). Spelers ontdekken ze zelf. Het effect moet wel merkbaar zijn. Voorbeelden: vanuit open terrein niet in het bos schieten maar vanuit het bos wel; verder schieten vanaf een heuvel; toren op een heuvel ziet verder; bos naast je muur is gevaarlijk. De tutorial leert alleen de basis.
  - Bij dit soort regels voegen we nooit uitlegteksten toe.
- **Zuinig met batterij en warmte (harde eis, sinds 0.7.1).** De telefoon mag niet warm worden en de batterij niet snel leeglopen.
  - Warmtebudget (sinds 0.57.0): wat de grafische chip schildert (beeldpunten x lagen x beelden per seconde) en het rekenwerk blijven onder vaste grenzen (`instellingen.warmte`, werkafspraken punt 8).
  - Hooguit 60 beelden per seconde, gelijkmatig verdeeld (sinds 0.8.1; daarvoor 30, maar dat schokte op een iPhone), en 30 met "Batterij sparen" (op een telefoon standaard aan); in pauze, menu's en borden bijna stil (5 per seconde); op de achtergrond helemaal stil.
  - Alleen tekenen wat in beeld is (bomen, zombies). Vaste plaatjes in plaats van vormen die elk beeld opnieuw worden opgebouwd.
  - Verre dingen (zombies en later overlevenden buiten beeld) minder vaak bijwerken.
  - Bij het padzoeken één gezamenlijke routekaart (stromingskaart) voor alle zombies, niet per zombie een eigen route.
  - Na elke stap meten (snelheidsmeter en "Zware test" in testmodus) en melden in het verslag (zie de werkafspraken).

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

Het spel draait op **Cloudflare Workers**, niet op Cloudflare Pages. Cloudflare stuurt de gebouwde bestanden uit de map `dist` naar de speler. De instellingen daarvoor staan in `wrangler.jsonc` in de repository. Sinds 0.22.0 is er een klein stukje servercode (`worker/index.ts`) voor de feedback van spelers; dat draait alleen voor adressen die met `/api/` beginnen (zie `docs/FEEDBACK.md`).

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

## 3. Fase 1 in kleine stappen (nieuw, na de koerswijziging)

**Koerswijziging (besluit van de eigenaar):** geen winkel en geen geld meer. Laatste Kamp wordt een overlevings- en bouwgame.
- Overdag werk je: hakken, looten en bouwen.
- 's Nachts overleef je.
- Je bouwt met materialen (eerst hout, later steen) volgens een bouwplan dat je zelf tekent.
- Je wordt sterker door buit: kogels, voorwerpen en lantaarns, met zeldzaamheid.

Stap 1 tot en met 8 en 9a van het oude plan zijn klaar. Het oude stappenplan staat onderaan als "Oud stappenplan (vervangen)".

**Uitgangspunt: één duim.**
- Je loopt met de joystick.
- Acties gaan vanzelf als je ergens bij staat met het juiste ding in je hand:
  - bijl + boom = hakken;
  - bij een lichaam = looten;
  - bij een bouwplan = hout neerleggen.
- Bewust tikken doe je alleen om:
  - te wisselen wat je vasthoudt;
  - kaarten te bekijken;
  - bouwplannen te tekenen.

### 3.0 Het nieuwe begin van het spel: dag 1 tot en met 5 (B-stappen, plan van december 2026)

**Waarom:** het spel begint nu met de hakbijl bij de eerste buit, en meteen hout, de opslag en muren. Het nieuwe begin is kleiner en persoonlijker. Je begint met alleen het kampvuur en een eigen tentje. In vijf dagen groei je naar een klein kamp met drie mensen, en pas dan vind je de hakbijl. De besluiten staan in hoofdstuk 8 (besluit 15).

**De eerste vijf dagen:**

| Nacht en dag | Wat de speler doet | Wat hij ervoor nodig heeft |
|---|---|---|
| 1 | 's Nachts alleen overleven. Overdag eten looten (blikjes). | B1, B3 |
| 2 | Overleven. Overdag lappen looten (en eten). | B5 |
| 3 | Overleven. Meer lappen; overdag een tent maken (bij genoeg lappen). | B6 |
| 4 | Overleven. Overdag 2 overlevenden rekruteren; ze slapen samen in de nieuwe tent. | B7 |
| 5 | Met z'n drieën overleven. Overdag vind je de hakbijl: daarna hout, opslag en muren zoals nu. | B8, B9 |

Versla je in de eerste nachten te weinig zombies, dan heb je te weinig lappen (en eten). De tent komt dan een dag later, en de overlevenden ook. Dat is de moeilijkheid; het spel loopt niet vast.

#### Het stappenplan (elke stap één werksessie, daarna testbaar op de telefoon)

| # | Wat er komt | Hoe test je het | Zwaarte |
|---|---|---|---|
| B1 | **(Klaar, 0.9.0)** **Opruimen en het nieuwe begin klaarzetten.** De zwevende tekst "+10 XP" bij dode zombies verdwijnt (het XP-balkje en "Level up!" blijven). Hakken duurt langer: 8 slagen in plaats van 4 (ongeveer 5,5 seconden per boom). De hakbijl zit niet meer bij de eerste buit, maar in het eerste lichaam dat je op dag 5 loot (de vindplek kan later nog veranderen, zie de open vragen). Testmenu: "Direct hakken" (een boom valt bij de eerste slag) en "Geef de hakbijl". | Dood een zombie: geen "+10 XP" meer. Loot op dag 1: geen bijl. Geef jezelf de bijl via het testmenu en hak een boom: duurt het langer? Probeer "Direct hakken". | Licht |
| B2 | **(Klaar, 0.9.0)** **Vondst groot in beeld, met een gloed.** Vind je een voorwerp, dan verschijnt naast de melding het plaatje groot midden in beeld, met een gloed in de kleur van de zeldzaamheid. Vijf niveaus: wit (gewoon), groen, blauw, paars, oranje. De hakbijl heeft een witte gloed. Na een paar seconden (of een tik) schuift het plaatje naar het vakje onderin. | Geef jezelf de bijl via het testmenu. Testmenu: "Toon alle gloeden" laat de vijf kleuren na elkaar zien. Zijn ze goed te onderscheiden? | Licht |
| B3 | **(Klaar, 0.10.0; eten sinds 0.15.0 in de proviand)** **Eigen tent en eten.** Naast het kampvuur staat vanaf het begin je eigen tentje (basismodel, met het palet). Zombies laten eten achter (blikjes) als buit. Een eten-teller bovenin. De held draagt eten mee (hooguit 3) en legt het vanzelf in een tent met ruimte als hij erlangs loopt (2 eten per tent). Iedereen eet 's ochtends vanzelf 1 eten uit een tent. Nog geen honger: dat komt in B4. | Loot na nacht 1. Loop langs je tent: komt het eten erin? Ga naar dag 2: is er 1 eten op? Testmenu: "+3 eten". | Middel |
| B4 | **(Klaar, 0.11.0 en 0.14.0; sinds 0.15.0 een hongerbalk, zie besluit 15)** **Honger.** Heeft iemand die dag niet gegeten, dan zakt vanaf het begin van de nacht zijn leven langzaam, tot de middag van de volgende dag: dan is hij dood. Wie honger heeft, herstelt niet vanzelf. Eet hij voor de middag (eten in de tent, of de held brengt het), dan stopt het zakken. Een klein teken boven het hoofd laat honger zien. De held zelf sterft niet aan honger: hij wordt zwak (minder leven en langzamer) tot hij eet (besluit 15). | Testmenu: "Eten weg". Ga de nacht in: zakt het leven langzaam? Leg 's ochtends eten in de tent: stopt het? Wacht eens tot de middag zonder eten. | Middel |
| B5 | **(Klaar, 0.12.0)** **Lappen.** Vanaf nacht 2 laten zombies lappen achter (sinds 0.20.0: elke zombie 1 lap, vanaf nacht 1). Een lappen-teller bovenin. De held draagt alle lappen mee (ze zijn licht). | Loot na nacht 2. Komen er lappen bij? Ongeveer de helft van de lichamen heeft er een. Testmenu: "+10 lappen". | Licht |
| B6 | **(Klaar, 0.12.0)** **Tent maken.** Op het bord "Bouwen" staat nu als eerste de **Tent** (12 lappen). Opslag en muur staan erop, maar op slot tot je de hakbijl hebt ("hakbijl nodig"). Een tent plaats je zoals nu de opslag (blauwe tekening slepen, "Plaats"). De held legt vanzelf lappen neer en de tent wordt stap voor stap echt. Een tent heeft 2 slaapplekken en 2 plekken voor eten. Bij game over verdwijnt alles behalve je eigen tent. | Testmenu "+10 lappen" (twee keer). Plaats een tent en breng de lappen. Ligt er eten in als je erlangs loopt? | Middel |
| B7 | **(Klaar, 0.14.0; eten sinds 0.15.0 bij de proviand, ze lopen er elke ochtend heen; sinds 0.18.0 komen ze naar het vuur, zie besluit 15)** **Overlevenden rekruteren.** Is er een tent met vrije slaapplekken, dan staat op de ochtend van dag 4 (of later) per vrije slaapplek één overlevende (een tent heeft 2 plekken, dus meestal 2) ergens aan de rand van het bos (een pijltje aan de schermrand wijst ze aan). Loop erheen en sta stil: er loopt een balkje vol (zoals looten). Daarna lopen ze mee naar het kamp. Ze slapen in de tent en eten 1 keer per dag mee. Overdag staan of zitten ze bij hun tent (werk geven komt in fase 2). | Testmenu: "Spring naar dag 4" met een tent. Vind je ze? Lopen ze mee? Gaat er 's ochtends 3 eten af? | Zwaar |
| B8 | **(Klaar, 0.17.0; sinds 0.18.0 kogels uit de wapenkamer en meelopen over de muur)** **Samen de nacht door.** 's Nachts verdedigen de overlevenden het kamp. Ze blijven bij het vuur en de tenten en schieten op de dichtstbijzijnde zombie binnen bereik, met kogels uit de gezamenlijke voorraad (besluit 15). Elke overlevende draagt een eigen voorraadje kogels; is dat op, dan moet hij het aanvullen. Zolang er nog geen wapenkamer is, vult hij aan bij het vuur. Zombies vallen ook hen aan. Een overlevende heeft eigen leven, herstelt overdag, en kan doodgaan (dan komt zijn slaapplek vrij). Zuinig: één gedeelde manier van doel kiezen, en overlevenden buiten beeld minder vaak bijwerken. | Testmenu: "+2 overlevenden". Speel een nacht: schieten ze mee? Laat er een sterven (testmenu "Zombie-schade aan"). Meet de zware test met 2 overlevenden. Klaar in 0.17.0: zie de vastgelegde keuzes bij besluit 15. | Zwaar |
| B9 | **Dag 5 en de balans van de eerste vijf dagen.** De hakbijl op dag 3 (besluit 0.18.0; eerst dag 5) met de witte gloed (B2). Daarna gaat het verder zoals nu: hakken, dragen, opslag en muren. De nachten 1 tot en met 5 krijgen de nieuwe aantallen (zie de balans hieronder). We spelen samen de eerste vijf dagen en stellen bij. **Open vraag voor B9 (0.12.1):** de hakbijl op dag 5 is misschien te laat (dagen 1 tot en met 4 zonder hakken, en sinds 0.12.1 duurt een dag 5 minuten). Bij het testen van B9 beslissen we of hij eerder komt. **Beslist (0.18.0): de hakbijl komt op dag 3.** **Beslist (0.24.0): de hakbijl zit in het eerste lichaam dat je op dag 1 loot; de tweede gegarandeerde bijl op dag 2.** | Begin een nieuw spel zonder testmenu en speel tot en met dag 5. Voelt elke dag anders? Is het spannend maar haalbaar? | Middel |

Daarna gaan de K-stappen verder met K11 (Herstellen). K12 (Voedsel) is grotendeels vervangen door B3 en B4; de bessenstruiken blijven daar wel bij, als losse stap na K11.

#### Wat er al gebouwd is en hoe het past

Niets wordt verwijderd; alleen wanneer het in het spel komt, verandert.

| Wat er al is | Blijft | Verschuift of verandert |
|---|---|---|
| **Hakbijl** (K5: in het eerste lichaam dat je loot, met de melding "Hakbijl gevonden") | De bijl als wapen en gereedschap, het vakje onderin, de melding. | Komt op dag 1 (sinds 0.24.0; daarvoor dag 3 sinds 0.18.0, eerst dag 5), met het grote plaatje en de witte gloed (B2). |
| **Hakken** (K7) | Alles: armbeweging, snippers, omvallen, stammen, teruggroeien, "Bomen sneller laten groeien". | Duurt langer: 8 slagen (B1). Testmenu "Direct hakken". |
| **Dragen** (K8) | Alles: stilstaan en balkje, stammen op de rug, 2 tegelijk. | Pas nodig vanaf de hakbijl (sinds 0.24.0 dag 1). Eten en lappen draagt de held los daarvan (geen stammen-plek). |
| **Opslag** (K9 en K10) | Alles: hekje, 50 hout, stapels, ophalen. | Is niet meer het eerste bouwwerk: dat wordt de tent (B6). De opslag staat op slot tot de hakbijl. Eten gaat niet in de opslag, maar in tenten. |
| **Muren** (K9, K10 en de vloeiende muren uit 0.8.1) | Alles: tekenen, hout brengen, kapotslaan, afbreken, geen ring. | Op slot tot de hakbijl (sinds 0.24.0 dag 1). |
| **Bord "Bouwen"** | Het bord, de bouwstand, de bouwgrens, "Weghalen" en "Afbreken?". | Krijgt de Tent als eerste rij, met een prijs in lappen (B6). |
| **Held-verbeteringen** (K4: leven, snelheid, dragen) | Leven en snelheid helpen meteen. | "Dragen" helpt pas vanaf dag 5. Voorstel: die rij laten staan, met de opmerking "na de hakbijl" (open vraag). |
| **Ervaringspunten** | Het XP-balkje en "Level up!". | Alleen de zwevende tekst "+10 XP" verdwijnt (B1). |
| **Looten** (3 seconden, kogels en munten) | Alles. | Een lichaam kan nu ook eten en lappen bevatten (B3, B5). |
| **Testmenu "+20 hout"** | Blijft. | Krijgt gezelschap: "+3 eten", "+10 lappen", "Eten weg", "+2 overlevenden", "Direct hakken", "Geef de hakbijl". |
| **Game over** | Alles gaat terug naar het begin. | Je eigen tent blijft altijd staan (het is je startpunt). |

#### Voorstel voor de balans van de eerste vijf dagen

Alle getallen komen in `instellingen.ts`. Het is een begin; in B9 stellen we samen bij.

**Balans-simulatie (0.19.1, voorbereiding op B9).** `node scripts/balans-simulatie.mjs` speelt dag 1 tot en met 8 met drie soorten computerspelers (goed, gemiddeld, slecht), met de echte getallen uit `instellingen.ts`. Het is een model: hoe lang zombies op het vuur slaan en hoeveel de speler doodt, zijn aannames (bovenin het script). Uitkomst (0.19.1): het kampvuur herstelt niet tussen de nachten, dus schade stapelt op en het vuur dooft bij alle spelers vóór dag 8. Met herstel elke ochtend haalt een goede speler dag 8 altijd, een gemiddelde speler alleen als zombies korter op het vuur slaan, een slechte speler nooit. Verder: kogels krap vanaf nacht 3, hout is de rem op muren (een ring kost ongeveer 7 dagen hakken), eten en lappen kloppen ongeveer. Advies in het verslag van 0.19.1; nog niets aangepast. Opties: `--vuurHerstel` en `--aanVuur=5`.

| Wat | Voorstel | Waarom |
|---|---|---|
| Zombies per nacht | 12, 15, 18, 22, 30 (nu: 12, 16, 20, 26, 32) | Tot en met nacht 4 ben je alleen en zonder muren: iets rustiger. In nacht 5 ben je met z'n drieën: een flinke sprong. |
| Leven en snelheid per zombie | Zoals nu (20, 22, 25, 28, 32 leven) | Daar is niets mis mee. |
| Eten per zombie | Nacht 1: 40% kans op 1 blikje. Daarna 30%. | Nacht 1 is de eten-nacht: ongeveer 5 blikjes. Later ongeveer 4 à 7 per nacht. |
| Lappen per zombie | Nacht 1: geen. Vanaf nacht 2: 50% kans op 1 lap. Sinds 0.20.0: elke zombie 1 lap, vanaf nacht 1. | Na nacht 2 ongeveer 7, na nacht 3 ongeveer 16: genoeg voor één tent op dag 3. |
| Lappen per tent | 12 | Wie in nacht 2 en 3 maar 60% van de zombies verslaat, heeft er ongeveer 10: de tent komt dan op dag 4, de overlevenden op dag 5. |
| Eten per tent | 2 plekken (ook de eigen tent). De held draagt er hooguit 3 mee. | Eén persoon heeft genoeg aan zijn eigen tent. Met drie mensen en twee tenten heb je 4 plekken voor 3 monden: krap, en dat is de bedoeling. |
| Eten per persoon | 1 per dag, 's ochtends vanzelf uit een tent | Eenvoudig en voorspelbaar. |
| Slaapplekken | Eigen tent: 1 (de held). Elke nieuwe tent: 2. | Twee overlevenden per tent, zoals besloten. |
| Hoe snel honger doodt | Het leven zakt gelijkmatig van vol naar 0, van het begin van de nacht tot de middag van de volgende dag. Nacht 4 (90 s) plus een halve dag (75 s) = 165 s, dus ongeveer 0,6 leven per seconde bij 100 leven. | Je hebt de hele ochtend om nog eten te brengen. Zombieklappen komen er wel bovenop. |
| Hakken | 8 slagen per boom, ongeveer 5,5 seconden | Met 3 à 4 stammen per boom komt hout langzamer binnen, zodat de balans van opslag en muren niet wegloopt. |
| Overlevende (B8) | 60 leven, eenvoudig wapen: 6 schade, 1 schot per seconde, bereik 160. Kogels uit de gezamenlijke voorraad; hij draagt er zelf 30 (meer met een kogelriem als buit). | Samen ongeveer even sterk als de held met zijn pistool. Zo is nacht 5 met 30 zombies te doen. |

**Rekensom (alles verslaan):**

| Na nacht | Eten erbij | Lappen erbij | Monden | Plek voor eten | Wat kan er |
|---|---|---|---|---|---|
| 1 | ongeveer 5 | 0 | 1 | 2 (+3 dragen) | eten voor dag 1 en 2 |
| 2 | ongeveer 4,5 | ongeveer 7 | 1 | 2 (+3) | nog geen tent |
| 3 | ongeveer 5,5 | ongeveer 9 (samen 16) | 1 | 2, na de tent 4 | tent op dag 3 |
| 4 | ongeveer 6,5 | ongeveer 11 | 3 vanaf dag 4 | 4 (+3) | 2 overlevenden; met de lappen kan een derde tent, maar meer mensen vraagt meer eten |
| 5 | ongeveer 9 | ongeveer 15 | 3 | 4 (+3) | hakbijl; meer mensen alleen als het eten het aankan |

Meer mensen rekruteren loont dus niet vanzelf: elke extra persoon eet elke dag, en eten komt alleen van verslagen zombies (en later bessen).

#### Open vragen voor de eigenaar (beantwoord, zie besluit 15)

_De antwoorden staan in hoofdstuk 8 bij besluit 15. Waar ze botsen met de stappen of de balans hierboven, gelden de antwoorden._

1. **Waar vind je de hakbijl op dag 5?** Voorstel: in het eerste lichaam dat je op dag 5 loot (dat is het eenvoudigst en lijkt op nu). Een andere mogelijkheid: een vaste vindplek in het bos (een oud kamp of een boomstronk), waar een pijltje naar wijst.
2. **Wat gebeurt er als de held zelf van honger sterft?** Een overlevende is dan echt dood. Maar de held komt nu altijd terug bij het vuur. Voorstel: de held komt terug, maar met de helft van zijn leven, tot hij weer gegeten heeft. Of: honger van de held is game over.
3. **Waar schieten overlevenden mee?** Voorstel: een eigen eenvoudig wapen met onbeperkte kogels. Een andere mogelijkheid: ze gebruiken jouw kogels (spannender, maar je raakt sneller op).
4. **Rekruteren: altijd 2 tegelijk?** Of verschijnt er per vrije slaapplek één overlevende?
5. **De vijf kleuren van zeldzaamheid.** Het palet heeft nu geen wit en geen goed groen (zombiegroen is van de zombies). Mogen er twee paletkleuren bij, of gebruiken we oud papier voor "gewoon"? En heten de niveaus dan gewoon, ongewoon, zeldzaam, episch, legendarisch (nu zijn het er vier)?
6. **De held-verbetering "Dragen"** helpt pas vanaf dag 5. Laten staan, verbergen tot de hakbijl, of vervangen door iets voor eten en lappen?
7. **Game over:** blijft je eigen tent staan en begin je weer op nacht 1 zonder bijl? (Voorstel: ja.)
8. **Gaat eten dat niet meer past verloren?** Voorstel: het blijft in het lichaam liggen tot het begin van de nacht, net als kogels (besluit 13).

#### Risico's

| Risico | Wat we eraan doen |
|---|---|
| Dag 1 tot en met 4 voelen leeg zonder hakken en bouwen | Elke dag een eigen doel (eten, lappen, tent, mensen). De dag duurde 150 seconden; sinds 0.12.1 is dat 5 minuten (op verzoek), dus dit risico is groter. Zie ook de open vraag bij B9 (hakbijl eerder?). Testen in B9. Eventueel de eerste dagen korter maken. |
| Overlevenden maken het spel zwaar voor de telefoon (meer figuren die schieten en geraakt worden) | Eén gedeelde manier van doelen zoeken, overlevenden buiten beeld minder vaak bijwerken, meten met de zware test in B8. |
| Honger voelt oneerlijk of als straf | Honger begint pas 's nachts en je hebt de hele ochtend om te redden. Een duidelijk teken boven het hoofd. Testen in B4. |
| Te veel nieuwe tellers bovenin (kogels, munten, eten, lappen, XP) | In B3 en B5 de tellers samen netjes indelen; munten eventueel kleiner of in het pauzebord. |
| De hakbijl op dag 5 verandert alle bestaande balans (hout, muren) | Muren en opslag blijven gelijk; alleen het moment verschuift. In B9 spelen we tot en met dag 7 om te kijken of het daarna nog klopt. |
| Een speler met weinig verslagen zombies komt in een spiraal (geen eten, honger, minder kracht) | Lappen en eten komen elke nacht weer; zombies per nacht blijven laag tot nacht 4. In B9 bekijken we de slechtste speler: haalt die dag 5 nog? |

### 3.1 Het nieuwe stappenplan

**Volgorde sinds december 2026:** eerst de B-stappen uit 3.0 (het nieuwe begin, dag 1 tot en met 5). Daarna gaan de K-stappen hieronder verder met K11. K12 (Voedsel) is grotendeels vervangen door B3 en B4.

Elke stap past in één werksessie en is daarna speelbaar op de telefoon. De volgorde maakt de kern zo snel mogelijk speelbaar: eerst overleven met beperkte kogels, dan looten, dan hout, dan bouwen.

| # | Wat er komt | Hoe test je het | Zwaarte |
|---|---|---|---|
| K1 | **Kogels.** De held begint met een beperkt aantal kogels. Naast de muntenteller komt een kogelteller. Zijn de kogels op, dan pakt de held vanzelf zijn mes: hij slaat naar zombies dichtbij, met een duidelijke zwaai. In nacht 1 gaat een zombie in één messlag dood. Zombies laten 's nachts geen munten meer vallen; munten worden buit (K3). | Speel nacht 1 en schiet alles leeg. Pakt de held vanzelf zijn mes? Zie je de zwaai? Kun je nacht 1 nog winnen? | Middel |
| K2 | **Lichamen en vanzelf dag en nacht.** Dode zombies blijven liggen tot de dag. De dag heeft een klok en gaat vanzelf over in de nacht. "Start de nacht" maakt de dag korter; langer maken kan niet. Alleen het kampvuur geeft licht. Zombies buiten het licht zijn nog zwak te zien. Het leven van de held vult vanzelf langzaam aan. Vastgelegd: 's nachts kan de held niet hakken, looten of bouwen. | Wacht een hele dag af: begint de nacht vanzelf? Blijven de lichamen liggen? Zie je zombies in het donker nog net? Komt het leven van de held langzaam terug? | Middel |
| K3 | **Vakjes onderin (pistool en mes) en looten.** Onderin staan kleine vakjes: pistool en mes. Eén tik wisselt wat de held vasthoudt. Zijn de kogels op, dan springt hij vanzelf naar het mes. Looten: overdag loop je naar een lichaam. Er verschijnt een balkje dat in 2,5 seconde volloopt, en de held bukt. Daarna krijg je buit (kogels en munten) en verdwijnt het lichaam. 's Nachts kan looten niet. | Wissel tussen pistool en mes; start de joystick niet? Loot de lichamen van nacht 1. Krijg je kogels en munten? Stopt het balkje als je wegloopt? | Zwaar |
| K4 | **Ervaringspunten.** Elke verslagen zombie levert ervaringspunten op (kort "+XP" bij de zombie, een klein balkje in de HUD). Bij genoeg punten krijg je een verbeterpunt. Overdag en in de pauze besteed je die in het bord "Held": meer leven, sneller lopen, meer dragen (dragen werkt pas vanaf K8). Elke verbetering heeft een paar niveaus. Ervaringspunten blijven als de held doodgaat; bij game over gaan ze voorlopig terug naar nul. | Verdien punten en besteed ze. Merk je het verschil? Blijven ze na doodgaan? | Middel |
| K5 | **De bijl.** De eerste zombie die je loot, levert gegarandeerd de hakbijl op, met de melding "Hakbijl gevonden!" (sinds 0.3.1; eerst was het bij zonsopgang na nacht 1). Hij komt in de rij met spullen boven het vakje. Met de bijl slaat de held vanzelf naar zombies dichtbij: meer schade dan het mes, minder bereik dan het pistool. Hakken komt in K7. | Kies de bijl. Slaat hij harder dan het mes? Zie je de zwaai? | Licht |
| K6 | **Gras en bos.** De lege kaart met raster wordt één vaste kaart met gras en bosjes bomen rond het kamp. Klaar in 0.4.0: de kaart staat als tekstraster in `src/config/kaart.ts` (`.` gras, `B` bos), met een open plek rond het vuur. Aangepast in 0.5.0: de held en zombies lopen onder de boomkruinen door en worden eronder getekend (je ziet ze er niet). Alleen de stam geeft een klein duwtje opzij. Zombies lopen rechtdoor door het bos en kunnen er onverwacht uit komen. Een zombie onder een kruin is verstopt: vanaf open terrein schiet de held er niet vanzelf op, maar staat hij heel dichtbij, dan pakt de held vanzelf mes of bijl. Staat de held zelf onder de bomen, dan schiet hij gewoon op alles (sinds 0.6.0; een verborgen regel, zie de ontwerpregels). In 0.6.0 is de kaart groter geworden (64 × 64 vakjes, meer bos) en kun je zoomen door met twee vingers te knijpen. | Loop door het bos. Blijf je haken aan bomen? Blijft het spel vlot? | Middel |
| K7 | **Hakken.** Met de bijl in de hand hakt de held overdag vanzelf als hij bij een boom staat: armbeweging, houtsnippers, de boom schudt en valt om. Er blijven stammen liggen. Een zombie dichtbij gaat voor. Klaar in 0.7.0: na 4 slagen valt de boom om en blijven er 3 à 4 stammen liggen. Bomen groeien langzaam terug, alleen op plekken waar in de begin-kaart een boom stond en alleen als er nog bomen in de buurt staan; een helemaal gekapt groepje groeit nooit terug. Testmenu: "Bomen sneller laten groeien". | Hak een boom om. Zie je elke slag? Hoeveel stammen krijg je? | Middel |
| K8 | **Dragen.** Stammen pak je NIET vanzelf op tijdens het hakken. Om hout op te pakken sta je stil bij de stammen en loopt een balkje vol, net als bij looten, maar iets sneller dan looten. Zo kan de speler eerst meerdere bomen hakken en daarna pas het hout oppakken. De held draagt eerst 2 stammen tegelijk en je ziet ze op zijn rug. Zolang er geen opslag is, breng je ze rechtstreeks naar een bouwplan. Klaar in 0.8.0: oppakken duurt 2 seconden per stam (looten 3). Staat er met de bijl in de hand een boom dichterbij dan de stam, dan hakt hij eerst; een half omgehakte boom hakt hij eerst om. 1 stam = 1 hout. De stammen liggen dwars op zijn rug. | Pak stammen op. Zie je ze op zijn rug? Kun je er niet meer dan 2 dragen? | Middel |
| K9 | **Bouwplan tekenen.** Overdag is er de knop "Bouwen". Je tekent een opslag (vierkant hekje), of trekt met je duim een muur van punt A naar punt B. Het plan is een doorschijnende blauwe bouwtekening, met het benodigde hout erbij. Wissen en "Terug" kunnen ook. De dagklok loopt door. Klaar in 0.8.0: de knop "Bouwen" opent een houten bord (Opslag 6 hout, Muur 5 hout per stuk, Weghalen). De camera zoomt uit naar het kamp en de bouwgrens is te zien. Een stuk muur is één vakje (recht of schuin); je trekt hooguit 12 stukken in één keer, en alleen als alles kan (anders gebeurt er niets). De opslag sleep je met je duim (de tekening schuift mee, je hoeft hem niet aan te raken) en zet je neer met "Plaats". "Terug" haalt de laatste muur weg. Een gesloten ring en muren die elkaar kruisen kunnen niet (zolang er geen poort is). Poort en toren volgen in K13 en K17. | Teken een opslag en een paar muren. Kun je ze weer wissen? Is goed te zien hoeveel hout nodig is? | Zwaar |
| K10 | **Bouwen met hout en de opslag.** Loop met hout naar de bouwtekening: de held legt het vanzelf neer en het bouwwerk wordt stap voor stap echt. Het eerste bouwwerk van dag 1 is de opslag (5 à 6 hout). Daarna kun je hout in de opslag leggen (beperkte inhoud) en er weer uit halen. Zombies blijven staan bij een muur en slaan hem kapot. Klaar in 0.8.0: zie de vastgelegde keuzes bij besluit 14. | Bouw op dag 1 de opslag, leg er hout in en bouw daarna een stuk muur. Lopen zombies op de muur stuk? | Zwaar |
| K11 | **Herstellen. Klaar in 0.24.0.** Sta met hout bij een beschadigde muur of toren: de held repareert vanzelf. Hout in het kampvuur herstelt het leven van het vuur. Staat het vuur op 0, dan is het game over. Deels klaar in 0.20.0: het kampvuur herstelt overdag vanzelf tot de helft, en een stam erin geeft 50 leven (ook 's nachts). Sinds 0.24.0 ook muren, poorten, losse fakkels, tenten, de proviand en de gebouwen: overdag legt de held een stam per keer (kort balkje, geluid), elke stam geeft een stuk leven terug. Helemaal herstellen kost nooit meer stammen dan opnieuw bouwen (een muur van 8 hout: hooguit 8 stammen; geen lappen). Tent en proviandkist (geen hout nodig om te bouwen) kosten 2 stammen (`herstel.tentStammen`, `herstel.kistStammen`). Bouwers van de werkplaats herstellen met hout uit de opslag als er geen bouwtekening op hout wacht: eerst het meest beschadigde, bij gelijk het dichtst bij het vuur. Schade zie je aan donkerder hout en scheuren (geen levensbalk); tik overdag of in de bouwstand op iets en je ziet even zijn leven. 's Nachts herstelt niemand (alleen het vuur met een stam). Zombies slaan nu alleen muren, poorten en losse fakkels; tenten en gebouwen raken alleen beschadigd via het testmenu. | Laat een muur beschadigen en repareer hem. Vul het vuur bij. | Middel |
| K12 | **Voedsel.** De held eet 1 voedsel per dag uit de opslag. Voedsel vind je door te looten (blikjes) en door bessen te plukken van bessenstruiken. Geen eten (voorlopig): het leven herstelt niet en je loopt langzamer. | Eet een paar dagen, en sla een keer over. Merk je het verschil? | Middel |
| K13 | **(Klaar, 0.18.1)** **Poort.** In het bouwplan maak je van een stuk muur een poort. De held loopt erdoor, zombies niet. | Loop door de poort heen en terug. Slaan zombies de poort kapot? | Middel |
| K14 | **Voorwerpkaarten en zeldzaamheid.** Buit kan ook een voorwerp zijn, in vier zeldzaamheden. Een nieuwe vondst toont de kaart, met een gekleurde rand. Dubbel tikken op een vakje toont de kaart. | Loot tot je een voorwerp vindt. Is de zeldzaamheid duidelijk? Klaar in 0.30.0: vijf zeldzaamheden (wit, groen, blauw, paars, oranje) voor pistool, hakbijl en lantaarn; de kaart staat bij elke vondst van de held onder het plaatje; wat overlevenden vinden staat in het overzicht aan het eind van de dag; zie het versielogboek. | Middel |
| K15 | **Verzamelmenu.** Een menu met alle gevonden kaarten. Niet-gevonden kaarten zijn een lege plek. Gevonden kaarten blijven ook na game over. | Open het menu na een paar nachten. Klaar in 0.30.0: de knop "Verzameling" op het pauzebord. | Licht |
| K16 | **Lantaarns.** Lantaarns zijn buit, van basis tot legendarisch. De held draagt er een aan zijn riem, en die geeft licht. Rond dag 3 vind je zeker een basislantaarn. | Speel tot dag 3: vind je de lantaarn? Klaar in 0.30.0, met de verborgen regel dat een felle lantaarn zombies van verder en sneller lokt. | Middel |
| K17 | **Toren van hout.** Bouw een toren via het bouwplan. De held kan erop staan en schiet dan verder. Zombies kunnen hem daar niet raken; ze vallen de toren aan, die eigen leven heeft. Op muren en torens zie je lege posten voor fase 2. | Ga op de toren staan. Schiet je verder? Slaan zombies de toren in plaats van jou? Klaar in 0.29.0: de houten muurtoren (op een stuk muur, met een tik in de bouwstand) en de losse uitkijktoren; zie het versielogboek. De lege posten voor fase 2 zijn vervangen door de bewakers (0.21.0), die nu ook op een toren gaan staan. | Middel |
| K18 | **Landschap: rivier, bergen, heuvels** (klaar in 0.26.0). Een getekende kaart (`src/config/kaart.ts`): een rivier van boven naar onder met een bocht vlak bij het vuur, een bergwand links van het kamp, bergen als rand van de kaart, een paar heuvels. Rivier en berg zijn hard voor iedereen; kogels gaan over water, niet door een berg; zicht gaat niet door een berg. Vanaf een heuvel schieten de held en bewakers verder (verborgen, ×1,35). Oude opgeslagen spellen (versie 1 of een andere kaart) worden geweigerd. **Later:** een toren op een heuvel ziet en schiet verder (zodra er torens zijn: dezelfde `landschap.bereikFactor` gebruiken, hoger = verder). Tunnels door bergen: niet (besluit Mike, 0.26.0). **Nieuw uiterlijk in 0.27.0:** zie het versielogboek (vloeiende vormen in plaats van vakjes, één keer geschilderd bij het opstarten). **Klaar in 0.26.2:** een muur die vlak bij een berg of de rivier begint of eindigt, loopt er 14 beeldpunten in door (geen gat); muur plus berg of rivier telt als dichte ommuring (trappen en binnenkant). Bruggen op het bouwbord (24 hout, 240 leven, nog zonder eigen icoon): het midden boven water, beide uiteinden droog, vrij te draaien; iedereen kan erover, ook zombies (zij komen dan ook van de overkant); elke zombie op de brug doet 2 schade per seconde; kapot = weer water en een lege tekening; herstellen en bouwers zoals bij andere bouwwerken. | Komt niemand door de rivier of over een berg? Merk je dat je vanaf een heuvel verder schiet? | Zwaar |
| K19 | **Zombies zoeken hun weg** (klaar in 0.26.1). Eén stromingskaart voor alle zombies (`src/systemen/stroming.ts`): een raster van 32 beeldpunten, vanaf het vuur uitgerekend, alleen opnieuw als er een muur af, kapot of weg gaat, een poort open of dicht gaat, een brug of een gebouw verandert (ongeveer 2 ms op de testcomputer). Rivier, berg en vaste gebouwen: eromheen. Muur en dichte poort: duur naar hun leven, dus om een muur heen als dat niet veel verder is, anders door het zwakste stuk in de buurt. Bomen houden niemand tegen. Een zombie die recht naar het vuur kan, loopt recht; dichtbij gaat hij nog steeds op de held of een overlevende af. De omweg van 0.24.1 blijft als vangnet. Overlevenden gebruiken (nog) hun eigen looprooster. | Bouw een kamp met één poort. Gaan zombies naar de poort? | Zwaar |
| K20 | **Steen.** Rotsen bij de bergen leveren steen. Stenen muren zijn sterker. **Klaar in 0.26.3:** 12 rotsen (vast, raken niet op); je hakt met de hakbijl (er is nog geen houweel), elke 5 slagen valt er een blok steen (1 steen). Blokken oppakken, dragen (telt mee met stammen) en in de opslag leggen gaat zoals hout; de opslag houdt 60 blokken naast het hout. Teller steen in de tweede rij vakjes. Stenen muur op het bouwbord: per stuk 6 steen, 2 hout en 1 lap, 300 leven (hout: 120). Bouwers halen steen uit de opslag; houthakkers laten steen liggen. Nog niet: een houweel, stenen gebouwen. Een houten muur ombouwen naar steen: **gebouwd in 0.33.0** ("Maak van steen"). **Veranderd in 0.58.0:** steen hak je met een houweel (buit, rond dag 3 zeker een witte) en een rots is na 20 blokken op. | Bouw een stuk stenen muur. Houdt het langer stand? | Middel |
| K21 | **Afwerking en balans.** Samen spelen we nachten 1 tot 10 en stellen we de waarden bij. | Speel 10 nachten. Is het spannend maar haalbaar? | Middel |
| G1 | **(Klaar, 0.13.0)** **Geluid.** Basisgeluiden (schot, mes, bijl, hakken, vallende boom, kreunen, geraakt, sterven, knisperend vuur, looten, vondst per zeldzaamheid, bouwen, eten, "Level up!", dag en nacht), allemaal met code gemaakt. Knop "Geluid" op het pauzebord. | Zet het geluid aan, speel een dag en een nacht. Klopt de sfeer? | Zwaar |
| K22 | **Tutorial. Klaar in 0.45.0** (zie "Versie 0.45.0"). De eerste 2 dagen worden een speelbare uitleg die stap voor stap laat zien wat je moet doen (bijvoorbeeld: hak een boom, bouw de opslag, loot een zombie). Details volgen later. | Begin een nieuw spel. Snap je zonder uitleg van buiten wat je moet doen? | Middel |

**Later (niet in fase 1):**
- het landschap aanpassen, zoals een kanaal graven: fase 3 (grachten, kanalen en tunnels zijn er sinds 0.50.0);
- overlevenden die hakken, voedsel verzamelen en looten, en poppetjes op posten: fase 2;
- de opslag uitbreiden (upgrade);
- slapen: idee voor later.

**Opgelet:** hieronder (3.3 tot 3.9) staan nog de oude stapnummers uit het eerste voorstel. Waar ze botsen, gelden dit stappenplan en de besluiten in 3.9.

### 3.2 Wat blijft, wat verandert en wat eruit gaat

**Blijft (hergebruiken):**
- held, joystick, camera en kampvuur;
- zombies en golven per nacht;
- schieten, raakgevoel en snippers;
- held die doodgaat en terugkomt;
- de nachtlogica: de nacht eindigt als de tijd om is (sinds 0.4.0; overgebleven zombies vluchten bij zonsopgang);
- dag en nacht met donker en kampvuurlicht, de pauze en het testmenu;
- houten borden en knoppen;
- het instellingenbestand, de teksten en het palet;
- de stijlcontrole en het geheime testgebaar;
- de pijltjes aan de schermrand;
- de kaartjes voor wapens (`wapens.ts`) en zombies (`zombies.ts`).

**Verandert:**
- De **teller bovenin:** de muntenteller blijft, en er komt een kogelteller naast (later ook hout). Het tik-effect blijft.
- **Wapens** worden voorwerpkaarten:
  - `wapens.ts` krijgt mes, bijl en lantaarn erbij, en per kaart een zeldzaamheid;
  - het kaartje krijgt extra eigenschappen, zoals aanvalssnelheid, kracht, bereik en lichtsterkte.
- **Dag en nacht:** de dag krijgt een klok en gaat vanzelf over in de nacht. "Start de nacht" blijft als manier om de dag in te korten.
- **Licht:** het licht rond de held vervalt. Daarvoor in de plaats komt het licht van de lantaarn (stap K16, klaar in 0.30.0). De rekenmanier voor het donker blijft.
- **Zonsopgang-bord:** in plaats van "munten verdiend" komt "verslagen" en eventueel gevonden voorwerpen te staan.
- **Testmenu:** "+100 munten" blijft; "+50 kogels" komt erbij; "+20 hout" sinds 0.8.0 (in de opslag, of in de handen als er nog geen opslag is).
- **Muur en toren in `instellingen.ts`:** in plaats van een prijs in munten krijgen ze een prijs in hout. De toren wordt niet meer steeds duurder; dat paste bij geld, niet bij materialen.
- **Bouwen:** in plaats van muren uit een voorraad op een vakje plaatsen, teken je een bouwplan.

**Gaat eruit:**
- De winkel: `src/config/winkel.ts`, het winkelbord in `HudScene.ts`, de prijskaartjes en de winkelteksten. Verwijderd na K1 en K2 (besluit 12).
- De voorraad (muren en torens kopen): `voorraad`, `koop()`, `prijs()` en het voorraadregeltje. Verwijderd na K1 en K2 (besluit 12).
- Munten die zombies 's nachts laten vallen. Munten zelf blijven (als buit bij het looten), met de teller.
- Het licht rond de held (`dagNacht.heldLicht`).
- De ochtend-upgradekeuze (oude stap 11); daarvoor komen ervaringspunten (besluit 1).

### 3.3 Het landschap: met de hand of per spel anders?

| | Met de hand getekend | Per spel anders (gegenereerd) |
|---|---|---|
| **Voordelen** | Je bepaalt precies waar bos, rivier en bergen liggen. Makkelijk eerlijk en goed te balanceren. Altijd mooi. | Elk spel is anders, dus je speelt het vaker. Geen tekenwerk per kaart. |
| **Nadelen** | Na een paar keer ken je de kaart. Elke kaart kost tekenwerk. | Soms een lelijke of oneerlijke kaart (kamp ingesloten door bergen, geen bos dichtbij). Moeilijker te testen en te balanceren. |

**Voorstel: een mengvorm, in twee stappen.**
1. **Fase 1:** één kaart met de hand, als raster van vakjes (64 × 64 pixels) in een eenvoudig tekstbestand. Een letter per vakje: `.` gras, `B` bos, `~` rivier, `^` berg, `=` brug. De precieze plek van elke boom binnen een bosvak kiezen we met een vast willekeurig getal ("zaadje"), zodat het natuurlijk oogt maar altijd hetzelfde is. Dit is makkelijk te maken en te testen.
2. **Later:** hetzelfde raster wordt door een generator gevuld, met een nieuw zaadje per spel en vaste regels:
   - er ligt altijd bos binnen bereik van het vuur;
   - de rivier loopt altijd van rand tot rand;
   - het vuur staat nooit ingesloten.

   Met het zaadje kun je een goede kaart ook delen of opnieuw spelen.

**Op weg naar echte plaatjes in GTA 2-stijl (fase 4):**
- Het raster van vakjes past precies bij tegels (tiles). Phaser kan een raster rechtstreeks als "tegelkaart" tekenen.
- In fase 1 tekent `vormen.ts` gekleurde vlakken. In fase 4 kiest `plaatjes.ts` per vakje een tegel uit een tegelset. Dat gaat via dezelfde ingang `uiterlijk.ts`.
- Overgangen (oever van de rivier, rand van het bos) worden "slimme tegels": de tegel kijkt naar zijn buren en kiest het passende randje.
- Bergen en gebouwen krijgen in fase 4 hoogte, door een dak en zijkanten iets te verschuiven met de camera mee. Dat is het bekende 2,5D-effect van GTA 2. Spelregels veranderen daar niet door; het is alleen uiterlijk.

### 3.4 Bouwplannen tekenen met één duim

- **Knop "Bouwen"** (alleen overdag, onderin bij de vakjes). Die zet de **bouwstand** aan:
  - De camera zoomt uit, zodat je het hele kamp ziet. Zo hoef je niet te schuiven.
  - De joystick staat uit.
  - Onderin verschijnt een balk met: **Muur, Poort, Toren, Wissen, Terug, Klaar**.
  - De dagklok loopt door. Zo blijft de dag spannend, en tekenen gaat snel. Zie 3.9.
- **Muur trekken:** kies "Muur" en trek met je duim de lijn die je wilt, en laat los.
  - Sinds 0.8.1 volgt de muur je duim, ook in een bocht of rond. Hij wordt licht gladgestreken (geen bibberlijn, geen scherpe hoekjes) en verdeeld in gelijke stukken van ongeveer één vakje.
  - Begin of eindig je vlak bij het uiteinde van een muur, dan sluit de nieuwe muur daar netjes op aan.
  - Tijdens het slepen zie je de blauwe tekening en het benodigde hout, bijvoorbeeld "30 hout".
  - Rood betekent dat het niet kan, bijvoorbeeld in de rivier of door een boom.
- **Toren:** kies "Toren" en tik op een plek. Je ziet eerst een blauwe schaduw. Tik nog eens om te bevestigen, of tik ergens anders om hem te verplaatsen.
- **Poort:** kies "Poort" en tik op een stuk geplande (of gebouwde) muur. Dat stuk wordt een poort.
- **Draaien:** is niet nodig.
  - De richting van een muur volgt uit het slepen.
  - Een poort volgt de muur.
  - Een toren is rond of vierkant.
- **Verwijderen:** kies "Wissen" en tik op een stuk plan; dat stuk verdwijnt.
  - Is een muur al deels gebouwd, dan vraagt een houten bordje "Afbreken?". Je krijgt de helft van het hout terug.
- **Terug:** maakt de laatste actie ongedaan.
- **Klaar:** sluit de bouwstand. Overdag blijft het plan zichtbaar als doorschijnende blauwe tekening. 's Nachts zie je het plan niet.

### 3.5 De vakjes voor wat je vasthoudt, en de voorwerpkaarten

**De vakjes:**
- Twee tot vier vierkantjes van 48 pixels, onderaan rechts in een rij.
  - Ze staan boven de veilige rand, zodat de veegbalk van de iPhone niet in de weg zit.
  - De TEST-knop staat linksonder; daar is geen botsing.
- **Wisselen:** één tik op een vakje. Het gekozen vakje heeft een oranje rand (kampvuurkleur).
- **Kogels:** in het pistoolvakje staan de kogels klein in de hoek. Zijn ze op, dan wordt dat getal rood (roest) en zie je een klein mesje over het pistool.
- **Joystick:** de joystick start nergens waar een knop of vakje ligt. Dat werkt al zo voor alle knoppen. De rest van het scherm blijft vrij voor de joystick.
  - De vakjes zijn klein en half doorzichtig tot je ze aanraakt.
- **Dubbel tikken op een vakje** toont de kaart van dat voorwerp. Dit is veilig: de eerste tik wisselt naar dat voorwerp, en dat wilde je meestal toch al.

**De voorwerpkaarten:**
- Een staande kaart, ongeveer 220 × 300 pixels, van oud papier, met:
  - bovenaan de naam in Permanent Marker;
  - in het midden het voorwerp (eerst een eenvoudige vorm);
  - onderaan de eigenschappen als korte balkjes, bijvoorbeeld kracht, snelheid, bereik en licht;
  - een gekleurde rand voor de zeldzaamheid.
- **Nieuw voorwerp gevonden:** de kaart komt kort groot in beeld en het spel loopt door. Na 2,5 seconde, of als je tikt, vliegt de kaart naar het vakje of het verzamelmenu.
- **Verzamelmenu:** een knop in het pauzemenu. Het is een raster van kleine kaarten; niet-gevonden kaarten zijn een lege plek met een vraagteken.
- **Zeldzaamheid en randkleur:**
  - basis: bot (grijsbeige);
  - zeldzaam: een nieuwe kleur "blauwdruk" (blauw);
  - episch: een nieuwe kleur "paars";
  - legendarisch: gloed (goud).

  Het palet heeft nu geen blauw en geen paars. Ik stel voor er twee kleuren aan toe te voegen; "blauwdruk" is ook de kleur van de bouwtekening. Zie 3.9.
- **In de code:** de kaarten bouwen voort op `wapens.ts`. Dat wordt een algemeen bestand met voorwerpen (`voorwerpen.ts`), met per voorwerp een soort, een zeldzaamheid en eigenschappen. Een zeldzamer voorwerp is hetzelfde kaartje met hogere getallen.

### 3.6 Zombies en muren, poort en landschap

**Waar zombies verschijnen (sinds 0.7.0):**
- Rond het kampvuur ligt de **bouwgrens**: het gebied waarbinnen de speler muren mag bouwen. De grootte hangt af van het niveau van het kamp (zie "Kamp-niveaus" hieronder; waarden in `instellingen.kamp.bouwgrens`). De bouwgrens wordt niet getekend, alleen in testmodus.
- Zombies verschijnen buiten de bouwgrens plus een vaste extra afstand. Bij voorkeur komen ze uit het bos: ze verschijnen onder boomkruinen, niet verder dan een vaste diepte voorbij die grens (zo zijn ze binnen redelijke tijd bij het kamp). Is daar geen bos, dan komen ze vanaf de rand van de kaart.
- Nooit binnen de bouwgrens, en later nooit vlak naast een gebouw. In de code is dat één regel ("verschijnverbod"): gebouwen en muren die later komen, melden zich daar ook aan en tellen dan vanzelf mee.

**Waarom zombies naar het vuur gaan:** ze worden vooral aangetrokken door licht en rook; dichtbij gaan ze op de held af. Verborgen (zie de ontwerpregels): een lantaarn op zijn felst trekt zombies sneller en van verder aan.

**Kamp-niveaus:** het kampvuur blijft altijd een vuur, in de "tuin" van de speler. Wat eromheen groeit is de eigen woning: bankjes, een tent, en uiteindelijk een groot huis. Elk niveau maakt de bouwgrens groter. Gebouwd in 0.49.0: bankje, tent, houten hut, groot huis (zie de versielijst).

1. **Eerst eenvoudig (stap K9 en K10):**
   - Zombies lopen recht naar het vuur, of naar de held als die dichtbij en hoorbaar is. Dat doen ze nu ook al.
   - Staat er een muur of poort in de weg, dan blijven ze staan en slaan ze erop tot hij kapot is.
   - Bomen houden niemand tegen: zombies lopen rechtdoor onder de kruinen door. Alleen de stam geeft een klein duwtje opzij (sinds 0.5.0; in 0.4.0 liepen ze nog om bosjes heen).
2. **Rivier en bergen (stap K15):** water en bergen zijn "hard": niemand loopt erdoorheen. Een zombie die vastloopt, glijdt langs de rand. Vlakbij een brug kiest hij die. Het is eenvoudig, maar het kan een zombie laten hangen. Daarom komt K16 er direct achteraan.
3. **Padzoeken (stap K16):**
   - Eén **stromingskaart** voor alle zombies samen. Vanaf het vuur rekenen we voor elk vakje uit welke kant het snelst naar het vuur leidt. Elke zombie kijkt alleen naar zijn eigen vakje en loopt die kant op. Dat is snel, ook met 80 zombies, en hoeft alleen opnieuw als er iets gebouwd of gesloopt wordt.
   - Een muur telt als "duur maar mogelijk", rivier en berg als "onmogelijk". Is de weg om de muur heen veel langer, dan slaan zombies zich door de muur heen. Anders lopen ze naar de poort of om de muur heen.
   - Later (fase 3) kun je met een gegraven kanaal de stroming sturen. Dat werkt dan vanzelf, omdat de stromingskaart opnieuw wordt berekend. (Sinds 0.50.0: een kanaal is hard, een droge gracht duur; zie "Versie 0.50.0".)

### 3.7 Eerste balans

Alle getallen komen in `instellingen.ts` en de voorwerpkaarten. Het is een begin; in K18 stellen we het samen bij.

| Wat | Voorstel |
|---|---|
| Kogels bij de start | 60 (genoeg voor nacht 1 met wat missers: 12 zombies × 2 kogels) |
| Kogels als buit | Sinds 0.5.0: een lichaam heeft gemiddeld ongeveer evenveel kogels als je nodig had om die zombie neer te schieten (keer 1,1 voor missers), met spreiding. Je krijgt dus ongeveer terug wat je verschiet. De held draagt hooguit 100 kogels (later meer met een kogelriem of verbetering); de rest blijft in het lichaam. Lichamen die bij het begin van de nacht nog niet geloot zijn, verdwijnen met hun buit (besluit 13). |
| Mes (reserve) | 20 schade, 2,5 slagen per seconde, bereik 28. Een loper in nacht 1 heeft 20 leven: één slag. Zombies slaan 1 keer per seconde, dus de held is sneller. |
| Bijl (basis) | 30 schade, 1,5 slagen per seconde, bereik 34. Hakken: 1 slag per 0,7 seconde. |
| Pistool (basis) | Zoals nu: 10 schade, 2 schoten per seconde, bereik 220. |
| Boom | 8 slagen (ongeveer 5,5 seconden; sinds 0.9.0, eerst 4), levert 3 tot 4 stammen. 1 stam = 1 hout. |
| Dragen | 2 stammen tegelijk. Later meer, met een draagframe of rugzak als buit. Een stam oppakken (of uit de opslag halen) duurt 1,2 seconde (sinds 0.8.1; eerst 2). |
| Opslag | 6 hout, inhoud 50 hout (sinds 0.8.1; eerst 30) |
| Muur van hout | 10 hout per stuk muur van 2 vakjes (128 pixels), 150 leven per stuk. Gebouwd (sinds 0.16.0, muren om op te lopen, 30 breed): 8 hout en 120 leven per stuk van 1 vakje (eerst 5 hout en 75 leven bij 12 breed). |
| Poort van hout | 15 hout, 200 leven |
| Toren van hout | 30 hout, 300 leven, 2 posten |
| Posten op muren | 1 post per 4 stukken muur (ongeveer 8 vakjes) |
| Muur van steen (K17) | 10 steen per stuk, 400 leven |
| Dag | 5 minuten (300 seconden, sinds 0.12.1; was 150). Met de knop "Start de nacht" kun je eerder beginnen. |
| Nacht | 75 tot 120 seconden; klaar als de tijd om is. Wie dan nog leeft, vlucht naar de rand (geen lichaam, geen buit) |
| Looten | 3 seconden per lichaam (sinds 0.7.1; eerst 2,5). Lootsnelheid is later te verbeteren (bijvoorbeeld met een verbetering of voorwerp). |
| Hakken | ongeveer 5,5 seconden per boom (sinds 0.9.0; eerst 3) |
| Kampvuurlicht | straal 300 (zoals nu) |
| Lantaarn | basis 90, zeldzaam 130, episch 180, legendarisch 250 (straal van het licht) |
| Kans op een voorwerp per lichaam | 12% |
| Zeldzaamheid van dat voorwerp | basis 70%, zeldzaam 22%, episch 7%, legendarisch 1% |
| Zeker gevonden | de hakbijl in het eerste lichaam dat je op dag 1 loot (sinds 0.24.0; daarvoor dag 3 en dag 5); een basislantaarn bij het looten op dag 3 |
| Zeldzaamheid en eigenschappen | elke trede +25% op de belangrijkste eigenschappen (legendarisch dus ongeveer ×1,9 basis) |

**Een rekensom voor dag 1:**
- Een rondje bos → stapel kost ongeveer 8 seconden, met 2 stammen per keer.
- Een stuk muur (10 hout) kost dus 5 rondjes, ongeveer 40 seconden, plus het hakken.
- Daarnaast loot je de lichamen: 12 × 3 seconden = 36 seconden.
- In een dag van 150 seconden bouwde je zo 2 tot 3 stukken muur (sinds 0.12.1 duurt een dag 5 minuten: ongeveer het dubbele).

Dat voelt krap, en dat is de bedoeling: je moet kiezen tussen looten en bouwen. Is het te krap, dan draaien we eerst aan de dagduur en het aantal stammen per keer.

### 3.8 Onderzoek: het geheime gebaar in de app op het beginscherm (iPhone)

Hier is alleen gelezen; er is niets gerepareerd. De volledige uitleg staat in het verslag (`_verslag/LAATSTE.md`).

- **Waarschijnlijkste oorzaak:** de app op het beginscherm draait een **oude versie van het spel**, van vóór het gebaar.
  - Een iPhone laadt zo'n app niet opnieuw als je hem opent; hij gaat verder waar hij was, soms dagen lang.
  - De online versie heeft het gebaar wel (gecontroleerd).
- **Oplossing nu:** de app helemaal sluiten (omhoog vegen in de appwisselaar) en opnieuw openen.
- **Oplossing in de code** (aparte kleine stap, met jouw akkoord):
  - Het spel kijkt bij openen en bij terugkomen in de app of er een nieuwere versie is, en laadt dan vanzelf opnieuw. Dat gebeurt alleen overdag of bij de pauze, nooit midden in een nacht.
  - Het versienummer komt klein op het pauzebord, zodat je kunt zien welke versie draait.
  - Het tikvlak van het gebaar wordt iets groter.

### 3.9 Risico's en open vragen

**Risico's:**

| Risico | Wat we eraan doen |
|---|---|
| Het spel wordt veel groter dan het oude plan | Strikt kleine stappen. Na elke stap speelbaar. Fase 2-dingen (poppetjes, overlevende laten looten) niet in fase 1. |
| Veel lopen tussen bos en kamp wordt saai | Bos dicht bij het kamp, dragen later uit te breiden, en de held loopt sneller met lege handen. Vroeg testen in K7. |
| Bouwplan tekenen met één duim op een klein scherm is priegelig | Uitzoomen in de bouwstand, vastklikken aan het raster, "Terug"-knop. Testen in K8 op jouw telefoon. |
| Bomen, rivier en 80 zombies maken oude telefoons traag | Bomen als één getekende laag in plaats van losse figuren. Stromingskaart voor padzoeken in plaats van per zombie rekenen. Meten in K5 en K16. |
| Zombies blijven hangen achter rivier of muur voordat padzoeken er is | K15 en K16 direct na elkaar. In K15 een simpele uitweg: wie te lang stilstaat, glijdt langs de rand. |
| Kogels raken op en het spel voelt onfair | Mes en bijl zijn sterk genoeg voor nacht 1 tot 3. Gegarandeerde kogels in het testmenu. Balans in K18. |
| Eén verlies maakt je te zwak (neerwaartse spiraal) | Zoals besloten: geen spiraal. Voorstel: na een gedoofd vuur houd je je gevonden kaarten in het verzamelmenu, maar begin je met basisspullen. |

**Besluiten (antwoorden van de eigenaar op de open vragen):**
1. **Geen ochtend-upgradekeuze meer.** In plaats daarvan: **ervaringspunten**.
   - Elke verslagen zombie levert ervaringspunten op.
   - Daarmee maak je de held beter: meer leven, sneller lopen, meer kunnen dragen, en later meer.
   - Je wordt dus sterker via buit (wapens, bepantsering) én via ervaringspunten.
   - Ervaringspunten blijven als de held doodgaat.
   - Dit is stap K4.
2. **Toren:** de held kan erop staan en schiet dan verder. Zombies kunnen de held op de toren niet raken; ze vallen de toren aan, die eigen leven heeft (stap K17, klaar in 0.29.0).
3. **Opslagplaats** (stap K9 en K10):
   - De opslag is het eerste bouwwerk van dag 1. Bij zonsopgang na nacht 1 krijg je de hakbijl, je hakt een boom om en bouwt met 5 à 6 hout een eenvoudige opslag: een vierkant hekje, via een bouwplan.
   - Pas als de opslag af is, kun je er hout (en later andere grondstoffen) in leggen. Tot die tijd draag je hout rechtstreeks naar het bouwplan.
   - De opslag heeft een beperkte inhoud en kan later worden uitgebreid.
4. **Heen en weer lopen** tussen bos en kamp hoort alleen bij het begin. In fase 2 laat je overlevenden hakken en voedsel verzamelen.
5. **Voedsel** (stap K12):
   - Elk personage (nu alleen de held, later ook overlevenden) eet 1 voedsel per dag uit de opslag.
   - Voedsel vind je door te looten (blikjes, bijvoorbeeld tonijn) en door bessen te plukken van bessenstruiken.
   - Geen eten, voorlopig: het leven herstelt niet en je loopt langzamer. Wat er precies gebeurt, besluiten we later.
6. **Herstellen** (stap K11):
   - Beschadigde muren en torens repareer je door er hout in te stoppen: de held staat erbij met hout en repareert vanzelf.
   - Het kampvuur vul je bij met hout; dat herstelt zijn leven.
   - Staat het vuur op 0, dan is het game over.
7. **Het leven van de held** vult vanzelf langzaam weer aan (stap K2).
8. **De dagklok** loopt door tijdens het tekenen van een bouwplan.
9. **Palet:** er komen twee nieuwe kleuren bij: blauw (bouwtekening en "zeldzaam") en paars ("episch").
10. **Game over:** je houdt alleen je gevonden kaarten.
11. **Kaart:** eerst één vaste kaart.
12. **Munten en winkel:**
    - De winkel verdwijnt, en de voorraad van de winkel (muren en torens) ook.
    - Munten blijven, maar als buit. Zombies laten 's nachts geen munten meer vallen; je vindt munten door overdag te looten. De muntenteller blijft.
    - Wat je met munten doet, komt later (zie "Ideeën voor later").
    - De winkelcode en de winkelvoorraad zijn verwijderd na K1 en K2. De munten zelf blijven.
13. **Hakbijl:** die krijg je bij zonsopgang na nacht 1.
14. **Vakjes eerder:** de vakjes onderin komen al in K3, met pistool en mes.
    - Versie 0.3.0 had twee wielen (wapens en gereedschap, vegen om te draaien).
    - **Sinds versie 0.3.1: één vakje.** Het vakje toont wat de held vasthoudt (bij het pistool met de kogels). Duim op het vakje en vegen: erboven klapt een rij open met al zijn spullen. Sinds 0.4.0 kiest de RICHTING, niet de plek van je duim: naar links = het voorwerp links, naar rechts = het voorwerp rechts; verder vegen = meer plekken, nooit voorbij het eerste of laatste. Snel vegen en meteen loslaten werkt ook. Een korte tik pakt weer wat hij hiervoor vasthad. Zijn de kogels op, dan pakt hij vanzelf het mes. Bij veel spullen blijft het één rij: de vakjes worden kleiner en de rij schuift mee.
    - Meer wapens of gereedschap is later één regel extra in een wiel. Dubbel tikken kan later de voorwerpkaart tonen.
15. **Tutorial:** de eerste dagen worden een speelbare uitleg (K22, de laatste stap van fase 1; gebouwd in 0.45.0).
    - Bij het bouwen houden we er rekening mee dat de tutorial makkelijk kan aanhaken: het spel geeft een seintje als de speler iets voor het eerst doet (bijvoorbeeld `eersteKeer('looten')`).

### 3.10 Versienummers

- De vorm is **0.STAP.REPARATIE**.
  - Een nieuwe stap verhoogt het middelste getal: 0.2.0, 0.3.0, enzovoort.
  - Een kleine reparatie verhoogt het laatste getal: 0.2.1.
  - Bij de echte uitgave wordt het 1.0.0.
- Stap K3 (met de vakjes en de reparaties) is versie **0.2.0**.
- Versie 0.3.0: K4 (ervaringspunten), K5 (de bijl) en de twee wielen.
- Versie 0.4.0: K6 (gras en bos), de nacht eindigt op tijd (zombies vluchten), kiezen in de rij op de richting van het vegen.
- Versie 0.5.0: gloed rond het vuur alleen 's nachts, kogelbuit in balans, hooguit 100 kogels, onder boomkruinen door lopen (zombies verstopt in het bos).
- Versie 0.6.0: grotere kaart met meer bos, zombies verschijnen in een ring rond het kamp, zoomen met twee vingers, vanuit het bos op alles schieten, onregelmatige kampgrond.
- Versie 0.7.0: losse bomen op de open plek, de zoomstand wordt onthouden, de bouwgrens en zombies die uit het bos komen, K7 (hakken en teruggroeien).
- Versie 0.7.1: zuinig (hooguit 30 beelden per seconde, rust bij pauze en borden, snelheidsmeter, zware test), rode pijl naar het aangevallen vuur, nieuwe stammen, verschijnplekken tonen, kaart terug na game over, looten 3 seconden.
- Versie 0.8.0: K8 Dragen, K9 Bouwplan tekenen (opslag en muur), K10 Bouwen met hout en de opslag. Muren houden zombies en de held tegen; zombies slaan ze kapot. Testmenu "+20 hout".
- Versie 0.8.1: soepeler (hooguit 60 beelden per seconde, gelijkmatig; nachtdonker op de grafische chip; minder pieken), opslag 50 hout in nette stapels, sneller oppakken (1,2 seconde), vloeiende en ronde muren.
- Versie 0.9.0: B1 en B2 van het nieuwe begin (geen zwevende "+10 XP", hakken 8 slagen, hakbijl pas op dag 5, "Dragen" verborgen tot de hakbijl, testmenu "Direct hakken", "Geef de hakbijl" en "Toon alle gloeden"; een vondst groot in beeld met een gloed in 5 zeldzaamheden) en een donkerdere nacht.
- Versie 0.12.0: B5 lappen en B6 tent maken; vrije tentingang, T-splitsing in elke hoek met palen op de knooppunten, dichte ommuring mag, honger zakt geleidelijk, meetfout "Hoogste" opgelost.
- Versie 0.12.1: reparaties na de test van 0.11.0: tellers passen (3 cijfers, hout 4), eten per nacht groeit mee met het aantal mensen (verborgen), held draagt 2 blikjes en eet ook uit zijn handen, muurhout naar het dichtstbijzijnde stuk, bouwbord zonder uitleg, meer opslagplaatsen, tent weghalen, dag van 5 minuten, nieuwe bovenkant (vakjes, vuurbalk alleen bij schade, ervaringsbalk op het bord "Held").
- Versie 0.13.0: geluid (G1), met code gemaakt; held eet met honger meteen zijn eigen blikjes (noodvoorraad).
- Versie 0.13.1: geluid verbeterd na de test: mes, kreunen en kampvuur uit echte opnames (CC0), vuur naadloos, muziek overdag (knop "Muziek").
- Versie 0.13.2: scheetgeluid bij het sterven vervangen door een doodskreet (CC0), rustig openhaardvuur, muziek zachter en kleiner (ffmpeg).
- Versie 0.20.0: balans na de simulatie van 0.19.1.
  - **Kampvuur herstellen** (eerste deel van K11): overdag groeit het vuur vanzelf terug, 1 leven per seconde, tot de helft (`kampvuur.vanzelfPerSeconde`, `kampvuur.vanzelfTot`). 's Nachts niet vanzelf. Met hout maak je het vol: loopt de held met een stam bij het vuur (`kampvuur.legBereik`), dan gaat die erin en komt er 50 leven bij (`kampvuur.houtHerstel`), ook 's nachts en ook als hij doorloopt. Hij gooit er pas een stam in als er minstens een halve stam aan leven ontbreekt, zodat hij geen hout verspilt. Overlevenden met hout doen dat later ook. De vuurbalk is zichtbaar zolang het vuur niet vol is, dus ook tijdens het herstellen.
  - **Kogelbuit:** `looten.kogelsPerSchot` van 1.1 naar 1.3.
  - **Lappen:** elke verslagen zombie heeft 1 lap bij zich (elke zombie draagt kleding), vanaf nacht 1 (`lappen.vanafNacht` 1, `lappen.kans` 1). De prijzen in lappen blijven; later komt er meer bij dat lappen kost.
  - Muren blijven 8 hout en 1 lap per stuk.
  - **groterVuur** (in `upgrades`): hoort bij de oude ochtend-upgradekeuze (oude stap 11), die met besluit 1 is vervangen door ervaringspunten. Het was een kaart waaruit je 's ochtends kon kiezen: het vuur kreeg 100 leven extra en was weer heel. Het staat nog in de instellingen, maar wordt nergens gebruikt. Niet weggehaald.
  - De balans-simulatie (`scripts/balans-simulatie.mjs`) rekent met het herstellende vuur; `--zonderHerstel` rekent zoals vroeger. Uitkomst en advies staan in het verslag van 0.20.0.
  - Tests: `tests/vuur.test.ts` (herstellen) en `tests/buit.test.ts` (lap per zombie, kogelbuit).
- Versie 0.21.0: takensysteem deel 1 (taakgebouwen, gereedschap en wapens als buit). Gebouwd in delen A tot en met H.
  - **Iconen:** nieuwe tent, opslag, proviand en poort; houthakkershut, werkplaats, barak en verzamelpost; uitkijktoren en omroepmast klaargezet.
  - **Taakgebouwen:** houthakkershut (12 hout), werkplaats (12 hout, 2 lappen), barak (16 hout, 4 lappen), verzamelpost (10 hout, 2 lappen), elk met 2 werkplekken (`taken.werkplekken`, `taken.kosten`). Vast, draaibaar, met een vrije strook bij de ingang. Het bord "Bouwen" heeft twee kolommen.
  - **Aanstellen:** tik op een taakgebouw. Je ziet de werkplekken (naam en "Weg") en wie je kunt kiezen (grijs als het vol is, of bij de barak als er geen wapen ligt). Een wissel staat er als "na het slapen". Overlevenden krijgen een naam uit een vaste lijst (`teksten.namen`).
  - **Dag- en nachtritme:** dagwerkers (houthakker, bouwer, looter) en wie geen taak heeft, slapen 's nachts in hun tent en vechten niet; slapers zijn niet te zien en zombies negeren ze. Bewakers slapen overdag en verdedigen 's nachts (op de muur bij de trappen, anders rond het vuur). Een nieuwe taak gaat in na de volgende slaap: voor dagwerk 's ochtends, voor een bewaker bij het begin van de nacht. Iedereen eet 's ochtends bij de proviand. Vervangt "alle overlevenden vechten 's nachts mee" (0.17.0).
  - **Houthakker:** haalt een bijl (uit de hut, of met een wapenkamer daaruit), hakt bomen tot `taken.hakAfstand` van de hut en brengt 2 stammen tegelijk naar de opslag. Zonder bijl doet hij niets.
  - **Bouwer:** haalt hout uit de opslag en lappen bij de werkplaats (uit de gezamenlijke lappen) en maakt bouwtekeningen af zoals de held.
  - **Looter:** doorzoekt overdag lichamen (3 seconden) en brengt eten naar de proviand, kogels, bijlen en pistolen naar de wapenkamer, lappen en munten naar de tellers. Zonder wapenkamer laat hij kogels, bijlen en pistolen liggen. Wie lang vastzit bij een onbereikbaar lichaam, slaat het over (`taken.vastSeconden`).
  - **Hakbijlen:** de eerste op dag 3 (sinds 0.24.0: dag 1); het eerste lichaam dat je de dag erna loot, heeft gegarandeerd een tweede (`held.tweedeBijlNaDagen`). Daarna 3% kans per lichaam (`looten.bijlKans`). De held draagt er één; een tweede gaat met een wapenkamer daarheen, zonder blijft hij in het lichaam. De held geeft zijn bijl af met "Geef je hakbijl" op het bord van de hut.
  - **Pistolen:** vanaf nacht 2, 4% kans per lichaam (`looten.pistoolKans`). Naar de wapenkamer; zonder wapenkamer blijft het liggen. Een bewaker krijgt een pistool uit de wapenkamer mee en brengt het terug als hij van de barak af gaat.
  - **Hout oppakken:** 0,6 seconde (`dragen.oppakSeconden`, was 1,2).
  - **Testmenu:** "Geef pistool" (zet zo nodig eerst een wapenkamer) en "Bouw taakgebouwen" (alle vier, meteen af).
  - **Tests:** `tests/taken.test.ts` (aanstellen, wissel na het slapen, ritme, houthakker met en zonder bijl, looter), `tests/hakbijlen.test.ts`, `tests/wapens.test.ts`.
- Versie 0.22.0: feedbackknop voor spelers.
  - **Bordje:** op het pauzebord de knop "Feedback". Het bord staat bovenin (zodat het toetsenbord de vakken niet bedekt), met de uitleg, een tekstvak (hooguit 1000 tekens), "Naam (niet verplicht)", een regel over wat er bewaard wordt, en "Versturen" (grijs zolang het tekstvak leeg is) en "Terug". De vakken zijn echte tekstvakken van de browser in de stijl van het spel (`src/menu/Invoervelden.ts`), zodat het toetsenbord van de iPhone werkt, ook in de app. Het spel blijft op pauze.
  - **Bewaard:** bericht, naam (als ingevuld), versie, "dag N" of "nacht N" en een grof soort apparaat (bijvoorbeeld "iPhone (app)"). Geen e-mail, geen locatie, geen IP-adres.
  - **Opslag:** een kleine D1-database bij de Worker (`laatste-kamp-feedback`, binding `DB`). De Worker (`worker/index.ts`) draait alleen voor adressen die met `/api/` beginnen; de rest blijft rechtstreeks uit `dist`. Uitleg en het instellen van de leessleutel: `docs/FEEDBACK.md`.
  - **Spamgrens:** hooguit 3 berichten per toestel per uur (een willekeurige toestelcode, een dag bewaard, los van de berichten) en hooguit 300 per dag van iedereen samen (`feedback.perUur`, `feedback.perDag`).
  - **Geen internet:** het bericht blijft op de telefoon (hooguit 10) en gaat later alsnog: bij het starten, als de verbinding terugkomt en na een gelukt bericht. De speler ziet "Geen verbinding. Je bericht wordt later verstuurd."
  - **Uitlezen:** `npm run feedback` zet alles in `_verslag/FEEDBACK.md` (nieuwste bovenaan), met een leessleutel die alleen in Cloudflare en in een eigen geheimenbestand staat.
  - **Tests:** `tests/feedback.test.ts` (lengte, lege naam, wachtrij, spamgrens, uitlezen met sleutel).
- Versie 0.23.0: overlevenden, taken, voorraad en schieten bijgesteld. Gebouwd in delen A tot en met D.
- Versie 0.23.1: een korte tik op het wapenvakje werkt meteen vanaf de start (had de held nog niets anders vast, dan pakt hij het volgende wapen).
- Versie 0.24.0: K11 herstellen klaar (held en bouwers repareren muren, poorten, fakkels, tenten, de proviand en gebouwen met stammen; schade zichtbaar als donkerder hout met scheuren; tik toont het leven; testmenu "Alles beschadigen"); de voorkant van gebouwen (icoon en ingangspijl in de tekening, een drempel als het af is; de held gaat aan de voorkant naar binnen); de eerste hakbijl op dag 1; het multiplayer-plan (docs/MULTIPLAYER.md) met besluit 1 tot en met 3, en de 8 afspraken in WERKAFSPRAKEN punt 10.
- Versie 0.24.1: testnotities van Mike: op het aanstel-bord zie je bij elke naam waar hij al werkt (icoon); de wapenkamer en het afgeven van de hakbijl werken alleen als de held bij de voorkant staat (van ver kijken mag, met "Loop naar ..."); de schuifbalk van de wapenkamer is zuinig (hooguit één keer per beeld, tekst alleen bij een ander getal); overlevenden die niet vechten vluchten naar een open plek weg van de zombies en gaan daarna verder; zombies en overlevenden die vastzitten lopen even schuin om het obstakel heen (systemen/vastzitten.ts, later te vervangen door padzoeken); kogels gaan over de opslag heen.
- Versie 0.24.2: "Wat is er nieuw": tik op het versienummer op het pauzebord; per versie 1 tot 3 korte regels (NL en EN, src/teksten/nieuws.ts), te scrollen. Nieuwe afspraak in WERKAFSPRAKEN punt 4: elke versie krijgt een blok.
- Versie 0.25.0: opslaan en verder spelen (stap M3 uit MULTIPLAYER.md, voor één speler; M1 (één toevalsbron met zaadje) en M2 (alle handelingen als opdracht) zijn nog niet gedaan). De hele spelstand als gewone gegevens in `src/systemen/bewaren.ts` (met versienummer en controle), op dit toestel (localStorage, ongeveer 30 kB voor een groot kamp, bewaren 0,2 ms). Bewaard bij het begin van elke dag en nacht, bij pauze, als de app naar de achtergrond gaat en bij het sluiten. Startbord "Verder spelen / Nieuw spel" (alleen als er een opslag is; "Nieuw spel" vraagt eerst). Een nacht begint bij verder spelen opnieuw (met de voorraden van het moment van bewaren). Game over wist de opslag. Kapotte of te nieuwe opslag: korte melding en een nieuw spel. Testmenu "Opgeslagen spel wissen".
  - **Looter loopt nooit vast:** hij kijkt of hij dichter bij zijn doel komt (`taken.vastVooruit`, `taken.vastSeconden`); zo niet, dan slaat hij dat doel die dag over. Wat hij nergens kwijt kan (proviand vol, geen wapenkamer of alle wapenkamers vol), laat hij in het lichaam liggen.
  - **Houthakker:** draagt 2 stammen zichtbaar op zijn rug en zwaait zichtbaar met zijn bijl.
  - **Naambord:** tik overdag op een overlevende: zijn naam (aan te passen, hooguit `taken.maxNaam` tekens) en waar hij werkt, of "geen taak". 's Nachts blijft een tik "kiezen en verplaatsen".
  - **Honger bij overlevenden:** geen balkje meer, alleen het hongerteken boven het hoofd.
  - **Eerste taak meteen:** wie nog geen taak heeft, begint meteen; alleen een wissel wacht tot na het slapen.
  - **Barak:** bovenaan een pistool met het aantal vrije wapens (0 in het rood); zonder wapen zijn de namen grijs.
  - **Hakbijl per werkplek:** "Geef je hakbijl" geeft de bijl aan één werkplek; het bord van de hut toont per werkplek een bijl (vaag als er geen is). Een houthakker zonder bijl hakt niet.
  - **Looten** kan weer alleen overdag, en gaat voor hout oppakken.
  - **Lappen in de opslag:** de held draagt hooguit 10 (`lappen.dragen`); de rest legt hij in de opslag, en daar vult hij aan tot 10. Bouwers halen lappen uit de opslag. Het lappen-vakje toont bij een tik "bij je" en "in de opslag".
  - **Kogels:** wat de held loot terwijl hij vol zit (100), neemt hij mee naar de wapenkamer; zonder wapenkamer blijft het in het lichaam. Hij vult niet meer vanzelf aan: tik op de wapenkamer voor een bord met "bij je", "in de wapenkamer" en een schuifbalk. Overlevenden vullen nog wel vanzelf aan.
  - **Meerdere wapenkamers:** elk met een maximum (`wapenkamer.max`: 300 kogels, 6 wapens, 6 gereedschap). Is er een vol, dan gaat het naar de volgende.
  - **Kogels stoppen** bij tenten, de proviand, wapenkamers, taakgebouwen en de opslag; niet bij het kampvuur, fakkels of bouwtekeningen. Vanaf de muur schiet je overal overheen. De held en overlevenden mikken niet op een zombie achter een gebouw.
  - **Trap:** bovenaan, op de muur, een vierkant blokje (de overloop), zodat je ziet welke kant omhoog gaat.
  - **Fakkels:** dubbel zoveel licht (`fakkel.licht` 260, was 130).
  - **Tests:** `tests/voorraad.test.ts` (kogels naar de wapenkamer als je vol zit, meerdere wapenkamers, lappen in de opslag, bouwer haalt lappen, kogels door een tent geblokkeerd) en in `tests/taken.test.ts` (looter loopt niet vast, hakbijl per werkplek, eerste taak meteen).
- Versie 0.26.4: testnotities van Mike (deel A van de grote nachtopdracht).
  - **Nieuw spel** op het pauzebord, eerst met de vraag "Je huidige kamp gaat verloren" ("Ja" of "Terug").
  - **Vloeiend schuiven:** zolang een vinger over het scherm schuift, blijft het spel op volle snelheid, ook als een bord open is (schuifbalk van de wapenkamer, "Wat is er nieuw", de bouwstand). Eerst zakte het na 1,5 seconde slepen naar 5 beelden per seconde.
  - **Overlevenden zoeken een echte route** (`Muurloop.grondRoute`): het looprooster van mensen (vakjes van 16 beeldpunten) kent nu ook tenten, de proviand, wapenkamers, taakgebouwen, het vuur en de rotsen, met de maat van een overlevende erbij. Kan hij recht naar zijn doel, dan loopt hij recht; anders om gebouwen heen en door een poort. Kan hij er niet komen, dan blijft hij staan en kijkt hij om de 3 seconden opnieuw (`overlevenden.geenWegSeconden`). Wie vertrekt of vlucht en geen weg naar buiten heeft, is meteen weg. Het oude "schuin om het obstakel heen" blijft als vangnet.
  - **Geen smal gat:** tussen een vast gebouw (tent, proviand, wapenkamer, taakgebouw) en iets anders vasts (gebouw, muur, vuur, rots) is de opening dicht (hooguit `bouwen.dicht` 6) of breed genoeg (minstens `bouwen.doorgang` 48); anders is de tekening rood. Staat een gebouw bijna even gedraaid naast een ander (`bouwen.aansluitHoek` 4 graden) of langs een muur, dan schuift de tekening er netjes tegenaan.
  - **Poort:** altijd dicht, dag en nacht. Hij gaat open als de held of een overlevende op de grond tot `poort.openAfstand` (30) van de poort komt, en 0,8 seconde nadat er niemand meer is weer dicht (`poort.sluitNa`). Een zombie die dan vlakbij is, glipt mee. Voor de route van zombies telt een poort altijd als dicht (de stromingskaart wordt bij open en dicht niet opnieuw uitgerekend); voor de route van mensen altijd als doorgang. De held kan nu ook 's nachts door de poort (vervangt de regel van 0.18.1).
  - **Spullen afgeven of pakken:** in de buurt van het gebouw is genoeg, aan elke kant (wapenkamer, bijl bij de houthakkershut, proviand; de opslag werkte al zo). Overlevenden gaan nog steeds via de ingang naar binnen.
  - **Zombies en fakkels:** binnen `fakkel.vuurVoorrang` (520) van het vuur gaat een zombie alleen op een fakkel af als hij er vlak langs loopt (`fakkel.langsAfstand` 110). De volgorde blijft: held, overlevende, licht, vuur. Verder weg lokt een fakkel zoals eerst.
  - **Tests:** `tests/deel-a-0264.test.ts`; de tests voor de poort, de stromingskaart en de voorkant aangepast aan de nieuwe regels.
- Versie 0.27.0: het landschap opnieuw ontworpen (deel B van de grote nachtopdracht).
  - **Vormen in plaats van vakjes:** de rivier (een lijn met breedtes, met bochten en een eilandje), de bergen (rotsplateaus als veelhoeken), de heuvels, paadjes en zandplekken staan als vormen in `landschapVormen` (`src/config/kaart.ts`). Het raster kent alleen nog gras, bos en de plekken voor het kamp. De vormen worden één keer omgezet naar afstandsvelden (`src/systemen/landschap.ts`, een rooster van 8 beeldpunten), met ruis voor grillige randen (`src/systemen/ruis.ts`). Botsen, kogels, zicht, bereikbaarheid en het schilderen gebruiken dezelfde velden, dus wat je ziet is precies wat hard is. Nooit trapjes van het raster.
  - **De kaart:** een plateau met een smalle doorgang naar het westen (een paadje loopt erdoor), een eilandje in de rivier (niet bereikbaar), het kamp open met bos dichtbij, de rivier van rand tot rand. Bomen staan nooit in water of rots.
  - **Geschilderd bij het opstarten** (`src/uiterlijk/landschapVerf.ts`): stukken van 256 beeldpunten, alleen waar iets te zien is (berg, water, heuvel, paadje, zand), samen in drie grote plaatjes; daaronder een zachte waas en herhaalde plukjes gras en bloemetjes; losse struiken als eigen plaatjes. Licht van linksboven: lichte rotswand linksboven, schaduwkant rechtsonder, slagschaduw op het gras. Rotswanden met lagen, scheuren en losse blokken aan de voet; heuvels als zachte richels met bruine randjes; water diep groenblauw met een lichtere rand, schuim en zand en steentjes op de oever, en een paar glinsteringen die met de stroom meedrijven. Bomen in dezelfde geschilderde stijl, elk net iets anders van kleur. Op de testcomputer duurt het schilderen ongeveer 2 seconden, met een laadbalkje (`landschap.scherpte` 1, `landschap.brok` 256). Per beeld wordt alleen getoond wat in beeld is (per stuk van 256).
  - **Opslag:** een spel van de oude kaart laadt niet; je krijgt de melding "Nieuwe kaart: een nieuw kamp" en begint opnieuw. Een kapotte opslag geeft nog steeds "Kamp niet te laden". Het meldingbordje groeit mee met een lange tekst.
  - **Tests:** `tests/landschap-vormen.test.ts` (randen volgen het raster niet, de doorgang is begaanbaar, het eilandje is droog en onbereikbaar, rotsen staan op het droge, kamp open met bos dichtbij en geen boom in water of rots); `tests/landschap.test.ts` bijgewerkt.
  - **Later:** `landschap.scherpte` hoger (scherper bij inzoomen, maar meer geheugen en langer laden); het landschap aanpassen (kanaal graven) blijft fase 3.
- Versie 0.28.0: gebouwen opnieuw ontworpen, met verschillende maten (deel C van de grote nachtopdracht).
  - **Maten in vakjes** (`instellingen.gebouwMaten`, `src/systemen/gebouwMaat.ts`): tent, proviandkist en uitkijktoren 1×1; opslag, houthakkershut, wapenkamer en verzamelpost 2×2; werkplaats en barak 3 breed en 2 diep (breed = langs de voorkant, diep = naar de ingang toe). De proviandhut is 2 breed en 1 diep (eigen keuze: "later groter"). De vrije strook voor de ingang komt er nog bij. Bouwtekening, voorkant-pijl, draaien, botsen, de regel "geen smal gat", de afgifteplek en de werkplekken gebruiken allemaal deze maten.
  - **Geschilderd** (`src/uiterlijk/gebouwVerf.ts`): elk gebouw wordt één keer geschilderd op 3 keer de schermmaat (net als het landschap), met een licht onregelmatige donkere omlijning, penseelstreken en korrel, in paletkleuren. Licht van linksboven, ook als het gebouw gedraaid staat: per soort vier lichtvarianten (zelfde ontwerp, andere licht- en schaduwkant), gekozen bij het plaatsen; daarna hergebruikt. Slagschaduw naar rechtsonder. Tent: canvas met lappen, nokstok en een opengeslagen flap. Proviandkist: open kist met ijzeren hoeken, de blikjes erin. Proviandhut: roestig afdak met een plankenvloer voor de blikjes. Uitkijktoren: hoog op palen met een lange schaduw (nog niet te bouwen, zie deel D). Opslag: laag hekje zonder dak. Houthakkershut: mossig zadeldak, houtstapel en hakblok met bijl. Wapenkamer: donker schilddak, ijzeren banden met klinknagels, zware deur. Verzamelpost: vaal gestreept doek op palen, tafel met blikjes en een zak, kratten. Werkplaats: open voorkant met werkbank, zaag en planken, gereedschap onder de dakrand. Barak: lang dak van dakleer met dakramen en een kachelpijp. De ingang is bij elk gebouw een deur of opening met een uitgesleten plek ervoor.
  - **Opslag:** naast de stammen liggen nu ook blokken steen (1 blok per 4 steen, tot 16 blokken) en bundels lappen (1 bundel per 3 lappen, tot 8). Meer erin = grotere stapels.
  - **Schade:** de scheuren zijn zo groot als het gebouw (een plukje scheuren per stuk van ongeveer 56 beeldpunten) en liggen midden op het gebouw zelf, niet op de strook.
  - **Proviandkist:** staat iets dichter bij het vuur (`proviand.kist.plek` 100, -84 in plaats van 90, -110), omdat hij groter is geworden; zo past een ommuring vlak om het vuur nog steeds.
  - **Rotsen in de routekaart van zombies:** zombies lopen nu om rotsen heen (de vakjes onder een rots tellen als hard in de stromingskaart). Eerst liepen ze er recht op af; de rots duwde ze opzij, soms tegen een muur aan, en dan gingen ze die muur slaan terwijl er een weg omheen was.
  - **Oude opgeslagen spellen:** een gebouw wordt opnieuw opgebouwd vanaf zijn midden en hoek, met de maat van nu (`Bouwwerken.metMaatVanNu`; tenten en de proviand werkten al zo). Komt een gebouw daardoor over een ander heen, dan blijft het gewoon staan: er verdwijnt niets, je kunt het zelf weghalen.
  - **Tests:** `tests/gebouwen-028.test.ts` (de maten, bouwtekening en vast deel ook gedraaid, lichtkant per hoek, elk gebouw geschilderd in vier lichtvarianten en hergebruikt, een oud spel krijgt de nieuwe maten zonder dat er iets verdwijnt, stapels hout, steen en lappen in de opslag, scheuren zo groot als het gebouw).
- Versie 0.29.0: torens (stap K17, deel D van de grote nachtopdracht).
  - **Houten muurtoren** (`instellingen.muurtoren`: 16 hout, 300 leven, bereik x 1,35, minstens 100 beeldpunten tussen twee torens): op het bouwbord "Muurtoren", daarna tik je op een stuk muur (zoals bij de poort). De toren staat midden op dat stuk, in de richting van de muur, en steekt aan beide kanten een stukje uit (56 x 56 beeldpunten). Niet op een poort, niet op een stuk met een trap (de trap zou onder de toren verdwijnen) en niet vlak naast een andere toren. Een tik op een toren die nog niet af is, haalt hem weer weg. Hij wordt gebouwd met hout, zoals een gebouw, maar pas als het stuk muur eronder af is; is dat stuk af en ligt al het hout er, dan is de toren meteen ook af.
  - **De held op de toren:** je loopt er vanaf de muur op (de toren hoort bij de muur). Op de toren schiet je 1,35 keer zo ver. Zombies kunnen je daar niet raken: ze slaan de toren. Gaat de toren kapot, dan wordt hij weer een tekening en sta je weer op de muur. Gaat het stuk muur eronder kapot, dan valt de toren mee en kom je aan de binnenkant op de grond (zoals bij een kapotte muur). Herstellen gaat zoals bij andere bouwwerken (stammen brengen).
  - **Bewakers:** bij het begin van de nacht gaat eerst op elke toren die af is een bewaker staan (via de dichtstbijzijnde trap van dezelfde muur); de rest verdeelt zich over de muur zoals eerst. Een bewaker op een toren loopt niet mee naar gevechten verderop en schiet net zo ver als de held op een toren. Stuur je een bewaker naar een stuk muur met een toren, dan gaat hij op de toren staan.
  - **Zombies en de toren:** de toren is hard (zombies en de held op de grond lopen eromheen; de routekaart van de zombies weet het). Een zombie die tegen de toren aan loopt, slaat de toren, niet de muur eronder.
  - **Uitkijktoren** (`instellingen.uitkijktoren`: 20 hout, zicht 560 beeldpunten): los te bouwen, overal op de kaart, en te draaien zoals een gebouw (1 x 1 vakje). Hij is niet hard: zombies en de held lopen eronder door, hij staat boven hen (zoals een boomkruin). Tik erop en je ziet een paar seconden een cirkel: zo ver kijkt hij. Op een heuvel verder (zelfde regel als schieten vanaf een heuvel). Wachters komen in deel F.
  - **Gekozen:** de muurtoren staat altijd midden op één stuk (eenvoudig en altijd netjes tussen de palen); geen extra grootte voor de held op een toren (hij staat al op de muur); een muurfakkel op een stuk met een toren blijft branden, op de toren. De looproutes van overlevenden op de grond kennen de toren niet: hij steekt maar een paar beeldpunten verder uit dan de muurrand, daar lopen ze vanzelf langs.
  - **Opslag:** beide torens worden bewaard; een muurtoren vindt bij het laden zijn stuk muur terug (op het midden van het stuk). Een spel uit 0.28.0 laadt gewoon.
  - **Testmenu:** "Bouw torens": twee muurtorens op de muur (eerst een ommuring als er nog geen muur is) en een uitkijktoren, meteen af.
  - **Tests:** `tests/torens-029.test.ts`.
  - **Rekentijd** (testcomputer, gemiddeld per beeld): gelijk aan 0.28.0 (200 zombies 1,7 tot 1,8 ms; de held op een toren met 200 zombies 2,0 tot 2,1 ms, net zoveel als op de muur zonder toren).
- Versie 0.30.0: voorwerpen, zeldzaamheid en de lantaarn (stappen K14, K15 en K16, deel E van de grote nachtopdracht).
  - **Zeldzaamheid** (`instellingen.voorwerpen`, regels in `src/systemen/voorwerpen.ts`): vijf treden, wit (gewoon), groen, blauw, paars en oranje, voor het pistool, de hakbijl en de lantaarn (het mes is er alleen gewoon). Per trede een wapen sterker (kracht x 1 / 1,15 / 1,3 / 1,5 / 1,75) en sneller (x 1 / 1,08 / 1,16 / 1,25 / 1,35); het bereik blijft gelijk. Sneller geldt ook voor hakken (de bijl zwaait vaker). Kansen per vondst 55 / 25 / 13 / 6 / 1 procent. De eerste en de gegarandeerde tweede hakbijl en de zekere eerste lantaarn zijn wit.
  - **Een beter voorwerp:** vindt de held een betere hakbijl, een beter pistool of een betere lantaarn, dan neemt hij die. Zijn oude hakbijl of pistool neemt hij mee voor de wapenkamer (als daar plek is), anders blijft het in het lichaam liggen. Een slechtere lantaarn laat hij liggen; looters laten lantaarns ook liggen (die zijn voor de held). In de wapenkamer telt de zeldzaamheid niet: houthakkers en bewakers gebruiken een gewone (eenvoudig; later uit te breiden).
  - **Vondst en kaart:** bij elke vondst van de held verschijnt het plaatje groot met de gloed (ook bij wit), met daaronder de kaart: kracht, snelheid en (pistool) bereik, of (lantaarn) licht. Een kaart die nog niet in de verzameling stond, krijgt het stempel "Nieuw!". Twee vondsten tegelijk (bijvoorbeeld een hakbijl en een lantaarn in één lichaam) komen na elkaar. Dubbel tikken op het vakje onderin (twee korte tikken binnen 0,32 seconde) toont de kaart van wat hij vasthoudt; elke tik wisselt zoals altijd, dus na twee tikken heeft hij weer hetzelfde vast. Het vakje heeft onderin een streepje in de kleur van de zeldzaamheid (niet bij wit).
  - **De lantaarn** (`instellingen.lantaarn`): licht 90 / 110 / 130 / 180 / 250 beeldpunten (het kampvuur 300). Het eerste lichaam dat je op dag 3 (of later) loot, heeft zeker een witte lantaarn; vanaf nacht 3 zit er daarna in 3 procent van de lichamen een. De held draagt hem aan zijn riem (een klein lampje op zijn figuur) en er staat een klein vakje met de lantaarn links van het grote vakje onderin; een tik erop toont de kaart. Zonder lantaarn heeft hij 's nachts geen eigen licht (zoals voor 0.30.0).
  - **Verborgen** (nergens uitgelegd): zombies komen op de held af als ze binnen licht x lokFactor zijn (1,2 / 1,4 / 1,6 / 1,9 / 2,2), als dat verder is dan het geluid van zijn wapen, en lopen dan sneller op hem af (x 1 / 1 / 1,05 / 1,12 / 1,2). Een witte lantaarn lokt dus nauwelijks (108, het pistool hoor je al op 170); een oranje van 550 beeldpunten.
  - **Verzamelmenu** (`src/systemen/verzameling.ts`): de knop "Verzameling" op het pauzebord (het bord is 50 hoger). Per voorwerp een rij, per zeldzaamheid een kolom (bovenaan een streepje in die kleur); een gevonden kaart toont het plaatje, een tik toont de kaart; niet gevonden is een lege plek. 16 kaarten; het gewone mes en pistool heb je vanaf het begin. De verzameling staat los van het kamp op het toestel: hij blijft na game over en na "Nieuw spel".
  - **Dagoverzicht:** wat looters vinden, komt in "Dit is er vandaag gevonden": een klein bord bovenin bij het begin van de nacht (eten, kogels, lappen, munten, en hakbijlen en pistolen met hun zeldzaamheid), alleen als er iets gevonden is. Het spel loopt door; een tik of 8 seconden en het is weg. Geen melding per vondst; de kaarten komen wel in de verzameling.
  - **Opslag:** de zeldzaamheid van de spullen van de held, zijn lantaarn, of hij de zekere lantaarn al had, en de zeldzaamheid en lantaarn in lichamen worden bewaard. Een spel van voor 0.30.0 laadt gewoon (alles wit, geen lantaarn).
  - **Testmenu:** "Geef lantaarn" (eerst wit, elke keer een trede beter, tot oranje). "Toon alle gloeden" bestond al.
  - **Tests:** `tests/voorwerpen-030.test.ts`.
  - **Rekentijd** (testcomputer, gemiddeld per beeld, steeds direct na elkaar gemeten): gelijk aan 0.29.0 (200 zombies 1,74 tot 1,75 ms tegen 1,69 tot 1,70 ms; dag 3 0,56 tot 0,60 ms; nacht 0,79 tot 0,81 ms).
- Versie 0.31.0: wachters in de uitkijktoren en de radio (deel F van de grote nachtopdracht).
  - **De wachter** (`instellingen.wachter`): een nachttaak bij de uitkijktoren, één wachter per toren. Tik op een uitkijktoren: je ziet zijn zicht (zoals eerst) en het bord om een overlevende aan te stellen of weg te halen, met per plek een radio-icoontje (fel als hij een radio heeft). Aanstellen en wisselen gaan zoals bij de barak: iemand zonder taak begint meteen, een wissel gaat in na het slapen.
  - **Overdag** slaapt hij in zijn toren (zijn eigen slaapplek; je ziet hem dan niet). Hij houdt wel zijn plek in de tent: de toren maakt (nog) geen tentplek vrij voor een nieuwe overlevende (later misschien: de toren als extra slaapplek). 's Ochtends komt hij naar beneden, eet bij de proviand zoals iedereen, haalt een radio uit de wapenkamer als hij er nog geen heeft en er een ligt (echt lopen, alleen overdag), en gaat weer in zijn toren slapen.
  - **'s Nachts** staat hij boven in de toren (iets groter getekend, boven alles, zoals de held op de muur). Zombies vallen hem daar niet aan: ze lopen eronder door. Hij schiet niet. Staat de toren buiten de muur, dan loopt hij bij het begin van de nacht naar buiten (via de poort); onderweg op de grond is hij kwetsbaar zoals iedereen.
  - **Uitkijken:** om de 0,3 seconde kijkt elke wachter met een radio rond (regels in `src/systemen/uitkijk.ts`, los van het tekenen). Hij ziet een zombie als die binnen het zicht van zijn toren is (560 beeldpunten, verder op een heuvel) en in het licht loopt: het kampvuur (zijn echte lichtcirkel, kleiner als het vuur zwakker is), fakkels (los en op de muur) en de lantaarn van de held. Hij kijkt over muren en bergen heen (hij zit hoog). Zonder radio meldt hij niets en rekent het spel ook niets uit.
  - **Melden:** een gemelde zombie blijft gemeld, ook als hij het donker in loopt, tot hij dood is. Buiten beeld wijst een grotere, fel groene pijl met een lichte rand naar hem (in plaats van het kleine pijltje); in beeld staat er een klein groen tekentje boven hem, zodat je hem in het donker vindt (hooguit 12 tegelijk).
  - **Gekozen (de pijltjes):** de kleine pijltjes naar alle zombies buiten beeld blijven voorlopig. Het idee "pijltjes heroverwegen" (alleen pijltjes als een wachter met radio de zombies ziet) staat klaar als instelling `pijltjes.alleenGemeld` (nu uit). **Vraag aan Mike:** aanzetten? Dan zie je zonder wachter met radio geen pijltjes meer. (20 december 2026: Mike beslist dit na het testen; sinds 0.33.0 kan dat met een schakelaar in het testmenu.)
  - **De radio** (`instellingen.radio`): altijd zeldzaam (blauwe gloed), een kaart in de verzameling zonder getallen (17 kaarten). Vanaf nacht 3 zit er in 1,2 procent van de lichamen een. De held neemt hem mee voor de wapenkamer (zoals een tweede pistool) en legt hem erin als hij erlangs loopt; zonder plek blijft hij in het lichaam liggen (met een melding). Looters brengen hem naar de wapenkamer en zetten hem in het dagoverzicht. In de wapenkamer telt hij apart, met dezelfde grens als gereedschap (6). Op het wapenkamerbord staat hij naast pistolen en hakbijlen.
  - **De radio gaat terug** naar de wapenkamer als de wachter geen wachter meer is, als hij sterft, of als zijn toren wordt weggehaald. Een weggehaalde wapenkamer geeft zijn radio's aan een andere wapenkamer.
  - **Gerepareerd:** overdag kon je alleen op een wakkere bewaker tikken; nu op elke overlevende die wakker is (dan zie je zijn bordje met naam en taak).
  - **Nog niet:** wachters zien (nog) ook in het bos (het idee was dat ze dat niet kunnen; **gebouwd in 0.33.0**); de wachter vecht niet; geen radio voor bewakers.
  - **Opslag:** de taak wachter, zijn radio, radio's in de wapenkamer, bij de held en in een lichaam worden bewaard. Een spel uit 0.30.0 laadt gewoon (geen radio's).
  - **Testmenu:** "Geef radio": legt een radio in de wapenkamer (bouwt er eerst een als die er niet is); 's nachts krijgt een wachter in zijn toren zonder radio hem meteen.
  - **Tests:** `tests/wachters-031.test.ts`.
  - **Rekentijd** (testcomputer, gemiddeld per beeld, om en om gemeten met 0.30.0): het uitkijken kost 0,002 ms per beeld en de groene pijlen 0,02 ms. Een nacht met twee wachters met radio 1,1 tot 1,3 ms tegen 0,9 tot 1,2 ms zonder; 200 zombies 2,3 tot 3,1 ms tegen 2,4 tot 3,0 ms (de verschillen zijn ruis).
- Versie 0.32.0: schroot en de omroepmast (deel G van de grote nachtopdracht). Regels los van het tekenen in `src/systemen/omroep.ts`.
  - **Schroot** (`instellingen.schroot`): buit zoals munten. Vanaf nacht 2 zit er in 12 procent van de lichamen 1 of 2 schroot (de eerste keer dat het lichaam doorzocht wordt, door de held of een looter). Wat je hebt, staat in één teller: geen opslag en geen grens aan dragen (eenvoudig; het is licht en zeldzaam). Het vakje staat in de tweede rij bovenin (na steen, het knopje vouwt die uit); een tik toont geen verdeling, want het ligt nergens anders. Looters brengen het naar het kamp zoals munten, en het staat in "Dit is er vandaag gevonden". Bij game over weer 0.
  - **De omroepmast** (`instellingen.omroepmast`): een hoge mast van vastgesjorde palen met drie luidsprekers en een lange schaduw (1 x 1 vakje, geschilderd zoals de andere gebouwen, naar het icoon). Op het bouwbord links onderaan, grijs tot je de hakbijl hebt, er nog geen mast staat, er een radio is (bij de held of in een wapenkamer) en je genoeg schroot hebt. Kosten: 12 hout, 5 schroot en 1 radio; het label bij de tekening zegt dat. Eén per kamp. Vast (je loopt eromheen), draaibaar, zonder ingang. De radio en het schroot gaan eraf bij het plaatsen (eerst de radio die de held bij zich heeft, anders een uit een wapenkamer) en blijven in de mast: haal je hem weg, dan krijg je ze terug (de radio naar een wapenkamer, of naar de held als er geen is). Het hout breng je zoals bij elk gebouw. Met "Direct bouwen" is hij gratis (geen radio of schroot nodig) en geeft weghalen niets terug.
  - **Het alarm:** tik op de mast (als hij af is): een klein bord met het icoon, de knop "Alarm" en "Sluiten", zonder uitleg. "Alarm" kan alleen 's nachts en één keer per nacht (anders grijs). Dan gaat de sirene (een oude handsirene die drie keer aanzwelt, met code gemaakt, overal even hard te horen) en verschijnt kort "Alarm! Iedereen vecht mee".
  - **Wat er gebeurt:** iedereen in het kamp die geen bewaker is, wordt wakker en vecht mee tot de ochtend, zoals een bewaker zonder post: bij het vuur (verdeeld eromheen). Je kunt ze 's nachts kiezen en naar de muur sturen zoals een bewaker. Wachters komen uit hun toren naar het vuur (ze melden dan niets meer). Bewakers blijven op hun post. Zonder wapenkamer krijgt wie opstaat zijn voorraadje kogels voor die nacht (12, zoals een bewaker); met een wapenkamer haalt hij daar kogels als hij niets meer heeft. Ze rennen niet meer weg als ze geraakt worden, dus ze kunnen sterven. Wachtenden bij het vuur (nog niet gerekruteerd) doen niet mee.
  - **Verborgen** (nergens uitgelegd): de sirene lokt 10 extra zombies van de rand van de kaart (`omroepmast.extraZombies`). Wie gewekt werd (wie sliep: dagwerkers en wie geen taak heeft; niet de bewakers en wachters, die waren al wakker), is de dag erna moe: hij loopt en werkt (hakken, bouwen, looten) 0,6 keer zo snel (`omroepmast.moeFactor`). Na de volgende nacht is dat over.
  - **Gerepareerd onderweg:** een bewaker zonder post (geen muur) die kogels ging halen in de wapenkamer, ging daarna slapen in plaats van terug naar het vuur. Nu gaat hij terug naar het vuur. Het label bij de tekening van een uitkijktoren toonde de prijs van de opslag; nu zijn eigen prijs.
  - **Opslag:** schroot, de nacht waarin het alarm ging, de mast met zijn radio en schroot, en wie gewekt of moe is, worden bewaard. Laad je een spel dat midden in een nacht met alarm bewaard is, dan begint de nacht opnieuw (zoals altijd) en is iedereen nog wakker (zonder nieuwe sirene of extra zombies). Een spel uit 0.31.0 laadt gewoon (geen schroot).
  - **Testmenu:** "Geef 10 schroot" en "Bouw omroepmast" (linksboven het vuur, meteen af, gratis).
  - **Tests:** `tests/omroepmast-032.test.ts`.
- Versie 0.32.1: reparatie. Het spel crashte op de iPhone: Safari stopte de pagina vlak nadat het laadbalkje vol was ("Er heeft zich herhaaldelijk een probleem voorgedaan").
  - **Oorzaak:** het gras en de plukjes waren herhaalde vlakken van Phaser (TileSprite) over de hele kaart. Zo'n vlak maakt een eigen plaatje zo groot als het vlak (4096 x 4096 = 64 MB) en zet dat ook nog in de grafische chip. Met twee van die lagen en het geschilderde landschap (sinds 0.27.0) kwam het spel op ongeveer 190 MB aan plaatjes, en nog eens zoveel in de grafische chip. Bij het opstarten kwam daar even een piek van ongeveer 190 MB bij (het overzetten naar de grafische chip). Te veel voor een iPhone.
  - **Opgelost:** een klein vlak (64 x 64) dat groot geschaald wordt, met de herhaling evenveel terug geschaald, zodat het er precies hetzelfde uitziet (`herhaald` in `src/uiterlijk/vormen.ts`). Zonder grafische chip (reserve, en de tests) een doek van hooguit 2048 x 2048.
  - **Grenzen** (`instellingen.geheugen`): elk plaatje hooguit 4096 x 4096 beeldpunten (16,7 miljoen, de grens van Safari op de iPhone); het geschilderde landschap samen hooguit 48 MB, anders iets minder scherp (nooit minder dan 0,5; `bundelIndeling` in `src/uiterlijk/landschapVerf.ts`, de bundels passen zich ook aan een hogere scherpte aan); alle plaatjes samen hooguit 120 MB. Tijdelijke doeken (bij het verkleinen van icoontjes) worden meteen vrijgegeven.
  - **Meten:** `src/systemen/geheugen.ts` telt het geheugen van alle plaatjes. De snelheidsmeter in testmodus toont het op een tweede regel ("plaatjes 61 MB"), rood boven de grens.
  - **Gemeten** (testcomputer, als iPhone: 390 x 844 beeldpunten en 3 keer zo scherp): plaatjes 189 MB → 56 MB in het werkgeheugen, en evenveel minder in de grafische chip; de piek bij het opstarten +190 MB → +63 MB.
  - **Tests:** `tests/geheugen-0321.test.ts`. Werkafspraak 11: nieuwe grote plaatjes altijd toetsen aan de grenzen van een iPhone.
- Versie 0.33.0: kleine dingen (deel A van de nachtopdracht van 20 december 2026).
  - **Pijltjes (testmenu):** een schakelaar "Pijltjes: alle zombies / alleen gemeld". Hij begint zoals `pijltjes.alleenGemeld` in de instellingen (nog steeds uit) en wordt niet onthouden: zo kan Mike beide proberen voordat hij kiest. "Alleen gemeld" toont alleen nog de groene pijlen naar zombies die een wachter met radio heeft gemeld.
  - **Een wachter ziet niets in het bos:** een zombie onder een boomkruin wordt niet gezien, ook niet in het licht en binnen het zicht van de toren (`gezien` in `src/systemen/uitkijk.ts` krijgt een vraag "staat hij verstopt?", het spel vraagt het bos). Loopt hij onder de bomen vandaan het licht in, dan ziet de wachter hem wel. Een zombie die al gemeld is, blijft gemeld.
  - **Maak van steen:** in de bouwstand (muur) een korte tik op een houten muur geeft een klein bord "Maak van steen" / "Terug" (grijs zonder hakbijl). Dan krijgt de hele muur die je in één keer hebt getrokken (alle houten stukken die af zijn, niet de poort) een lichte blauwe tekening erover. Het houten stuk blijft staan en houdt iedereen tegen tot de steen er ligt; het stenen stuk groeit over het hout heen. **Kosten:** 6 steen per stuk (`steen.ombouwSteen`), geen hout of lap: die zitten er al in (een nieuw stenen stuk kost 6 steen, 2 hout en 1 lap; het verschil is dus alleen de steen). Het overtollige hout krijg je niet terug (eenvoudig). De held brengt steen die hij draagt; bouwers halen hem uit de opslag. Is een stuk af, dan heeft het 300 leven; schade die het al had, blijft (20 schade blijft 20 schade). **Weghalen** (bouwstand "Weghalen") tijdens het ombouwen haalt alleen de tekening weg: de steen die er al lag, valt als blokken op de grond, het houten stuk blijft. **Kapot** tijdens het ombouwen: dan wordt het een lege tekening van een stenen stuk (6 steen, 2 hout, 1 lap), met de steen die er al lag. "Direct bouwen": meteen van steen, gratis.
  - **Houten hut** (`instellingen.hut`): 1 x 1 vakje (even groot als een tent, zodat een tent er ter plekke een hut kan worden), geschilderd: een dak van planken met een stuk canvas erop, een nokbalk, boomstamkoppen op de hoeken en een deur. 2 slaapplekken (zoals een tent), 250 leven (een tent 100, `herstel.hutLeven`). **Ombouwen:** tik overdag op een tent (niet je eigen tent) en kies "Maak een houten hut" (grijs zonder hakbijl). Er komt een tekening over de tent; de tent blijft staan (en wie erin slaapt, blijft erin slapen) tot het hout er ligt: 10 hout (`hut.ombouwHout`). Dan wordt de tent een hut, met zijn schade erbij. **Direct een hut** bouwen kan via het bouwbord (onder Tent): 14 hout (`hut.hout`), zodra je de hakbijl hebt, zoals de andere houten gebouwen. Afbreken geeft de helft van het hout terug (als stammen op de grond). Herstellen gaat met stammen, zoals bij een tent. Breek je een tent af waar een hut-tekening over staat, dan gaat de tekening mee (met het hout dat erin lag terug).
  - **Bouwbord:** de hut staat onder de tent; de omroepmast staat nu links, "Weghalen" en "Sluiten" samen onderaan.
  - **Opslag:** hutten, een hut-tekening over een tent, en muren die van steen worden (met de steen die er al ligt) worden bewaard. Een spel uit 0.32.x laadt gewoon.
  - **Tests:** `tests/deel-a-0330.test.ts`.
- Versie 0.34.0: slimme zombies, de nachtplanner (deel B van de nachtopdracht van 20 december 2026). Verborgen: het spel legt niets uit (in "Wat is er nieuw" alleen "De zombies worden slimmer").
  - **Kanten:** vier kanten rond het vuur: noord, oost, zuid en west (`src/systemen/nachtplan.ts`, zonder Phaser; ook voor de verkenners van deel C).
  - **Meten:** 's nachts meet het spel elke 5 seconden (`nachtplan.meetSeconden`) de verdediging per kant: welk deel van die kant achter een muur ligt (6 lijnen vanaf het vuur tot net voorbij de bouwgrens, `muurStralen`) en hoeveel schutters er boven op de muur of een toren staan (de held en overlevenden; wachtenden bij het vuur tellen niet). Het gemiddelde over de nacht telt.
  - **Het plan:** bij zonsopgang maakt het spel het plan voor de volgende nacht (zo kunnen verkenners er overdag over vertellen). Sterkte van een kant = muur x 1 + schutters x 0,5 (`muurGewicht`, `schutterGewicht`); zwakte = 1 / (1 + sterkte). De zwakste kant wordt de hoofdkant. De kant van de vorige nacht telt maar voor 60% mee (`herhaalStraf`), zodat ze graag van kant wisselen. Staat 60% of meer van alle verdediging aan één kant (`eenKantDeel`), dan komen ze daar niet vandaan. In 15% van de nachten (`willekeurigKans`) kiezen ze een willekeurige kant (nooit de kant waar alles staat). Een kant waar geen zombie kan verschijnen (de overkant van de rivier zonder brug) doet niet mee.
  - **Hoe ze komen:** de helft van de losse zombies komt van de hoofdkant (`hoofdDeel`), de rest verdeeld over de andere kanten (meer van zwakkere kanten). Vanaf nacht 3 (`groepVanafNacht`; de eerste nachten zijn om te leren; bevestigd door Mike op 20 december 2026) komt een grote groep (40% van de zombies van die nacht, `groepDeel`) samen van de hoofdkant, op 30% van de nacht (`groepMoment`), binnen 6 seconden (`groepSeconden`). Het totaal per nacht blijft gelijk.
  - **Afleiding:** vanaf nacht 6 (`afleidingVanafNacht`) in 40% van de nachten (`afleidingKans`): 20 seconden na de grote groep (`sluipNaSeconden`) komen 1 tot 5 sluipers (`sluipers`) van een andere kant (liefst een zwakke). Gekozen uitleg: de grote groep trekt de aandacht, de sluipers glippen ergens anders binnen.
  - **Sluiproute:** sluipers volgen een eigen routekaart waarin elk stukje binnen het zicht van een afgebouwde uitkijktoren duurder is (`zichtKost` 30; een stap kost normaal 10 à 14). Ze lopen dus om de torens heen als dat niet veel verder is. Ze laten zich niet door licht (fakkels) lokken. Gewone zombies nemen de kortste weg, zoals altijd. Die tweede kaart wordt alleen uitgerekend als er een sluiper loopt en er iets aan muren, poorten, bruggen, gebouwen of torens veranderd is.
  - **Toeval:** het toeval van de planner hangt aan een zaadje per spel (bewaard), zodat hetzelfde spel hetzelfde plan geeft (werkafspraak 10, voor multiplayer).
  - **Opslag:** het plan en het zaadje worden bewaard. Een spel uit 0.33.x laadt gewoon en krijgt bij de volgende nacht een plan (zonder vorige nacht om van te leren).
  - **Testmenu:** een tweede bladzijde ("Meer", terug met "Terug") met "Stuur een afleiding" (overdag begint eerst de nacht; meteen een grote groep van de hoofdkant en 20 seconden later 1 tot 5 sluipers van een andere kant) en "Toon nachtplan" (een korte melding: uit welke kant, hoe groot de groep, en of er een afleiding komt). "Toon verschijnplekken" volgt nu ook het plan.
  - **Tests:** `tests/nachtplan-034.test.ts`.
- Versie 0.35.0: verkenners (deel C van de nachtopdracht van 20 december 2026).
  - **Aanstellen:** tik op een afgebouwde verzamelpost en kies "Verkenners". Een eigen bord met vier rijen: noord, oost, zuid en west, met wie daar verkent (of "vrij"). Tik op een vrije kant (hij licht op; eerst is dat de eerste vrije kant) en daarna op een naam. Hooguit één verkenner per kant, dus hooguit vier. "Weg" haalt hem eraf. Wie nog geen taak had, begint meteen; wie al ergens werkte, wisselt na zijn slaap (zoals bij de andere taken; er staat dan "na het slapen" bij). Op de knop van een overlevende staat een kompasje als hij verkenner is; zijn eigen bordje zegt bijvoorbeeld "Verkenner noord".
  - **Een nachttaak zonder gebouw:** een verkenner werkt in geen taakgebouw en neemt geen werkplek van de verzamelpost in. Is er geen afgebouwde verzamelpost meer, dan is niemand nog verkenner (ze komen terug naar hun tent).
  - **'s Nachts:** bij het begin van de nacht gaat hij de kaart af bij zijn uitgang: het verste punt aan zijn kant (tot 1100 van het vuur, `verkenner.uitgangAfstand`) waar hij kan komen; bij de rivier of een berg stopt het eerder. Hij is dan niet te zien en zombies laten hem met rust. Het alarm van de omroepmast haalt hem niet terug (hij is te ver weg).
  - **Overdag:** hij slaapt buiten de kaart (niet te zien). 's Ochtends komt hij terug om te eten bij de proviand (als er eten is) en daarna loopt hij weer naar zijn uitgang en gaat daar slapen. Kan hij er niet komen (een dichte muur zonder poort), dan klimt hij er toch uit.
  - **Melden:** een verkenner heeft altijd gelijk, maar ziet alleen grote groepen: minstens 10 zombies (`verkenner.zietVanaf`), geen sluipers. Overdag, iets na de helft van de dag (`meldMoment` 0,55), meldt hij het één keer als de grote groep van de komende nacht van zijn kant komt, bijvoorbeeld "Verkenner noord: een grote groep komt vannacht uit het noorden" (4 seconden te zien, `meldSeconden`; meerdere meldingen 4,5 seconden na elkaar, `meldTussen`). Geen verkenner aan die kant: geen melding. Het plan voor de nacht ligt al vast vanaf zonsopgang (zie 0.34.0), dus de melding klopt altijd.
  - **Pijlen:** 's nachts krijgt elke zombie van zo'n grote groep (van een kant met een verkenner) een groene pijl aan de schermrand en in beeld een tekentje erboven, net als een zombie die een wachter met radio heeft gemeld. Ook als hij daarna uit het licht loopt.
  - **Opslag:** wie verkenner is (en een wissel die nog komt), wie buiten de kaart is, en of er die dag al gemeld is. Een spel uit 0.34.x laadt gewoon (nog geen verkenners).
  - **Testmenu** (tweede bladzijde): "Maak verkenners" (vier verkenners, één per kant, meteen; zo nodig komt er eerst een verzamelpost en komen er overlevenden met een tent bij) en "Verkenners melden" (de meldingen nu; "Geen grote groep gezien" als er niets te melden is).
  - **Tests:** `tests/verkenners-035.test.ts`.
- Versie 0.36.0: de commandeur (deel D van de nachtopdracht van 20 december 2026). De regels staan in `src/systemen/commandeur.ts` (zonder Phaser); alle getallen in `instellingen.commandeur`.
  - **Promoveren:** tik op een afgebouwde barak en kies "Commandeur" (een verrekijker). Een eigen bord: wie het is (of "vrij"), daaronder kies je iemand. Hooguit één commandeur (ook een geplande telt). Wie nog geen taak had, is het meteen; wie al ergens werkte (ook een bewaker), wordt het na zijn slaap ("na het slapen" staat erbij). Een bewaker die commandeur wordt, geeft dan zijn pistool terug aan de wapenkamer. Een commandeur werkt in geen gebouw en neemt geen werkplek van de barak in. "Weg" haalt hem meteen weg (er is niets af te ronden; zo kun je meteen een ander kiezen). Is er geen afgebouwde barak meer, dan is er geen commandeur meer.
  - **'s Nachts:** de commandeur vecht niet en doet niet mee met het alarm van de omroepmast. Hij staat bij het vuur (aan de noordkant, net buiten de kring waar wachtenden zitten) en kijkt elke 2 seconden (`beslisSeconden`) waar zombies gespot zijn. Overdag slaapt hij; 's ochtends eet hij zoals iedereen.
  - **Gespot:** alleen zombies die gemeld zijn (door een wachter met radio of een verkenner) of binnen 260 van een bewaker staan (`zicht`; gewoon de afstand, ook over een muur heen) tellen mee. Wat niemand ziet, telt niet: een afleiding die niemand opmerkt, verrast ook de commandeur. Niets gespot: niemand wordt verplaatst.
  - **Verdelen:** elke kant (noord, oost, zuid, west) waar iets gespot is krijgt eerst één bewaker (bij te weinig bewakers de drukste kant eerst), de rest naar verhouding. Wie al aan een goede kant staat, blijft staan; de anderen gaan, de dichtstbijzijnde eerst. Met een muur: naar een afgebouwd stuk muur aan die kant (geen poort, geen muurtoren), zo dicht mogelijk bij de gespotte zombies en niet op een stuk waar al een bewaker staat; van daaruit lopen ze mee met onrust zoals altijd. Zonder muur aan die kant: naar een plek bij het vuur aan die kant. Wie de speler zelf heeft gestuurd, op een muurtoren staat of kogels haalt, doet niet mee.
  - **Instructies** (op zijn bord, voor alle bewakers samen; tik op een knop voor de volgende keuze; alleen als er een commandeur is): "Eerst op": dichtstbij, snelste, sterkste (meeste leven) of minste leven. "Afwijken": hoe ver een bewaker op de muur van zijn post meeloopt naar onrust: klein, midden of groot (0,5, 1 of 2 keer `overlevenden.muurMeeloop`; bij het vuur blijven ze op hun plek). "Kogels halen": als ze op zijn, of onder 25, 50 of 75% van wat ze dragen, maar alleen als er 6 seconden geen zombie in de buurt was (`rustSeconden`; "in de buurt" is anderhalf keer hun bereik) en er een wapenkamer met kogels is. Zonder commandeur werken bewakers zoals eerst.
  - **Specialiteit:** elke commandeur heeft er één, gekozen bij het promoveren (vast toeval: hetzelfde spel, dezelfde nacht en dezelfde naam geven dezelfde). Leiding: bewakers lopen 's nachts 1,3 keer zo snel. Training: bewakers doen 1,25 keer zoveel schade. Zuinig: de hongerbalk van iedereen (ook de held) zakt 0,8 keer zo snel; de tijd tot de dood bij honger blijft gelijk. Alleen zolang hij leeft en commandeur is. Zichtbaar op zijn bord (naam en wat het doet).
  - **Opslag:** wie commandeur is (en een wissel die nog komt), zijn specialiteit en de instructies. Een spel uit 0.35.x laadt gewoon (geen commandeur, gewone instructies).
  - **Testmenu** (tweede bladzijde): "Maak commandeur" (zo nodig eerst een barak, twee bewakers met een pistool en overlevenden met een tent; dan meteen een commandeur). Sinds 0.47.0 vervangen door "Stuur een commandeur".
  - **Tests:** `tests/commandeur-036.test.ts`.
  - **Sinds 0.47.0 (deel G) anders:** niet meer promoveren; een commandeur komt zelf naar het vuur, werkt alleen met een radio, er mogen er meer zijn en hij heeft geen barak meer nodig. Zie Versie 0.47.0.
- Versie 0.37.0: zombiesoorten en de bazenronde (deel E van de nachtopdracht van 20 december 2026). De regels staan in `src/systemen/zombiesoorten.ts` (zonder Phaser); alle getallen op één plek: `instellingen.zombieSoorten` (per soort één regel) en `instellingen.bazenronde`.
  - **Soorten als lijst:** elke soort heeft leven, snelheid, schade, muurschade, klappen per seconde, munten, maat, of licht hem lokt, en vanaf welke nacht hij komt (met zijn deel van de golf, de groei per nacht en een maximum). Leven, snelheid en munten zijn keer die van de loper van die nacht (de lopers per nacht blijven in `instellingen.nachten`); schade en muurschade zijn vaste getallen. Een nieuwe soort is één regel in de instellingen, een kleur in `src/config/zombies.ts` en een schildering in `src/uiterlijk/zombieVerf.ts`.
  - **Renner** (vanaf nacht 5): 1,6 keer zo snel, half zoveel leven, doet minder schade en is zwak tegen muren. Eerst 10% van de golf, elke nacht 3% meer, hooguit 30%.
  - **Kolos** (vanaf nacht 7): 0,6 keer zo snel, 4 keer zoveel leven, 25 schade, en 60 schade per klap op een muur (een loper 10): een stuk muur (120) is in een paar seconden kapot. Eerst 5% van de golf, elke nacht 2% meer, hooguit 15%. 3 keer zoveel munten.
  - **Baas** (de bazenronde): elke 10e nacht (10, 20, 30, ...) één baas, op 30% van de nacht (`moment`). 20 keer zoveel leven als de loper van die nacht (nacht 10: 1120), elke volgende baas 25% meer. Heel langzaam (0,45). Hij walst door muren: hij loopt recht op het vuur af (alleen om rivier en bergen heen) en slaat 300 per klap (één klap per stuk muur, ook een poort). Licht lokt hem niet. Aangekondigd met de melding "Een enorme zombie komt eraan!", een diepe brul en een schuddend beeld, en hij is gemeld (een groene pijl aan de rand en een tekentje erboven), zodat je hem altijd vindt. Hij komt ook boven het maximum aantal zombies tegelijk.
  - **Uiterlijk:** elke soort is geschilderd in de stijl van het landschap en de gebouwen (licht van linksboven, donkere omlijning, één vast plaatje per soort, bij het opstarten gemaakt). Ook de loper is opnieuw geschilderd, met hetzelfde silhouet. De maat bepaalt ook hoe groot hij is bij botsen, kogels en het mes (een grote zombie raak je aan zijn rand), en hoe groot zijn lichaam op de grond is.
  - **Kaarten:** in de verzameling (pauzebord) een rij "Zombies" met een kaart per soort, vrij de eerste keer dat je er een verslaat (de held of een overlevende), met de melding "Nieuwe kaart: ...". Tik op een kaart: naam, plaatje, leven, snelheid en muurschade (keer die van een loper, uit de instellingen) en een sterk en zwak punt. De kaarten blijven, ook na game over (de verzameling telt nu 21 kaarten).
  - **Namen:** Loper, Renner, Kolos en Baas; in het Engels Walker, Runner, Brute en Boss (bevestigd door Mike op 20 december 2026).
  - **Opslag:** zombies worden niet bewaard (zoals eerst), lichamen wel, met hun soort. Een oud spel laadt gewoon.
  - **Testmenu** (tweede bladzijde): "Stuur een renner", "Stuur een kolos" en "Stuur de baas" (zo sterk als in deze nacht; overdag begint eerst de nacht, zoals bij "Stuur een afleiding"; ze zijn gemeld). "Spring naar nacht 10" bestond al.
  - **Tests:** `tests/zombiesoorten-037.test.ts`.
  - **Nog niet:** de balans-simulatie (`scripts/balans-simulatie.mjs`) kent de nieuwe soorten nog niet. Besluit Mike (20 december 2026): die werken we pas bij als hij aan de balans begint.
- Versie 0.38.0: verbeterpunten na de test van 0.37 (deel A van de nachtopdracht van 20 december 2026).
  - **Balans voor testers** (`instellingen.balans`, alles op één plek; de waarden van 0.37.0 staan erbij): 40% minder zombies per nacht (`zombiesPerNacht` 0,6, toegepast in `nachtVan`), het alarm lokt 4 extra zombies (was 10), de baas 10 keer het leven van een loper (was 20), renners vanaf nacht 7 (was 5), kolossen vanaf nacht 9 (was 7). De echte balans komt later.
  - **Alarm:** wie een pistool heeft, schiet met kogels uit de wapenkamer (zoals een bewaker); wie geen pistool heeft, vecht van dichtbij (`omroepmast.slaan`): een houthakker met zijn bijl (22 per klap), ieder ander met een mes (12). Hij gaat op zombies af binnen 170 van zijn plek bij het vuur en loopt daarna terug. Geen gratis kogels meer. Wachtenden (nog niet aangenomen) vechten niet mee (zoals eerst).
  - **Pijltjes:** `pijltjes.alleenGemeld` staat nu standaard aan: pijlen naar zombies die een wachter met radio of een verkenner meldde, en een klein pijltje naar een zombie binnen 220 (`bijBewaker`) van iemand op de muur. De schakelaar in het testmenu blijft.
  - **Radio aan de wachter:** op het bord van een uitkijktoren "Geef je radio" (als de held bij de toren staat en een radio bij zich heeft). Zonder wapenkamer neemt de held er nu één mee (`radio.heldDraagt`), en een radio die terugkomt van een wachter gaat zonder wapenkamer naar de held.
  - **Looter:** neemt alles uit een lichaam in één keer mee (zoals eerst) en doorzoekt eerst nog een lichaam voor hij afgeeft (`taken.looterLichamen` 2, was 1). Afgeven: de dichtstbijzijnde plek eerst (proviand, wapenkamer, verzamelpost). Uitleg van de keuze: alles gaat nog steeds naar zijn eigen plek, dus het afgeven blijft per plek; de buit van twee lichamen tegelijk is "twee keer zoveel draagruimte".
  - **Hoogte:** op een heuvel is iedereen iets groter (`landschap.heuvelSchaal` 1,08), op de muur 1,15 (zoals eerst), op een muurtoren 1,25 (`muurtoren.opTorenSchaal`). Zombies en overlevenden kijken één keer per 8 beelden (zuinig); de held gaat zacht naar zijn nieuwe maat.
  - **Poort:** een deur die af is, zwaait zichtbaar om zijn scharnier naar buiten (de kant weg van het vuur) als iemand erdoor wil, en daarna weer dicht (`poort.zwaaiSeconden` 0,28). Een poort van één stuk (twee kleine deuren) wisselt nog van plaatje zoals eerst.
  - **Fakkels op de muur:** in de bouwstand (muur) een korte tik op een stuk muur of een muurtoren geeft een bordje met "Fakkel erop / Fakkel eraf" (gratis) en, voor een houten muur, "Maak van steen". In de stand Muurtoren een tik op een toren die af is: hetzelfde bordje. Het spel zet nog steeds vanzelf fakkels op een nieuwe muur. Een nieuwe muurtoren heeft altijd een fakkel (een toren uit een oud spel niet; die zet je erop met het bordje). Op een poort kan geen fakkel.
  - **Tent of hut:** tik erop (overdag, of 's nachts als er niemand gekozen is): per slaapplek wie er slaapt, of "vrij"; in je eigen tent "Jij". Bij een tent overdag ook "Maak een houten hut".
  - **Landschap:** een derde van de bloemetjes (`landschap.bloemGroepjes` 20, was 60) en twee paadjes naar het kamp (het pad naar het noordwesten en het pad door de doorgang naar het westen; het korte pad naar het oosten en het pad naar het zuiden zijn weg).
  - **Tests:** `tests/verbeter-038.test.ts`. Aangepast: de zombiesoorten (nieuwe begin-nachten), de radio zonder wapenkamer, het alarm (geen gratis kogels), en de geheugentest (er kan één bundelplek over zijn).
- Versie 0.39.0: overzichtelijker borden (deel B van de nachtopdracht van 20 december 2026).
  - **Bouwbord** in groepen met tabbladen bovenaan: Wonen (tent, houten hut, proviandhut), Opslag en werk (opslag, wapenkamer, houthakkershut, werkplaats, verzamelpost, barak), Verdediging (muur, stenen muur, poort, muurtoren, uitkijktoren, fakkel) en Overig (brug, omroepmast, weghalen). Het bord onthoudt de laatste groep op dit toestel. Onder elke knop staat nu de prijs (voor een muur per stuk; een poort heeft twee deuren). Wat (nog) niet kan, is grijs; de prijs blijft leesbaar. Daarmee vervalt de regel van 0.12.1 "geen prijzen op het bouwbord" (besluit Mike). Het bord is kleiner dan eerst (hooguit 6 knoppen per groep).
  - **Testmenu** in groepen met tabbladen: Tijd, Spullen, Kamp, Mensen, Zombies, Overig. De tweede bladzijde ("Meer", 0.34.0) is weg. Het menu onthoudt de laatste groep. "Testmodus uit" staat bij Overig; "Sluiten" staat in elke groep.
  - **Tests:** `tests/borden-039.test.ts`.
- Besluiten Mike (21 december 2026), na het verslag van 0.38.0 en 0.39.0:
  - De looter doorzoekt eerst twee lichamen en brengt dan alles weg: goed voor nu.
  - De prijs onder elke knop van het bouwbord (niet alleen bij wat grijs is): goed.
  - Bij het alarm pakken mensen zonder wapen een pistool uit de wapenkamer als daar pistolen en kogels liggen; anders mes of bijl (gebouwd in 0.39.1).
- Versie 0.39.1: het alarm met een wapenkamer. Wie bij het alarm opstaat en geen pistool heeft, pakt er een uit de wapenkamer als daar pistolen én kogels liggen (eerlijk verdeeld zolang er pistolen zijn; ook een houthakker, want een pistool gaat voor de bijl). Zijn kogels haalt hij bij de wapenkamer, zoals een bewaker. 's Ochtends gaat het pistool terug naar de wapenkamer. Zonder pistolen of kogels: mes of bijl zoals in 0.38.0. Test: `tests/verbeter-038.test.ts` ("het alarm met een wapenkamer").
- Versie 0.40.0: deel A van de nachtopdracht van 23 december 2026 (kleine dingen).
  - **Looten** duurt 2 seconden (was 3), voor de held en voor looters. (Een stam oppakken duurt 0,6 seconde; uit de opslag halen ook.)
  - **Laten vallen:** een knop "Laat vallen" rechts boven de knoppenrij, zichtbaar als de held iets draagt. Stammen en steen komen op de grond waar hij staat, en zijn later weer op te pakken. Hij pakt ze niet meteen weer op: eerst even weglopen. (Deel C breidt dit uit naar alles wat hij draagt.)
  - **'s Nachts bouwen en herstellen** (`magBouwen`; hakken blijft overdag, `magWerken`). 's Nachts staat onderin alleen de knop "Bouwen". 's Nachts legt de held hout of steen alleen neer als hij stilstaat; zolang hij zo bouwt of herstelt, valt hij niet aan. Loopt hij weg, dan stopt het en vecht hij weer. Overdag legt hij het neer als hij langsloopt, zoals eerst. Begint de nacht terwijl je een gebouw tekent, dan vraagt het spel nog steeds "Plaatsen" of "Weggooien".
  - **Alarm:** pistool uit de wapenkamer, zie 0.39.1.
  - **2x snelheid:** een knopje "1x / 2x" links van de pauzeknop. "2x" is fel, "1x" gedimd. Alles gaat twee keer zo snel (ook de klok). Onthouden op dit toestel en in het opgeslagen spel (`snelheid`). De knop "Tijd" in het testmenu gaat terug naar de gekozen snelheid.
  - **Rekentijd:** de testcomputer was bij deze meting trager dan bij 0.39 (0.39.1 mat nu 4,3 ms 's nachts met 200 zombies, toen 2,4). Onder dezelfde omstandigheden: 0.40.0 op 1x 4,1 tot 4,5 ms (even zwaar), op 2x 5,1 ms (ongeveer 15% meer).
  - **Tests:** `tests/kleine-040.test.ts`.
  - **Versies van deze nachtopdracht:** één versie per deel: A 0.40.0, B 0.41.0, C 0.42.0, D 0.43.0, E 0.44.0. Daarna kwam eerst de tutorial (deel A van de extra nachtopdracht, 0.45.0, want er spelen nieuwe testers). Dan F 0.46.0, G 0.47.0, H 0.48.0, I 0.49.0, de rest van de extra nachtopdracht (B graven 0.50.0, C verdediging 0.51.0, D zuiniger 's nachts 0.52.0) en als laatste J (vallen, 0.53.0; er was nog tijd over).
- Versie 0.41.0: deel B (uitrusting en voorwerpen).
  - **Vaste vakjes voor de held:** 1 vuurwapen (pistool of sniper), demper, mes, hakbijl, hamer, lantaarn, rugtas, hardloopschoenen, bodyarmor. De regels staan los van het tekenen in `src/systemen/uitrusting.ts`.
  - **"Vol" bestaat niet meer:** alles wat de held vindt, gaat meteen naar de opslag (niet meer dragen naar de wapenkamer). Leeg vakje: meteen aan (behalve een demper). Beter: het bordje "Uitrusten" of "Naar de opslag" (het ligt al in de opslag; uitrusten wisselt, het oude gaat naar de opslag). Slechter, een radio of een schep: meteen naar de opslag.
  - **De kist** (`src/systemen/Kist.ts`): gratis, achter je eigen tent, vanaf het begin, 8 plekken; niet vast (je loopt eroverheen). De wapenkamer is de grote versie (24 plekken). Volgorde: eerst de wapenkamers, dan de kist; zit alles vol, dan toch in de kist (er gaat nooit iets verloren). Bij game over blijft de kist, leeg. Wordt een wapenkamer (of een hut of mast met een bijl of radio erin) weggehaald, dan gaat wat erin lag naar de rest van de voorraad.
  - **Bord "Uitrusting":** tik op de held of op de kist. Boven de 9 vakjes, onder alles in kist en wapenkamers (18 per bladzijde). Tik op iets in de opslag: aan. Tik op een vakje: uit (vuurwapen en mes houdt hij altijd; daar zie je de kaart). Radio en schep: de kaart.
  - **Werkers** halen zelf het slechtste dat er ligt (kist of wapenkamer): houthakker een hakbijl (hakt sneller met een betere), bouwer een hamer (bouwt ook zonder), bewaker een vuurwapen (een sniper reikt verder en doet meer schade, maar schiet langzamer), wachter een radio. De kleur gaat mee en komt terug in de opslag. De commandeur en de radio volgen in deel G.
  - **Kleding voor overlevenden:** rugtas, hardloopschoenen (sneller), bodyarmor (meer leven). Op het bord van een overlevende de rij "Kleding": tik op wat hij draagt = terug naar de opslag; tik op een leeg vakje = het beste uit de opslag.
  - **Voorwerpen:** pistool, sniper, demper (zombies horen je pas van dichtbij, 20% van het geluid, 10% minder schade), mes en hakbijl (nu ook in kleuren), hamer (herstel per hout, voor deel D), lantaarn, rugtas (plekken, voor deel C), hardloopschoenen, bodyarmor, radio (altijd wit; een oude blauwe radiokaart wordt de witte), schep (altijd wit; voor grachten en tunnels sinds 0.50.0 en de val sinds 0.53.0). Alle getallen in `instellingen.uitrusting`.
  - **Kansen** (`instellingen.vondsten`): één tabel per voorwerp met de nacht vanaf wanneer (schep 0,8% vanaf nacht 4: eigen keuze, niet in de opdracht). Kleur wit 55, groen 25, blauw 13, paars 6, oranje 1; elke 10 nachten schuift 5 van wit naar de hogere kleuren (wit nooit onder 15). Kolos dubbele kans, baas altijd 1 voorwerp (minstens blauw, geen radio of schep). Zeker: hakbijl dag 1, tweede hakbijl dag 2, witte hamer dag 2 (nieuw), witte lantaarn dag 3. Looters vinden hetzelfde (zelfde lichamen) en nemen voorwerpen nu altijd mee, ook een lantaarn.
  - **Verzameling:** 12 voorwerpen (56 kaarten met de zombies). De rijen zijn kleiner, zodat het bord past.
  - **Opslaan:** kist, vakjes van de held, sniper, de kleuren van het gereedschap en de kleding van overlevenden, voorwerpen in gebouwen als lijst (oude spellen met aantallen laden gewoon).
  - **Testmenu** (Spullen): "Van elk voorwerp één".
  - **Tests:** `tests/uitrusting-041.test.ts`, en oude tests aangepast aan "alles naar de opslag".
- Versie 0.42.0: deel C (draagruimte).
  - **Eén gedeelde draagruimte in plekken** (`src/systemen/draagruimte.ts`, getallen in `instellingen.draagruimte`): 1 stam, 1 steen, 2 blikjes, 5 lappen of 3 schroot op een plek. Munten en kogels tellen niet mee. Een half volle plek telt als een hele.
  - **De held:** 2 plekken (`ervaring.dragen`: de verbetering "dragen" geeft er nog steeds één per niveau bij), plus zijn rugtas (wit +1 tot oranje +6). Zijn eigen 2 blikjes op zak (`eten.dragen`, zijn noodvoorraad om van te eten) tellen niet mee; eten dat hij meeneemt voor de proviand wel. `eten.meeDragen` en de vaste 10 lappen zijn vervallen.
  - **Looten:** eerst zijn eigen blikjes, dan eten voor de proviand, dan lappen, dan schroot, zoveel als past. De rest blijft in het lichaam (ook schroot: dat bepaalt de eerste keer doorzoeken). Een lichaam verdwijnt pas als er niets meer in zit.
  - **Afgeven gaat vanzelf:** eten bij de proviand (zoals eerst), lappen en schroot bij de opslag. Lappen die tekeningen nog nodig hebben houdt hij (hooguit 10), en ontbreken er lappen voor een tekening, dan pakt hij die uit de opslag (als ze passen).
  - **Schroot:** geen losse teller meer: `schrootInOpslag` in het kamp plus wat de held draagt. De teller bovenin telt alles, een tik toont "bij je" en "in de opslag", zoals lappen. Een oud spel: de oude teller komt in de opslag. Uitgeven gaat eerst uit de opslag. Zonder opslag blijft het bij de held (een looter levert het dan bij de verzamelpost af, dat telt als het kamp).
  - **De looter:** 4 plekken plus zijn rugtas. Hij doorzoekt lichamen tot hij vol is (vervangt "twee lichamen eerst"; `taken.looterLichamen` is weg), en brengt dan eten naar de proviand en lappen en schroot naar de dichtstbijzijnde opslag (zonder opslag naar de verzamelpost). Voorwerpen gaan, zoals in 0.41.0, meteen naar de voorraad.
  - **Zichtbaar:** stammen en steen op de rug zoals eerst; eten, lappen en schroot als een klein linnen bundeltje op de rug (held en overlevenden).
  - **Laten vallen** werkt voor alles: stammen en steen op de grond, de rest als bundeltje (een zak op de grond). Oppakken gaat zoals looten, maar sneller (1 seconde). Een bundeltje telt niet mee voor het hoogste aantal lichamen en blijft liggen (ook 's nachts), en wordt opgeslagen. Looters pakken bundeltjes ook op.
  - **Valt de held neer**, dan laat hij vallen wat hij droeg; het ligt er nog als hij weer opstaat.
  - **De verbetering "Dragen"** is nu altijd te zien (eerst pas na de hakbijl, besluit 15), want hij telt ook voor buit.
  - **Opslaan:** schroot bij de held en in de opslag, schroot in lichamen, en neergelegde bundeltjes (ook 's nachts; lichamen worden 's nachts nog steeds niet bewaard).
  - **Testmenu** (Spullen): "Lichaam vol buit naast je".
  - **Tests:** `tests/draagruimte-042.test.ts`; `tests/voorraad.test.ts` (lappen) en `tests/verbeter-038.test.ts` (looter) aangepast.
- Versie 0.43.0: deel D (leven, schade en repareren).
  - **Leven van gebouwen op één plek** (`gebouwLeven` in de instellingen): fakkel 10; tent en proviandkist 40; opslag 60; omroepmast en houten hut (ook de proviandhut) 80; houten muur, brug, uitkijktoren, houthakkershut, werkplaats, verzamelpost 100; houten poort (per deur) en barak 120; houten muurtoren en wapenkamer 150; stenen muur 250; stenen toren 300 (sinds 0.49.0). Sinds 0.49.0 ook steengroeve 100, eigen woning 150 en een stuk weg 40 (zombies slaan geen woning of weg). De oude sleutels (`muur.leven`, `poort.leven` enzovoort) lezen uit deze tabel. Een ouder spel: het leven gaat naar verhouding mee (wat heel was, blijft heel); tenten en de proviand worden hooguit vol.
  - **Schade per klap** (`zombieSoorten.muurSchade`): renner 3, loper 5, kolos 20, baas 100, keer `balans.gebouwSchade` (1,6: de knop om het spel ongeveer even makkelijk te houden als 0.39). Een houten muur houdt het zo tegen lopers 13 klappen uit (was 12), een poortdeur 15 (was 16), een stenen muur 32 (was 30), een losse fakkel 2 (was 3). Een kolos doet 32 per klap (was 60): muren houden het tegen kolossen langer. De brug kreeg minder leven (100, was 240): de schade van zombies die eroverheen lopen is daarom gehalveerd (`brug.trapSchade` 1).
  - **Wat zombies slaan** is niet veranderd: muren, poorten, torens, bruggen, losse fakkels en het vuur. De andere gebouwen hebben nu wel een eigen leven (testmenu "Alles beschadigen", herstellen), maar worden nog niet aangevallen. (Sinds 0.54.0 wel, als ze op de weg naar het vuur staan: besluit Mike.)
  - **Herstellen alleen met een hamer** (regels in `src/systemen/herstel.ts`): per stuk hout (steen bij een stenen muur) wit 10, groen 15, blauw 20, paars 30, oranje 40 leven. Minder dan een half stuk schade telt als heel (geen hout verspillen). De held gebruikt eerst wat hij draagt (overdag ook als hij doorloopt); draagt hij niets dat past en staat hij stil, dan komt het uit de dichtstbijzijnde opslag. Zonder hamer: hooguit om de 25 seconden "Herstellen kan alleen met een hamer". Een bouwer heeft een hamer nodig om te herstellen (hij haalt de slechtste uit de voorraad; bouwen kan zonder) en haalt steen voor een stenen muur.
  - **Verbruik zichtbaar** (`src/systemen/verbruik.ts`, getekend door HudScene): "-1" met het icoontje bij bouwen (hout, steen, lap; ook fakkels), herstellen, eten en hout in het vuur; bij herstellen (en het vuur) erboven "+10" met een groen hartje (zelf getekend, geen emoji). Geen hout of steen in de opslag: een rode "-0" om de 1,5 seconde en er herstelt niets (alleen bij de held). Alleen in beeld, hooguit 14 tegelijk. Niet bij schieten. "Gegeten" blijft ook staan.
  - **Schade in drie stappen** (bestond al sinds 0.24.0): licht beschadigd (donkerder), zwaar beschadigd (en scheuren), bijna kapot (zware scheuren). Heel genoeg (er gaat niets meer in) ziet er heel uit.
  - **Werkplaats:** per bouwer "Repareren", "Bouwen" of "Beide" (standaard Beide; daarbij gaat repareren nu voor, eerst ging bouwen voor). Op het bord, onder zijn naam.
  - **Verzamelpost:** per looter "Zombies", "Bessen" of "Beide" (standaard Zombies: zoals het altijd ging; bij Beide eerst de lichamen). Keuzes worden opgeslagen.
  - **Bessenstruiken** (`src/systemen/struiken.ts` en `Bessen.ts`): 40 struiken (vast toeval) in het bos (aan de rand, niet onder een kruin) en op open plekken, niet binnen 420 van het vuur. Een looter plukt een struik in 2 seconden (2 eten, als het in zijn draagruimte past en de proviand niet vol is) en brengt het naar de proviand. Een geplukte struik draagt na 3 dagen weer bessen. Opgeslagen; een spel met een ander aantal struiken: alles vol. De held plukt (nog) niet.
  - **Testmenu:** Spullen "Hamer: geen / Gewoon / ... / Legendarisch" (wisselt de hamer van de held); Kamp "Alle struiken vol" en "Naar een struik".
  - **Tests:** `tests/herstel-043.test.ts`; `tests/herstellen.test.ts` herschreven voor de hamer; `tests/zombiesoorten-037.test.ts` (balansknop).
- Versie 0.44.0: deel E (klok en dagritme).
  - **De klok** (`src/systemen/klok.ts`, getallen in `instellingen.klok`): linksboven "DAG 4 · 14:30" (en 's nachts "NACHT 5 · 01:20"), in stapjes van 10 minuten (zuinig). Een dag loopt van 06:00 tot 22:00 en duurt nog steeds 5 minuten: 06:00-18:00 werktijd (4 minuten), 18:00-22:00 de avond (1 minuut). De nacht 22:00-06:00 duurt zo lang als die nacht (`instellingen.nachten`). "Start de nacht" springt naar 22:00. Het bord "De zon komt op" staat op 06:00. De regel "De nacht valt over 3:20" is weg (de klok zegt het nu).
  - **18:00, de avond:** de dagwerkers stoppen (wat ze dragen houden ze), iedereen in het kamp eet bij de proviand (niet meer 's ochtends) en gaat daarna rond het vuur zitten, met het gezicht naar het vuur. Een korte melding "Avond: iedereen eet bij het vuur". De held doet gewoon mee met wat de speler wil: hij kan 's avonds bouwen, en zijn eigen eten werkt zoals eerst (hij eet als hij honger heeft, uit zijn blikjes of bij de proviand).
  - **Nachtwerkers** (bewakers, wachters, de commandeur, verkenners) worden om 18:00 wakker (een wachter komt uit zijn toren, een verkenner komt terug van buiten), eten mee en zitten bij het vuur. Om 22:00 gaan ze naar hun post (een verkenner gaat weer de kaart af) en de rest gaat slapen. Om 06:00 gaan de nachtwerkers slapen.
  - **"Start de nacht" eerder dan 18:00:** wie nog niet at, eet meteen uit de proviand (met "-1" boven de proviand), zodat niemand het avondeten mist. Wie al at, eet niet nog eens.
  - **Honger:** de balk loopt van 18:00 tot 18:00 (`honger.balkSeconden` 440, eerst 420: van 18:00 tot 18:00 is 383 tot 428 seconden, afhankelijk van de nacht).
  - **Bankjes** (`src/systemen/zitplekken.ts` en `Bankjes.ts`, getallen in `instellingen.bankjes`): vanzelf rond het vuur, één per 2 mensen in het kamp (4 tot 6), elk 2 plekken. Niet vast (je loopt eroverheen). Staat er iets op de plek, dan schuift het bankje een stukje op langs de kring; lukt dat niet, dan valt het af. Wie geen plek op een bankje heeft, gaat naar de keuken; wie daar ook geen plek heeft, zit in het gras bij het vuur.
  - **De keuken:** de proviandhut uit te bouwen (bord Bouwen, Wonen, 25 hout, alleen als de proviandhut er staat). Groter (3 x 2), geschilderd met tafels, krukjes, een toonbank en een afdak met schoorsteen. Er past 30 eten in (de hut 20) en er kunnen 's avonds 8 mensen aan tafel (ze gaan via de ingang naar binnen). Leven 100 (eigen keuze). Hij wordt een bouwtekening zoals de proviandhut; als hij af is, verhuist het eten mee en verdwijnt de hut. Hij heeft het icoon van de proviand.
  - **Opslaan:** de keuken (soort 'keuken'). Een spel opgeslagen in de avond: wie al at, eet na het laden niet nog eens. Oude spellen laden gewoon (de klok volgt uit de dagklok die al bewaard werd).
  - **Testmenu:** Tijd "Naar 18:00"; Kamp "Keuken erbij".
  - **Tests:** `tests/klok-044.test.ts`; `tests/wachters-031.test.ts` en `tests/verkenners-035.test.ts` aangepast (eten om 18:00, niet meer 's ochtends).
- Versie 0.45.0: de tutorial (K22; deel A van de extra nachtopdracht van 23 december 2026). Gebouwd vóór de delen F tot en met J van de eerste nachtopdracht, omdat er nieuwe testers spelen.
  - **Hoe het eruitziet:** een melding bovenin (onder de klok en de tellers, in de stijl van de andere meldingen) en een gele pijl naar waar je moet zijn of tikken: boven iets in beeld, aan de schermrand als het buiten beeld is. Om een knop een gloed (Bouwen, het wapenvakje; op het bouwbord het tabblad en de knop). Bij lopen een ring met een duim die heen en weer schuift. Een gewone melding schuift eronder. Achter een bord, in de bouwstand of met het testmenu open: geen pijl. Niet tijdens de titel, de zonsopgang, het dagoverzicht of de pauze. Het spel staat er nooit voor stil.
  - **Stappen** (`src/systemen/tutorial.ts`, los van het tekenen): nacht 1 "Zombies komen op je vuur af. Houd het vuur brandend." en lopen met je duim (je held schiet vanzelf). Dag 1: de lichamen doorzoeken; bij de hakbijl eerst "Tik op je wapen rechtsonder" (als hij hem nog niet vasthoudt), dan een boom hakken en het hout oppakken; een opslag bouwen (bouwbord, plaatsen, hout erheen); hout in het vuur gooien (alleen als het vuur schade heeft). Dag 2: de proviand, de kist (of tik op je held) en een tent. Zodra er overlevenden zijn (vanaf dag 4): iemand aannemen, een houthakkershut en een houthakker met je bijl in de hut ("Je kunt maar 1 hakbijl dragen"). Dag 3: muur, poort en fakkels, en 's avonds "Ook in het donker kun je bouwen, en met een hamer herstellen". Dan "Je bent op jezelf aangewezen. Succes!".
  - **Regels:** een stap is klaar zodra de speler het gedaan heeft (een stap die alleen iets vertelt: na een paar seconden in beeld). Wat de speler al gedaan heeft, valt weg. Een stap die nog niet kan, wacht. Een stap die 75 seconden blijft staan zonder dat het lukt (bijvoorbeeld te weinig lappen voor een tent), schuift op naar de volgende dag. Na nacht 8 is de tutorial hoe dan ook klaar. Verborgen regels (heuvels, bos, licht, fakkels als lokaas, slimme zombies) staan er bewust niet in.
  - **Wanneer:** bij het eerste spel op een toestel. Na game over of "Nieuw spel" gaat hij verder waar hij was (wat je al deed, komt niet terug). Op het pauzebord de knop "Tutorial: aan / uit": uit = ook bij een nieuw spel uit; aan = opnieuw vanaf het begin. Helemaal doorlopen wordt onthouden op het toestel. Een ouder opgeslagen spel: de tutorial staat uit (aan te zetten op het pauzebord).
  - **Wapenvakje:** een korte tik pakt nu het nieuwste voorwerp (een net gevonden hakbijl), niet meer het volgende in de rij (vaak het mes).
  - **Opslaan:** `tutorial` in het opgeslagen spel (aan of uit, welke stappen gedaan).
  - **Testmenu** (Overig): "Start tutorial" en "Tutorial: volgende" (de stap die er staat overslaan).
  - **Zuinig:** de tutorial kijkt 4 keer per seconde, niet elk beeld. 's Nachts met 200 zombies geen meetbaar verschil (aan 1,6 ms, uit 1,8 ms: binnen de ruis). Eén klein plaatje erbij (de pijl). Plaatjes samen ongeveer 60 MB.
  - **Tests:** `tests/tutorial-045.test.ts`.
- Versie 0.46.0: de grote kaart en meer bouwruimte (deel F van de nachtopdracht van 23 december 2026).
  - **De kaart** (`src/config/kaart.ts`): 120 x 120 vakjes (7680 x 7680 beeldpunten) in plaats van 64 x 64: 3,5 keer zo groot. De oude kaart ligt ongeschonden in het midden (`KAART_RAND` = 28 vakjes van elke kant), dus het kamp en alles eromheen is hetzelfde. Eromheen nieuw: grote bossen (uit vaste ruis, aansluitend op het oude bos), open vlaktes, 15 plateaus (waaronder een lange bergkam in het westen met een pas), 13 heuvels, een meer met een eilandje in het zuidwesten met een beek naar de rand, een vijver in het noorden, en de rivier loopt door tot de rand. De overkant van de rivier (het oosten) is alleen met een brug te bereiken.
  - **Landschap schilderen in stukken** (`LandschapSchilder` in `src/uiterlijk/landschapVerf.ts`): niet meer alles bij het opstarten. Bij het laadbalkje alleen het stuk rond het vuur (zo groot als het beeld in de bouwstand: `landschap.beginBreed` en `beginHoog`); de rest wordt rond de camera geschilderd terwijl je speelt, elk beeld een paar rijen beeldpunten binnen een vaste tijd (`landschap.verfMs` 2 ms, of `verfHaastMs` 7 ms als er in beeld nog iets ontbreekt; eerst wat in beeld is, dan `vooruit` 192 eromheen). Hooguit `landschap.vakken` (96) stukken tegelijk in het geheugen (elk 258 x 258, samen hooguit 25,6 MB); een stuk ver uit beeld maakt plaats. Waar alleen gras is, wordt niets geschilderd. Elk stuk is een eigen gewoon plaatje (geen CanvasTexture: die las bij het maken het hele doek terug, dat kostte 50 ms).
  - **Bomen** (`src/systemen/Bos.ts`): ruim 5000 bomen op de kaart, maar alleen de bomen in beeld hebben een plaatje (uit een voorraad die hergebruikt wordt). Het opzoeken van een plek voor een boom kijkt alleen naar de buren.
  - **Bouwgrens** ruimer: `kamp.bouwgrens` [576, 704, 832, 960, 1088] (was [448, 576, 704, 832, 960]). De gebouwen zijn niet kleiner gemaakt: niet nodig (`tests/kaart-046.test.ts` zet alle basisgebouwen met looppaden binnen niveau 1). In de bouwstand zoomt het beeld zo ver uit dat de hele bouwgrens past (`bouwen.kleinsteZoom` 0,3; niet verder: dan schuif je het beeld).
  - **Zombies** verschijnen nog steeds uit het bos net buiten de bouwgrens plus `zombies.verschijnBuitenGrens` (nu 420, was 500: ongeveer even ver van het vuur als vroeger). Zonder bos in de buurt: in een ring rond het kamp (niet meer aan de rand van de kaart, die is te ver weg), en lukt ook dat niet, een drie keer zo brede ring.
  - **Routekaart** (`src/systemen/stroming.ts`): rekent alleen in een vierkant rond het vuur (`stroming.venster` 2560 naar elke kant); wie daarbuiten staat, loopt recht op het vuur af.
  - **Opslaan:** een spel van de oude kaart kan niet verder (de kaart is anders): melding "Nieuwe kaart: een nieuw kamp". Nieuw: het oude spel wordt eerst apart bewaard (`opslag-oude-kaart`, een kapot spel in `opslag-kapot`), niet weggegooid. Omzetten naar de nieuwe kaart kan later (alles 28 vakjes opschuiven), maar is nu niet gebouwd.
  - **Testmenu** (Mensen): "Spring ver weg (grote kaart)": de held naar het meer, de vijver, de verre bossen, en weer terug naar het vuur.
  - **Zuinig en geheugen:** plaatjes samen 39 MB bij de start en ongeveer 45 MB na een rondje over de kaart (0.45.0: ongeveer 60 MB). Bijschilderen tijdens het lopen: hooguit ongeveer 9 ms in één beeld als je naar een verre plek springt (testmenu), gewoon lopen veel minder. 's Nachts met 200 zombies 0,95 ms gemiddeld (testcomputer).
  - **Tests:** `tests/kaart-046.test.ts`; `tests/geheugen-0321.test.ts` (nu voor het schilderen in stukken); vaste plekken in de tests van landschap, bruggen en muren schuiven `KAART_RAND` op.
- Versie 0.47.0: de commandeur komt naar het vuur (deel G van de nachtopdracht van 23 december 2026). Regels in `src/systemen/commandeur.ts`, getallen in `instellingen.commandeur`.
  - **Niet iedereen kan het meer worden.** Bij een groep die naar het vuur komt, zit soms een commandeur: 5% per groep (`kans`), pas vanaf nacht 5 (`vanafNacht`), vast toeval per spel en nacht (`commandeurBijGroep`). In deel H (radiostation) wordt de kans groter. Een gewone overlevende kan geen commandeur meer worden; het promoveren bij de barak is weg.
  - **Herkenbaar:** een grijze jas met gouden schouderstukken en een donkere pet met een gouden insigne (eigen plaatje), en zolang hij nog niet gerekruteerd is een gouden gloed om hem heen (dezelfde gloed als bij een vondst; `gloedMaat`). De melding zegt erbij dat er een commandeur meekomt.
  - **Rekruteren** zoals iedereen (een vrije slaapplek). Dan is hij meteen commandeur. Zijn specialiteit krijgt hij als hij komt; die hoort bij hem en blijft, ook als hij iets anders gaat doen.
  - **Alleen met een radio:** overdag haalt hij een radio uit een wapenkamer (zoals een wachter). Zonder radio werkt hij niet: 's nachts slaapt hij dan en zijn bord toont "geen radio". Met radio staat hij 's nachts bij het vuur (vecht niet, doet niet mee met het alarm) en kan hij doodgaan (dan ben je hem kwijt, met zijn radio).
  - **Meer dan één:** mag. Elke commandeur met radio leidt `bewakersPer` (4) bewakers (twee barakken vol), op volgorde; de rest werkt zoals bewakers zonder commandeur. De instructies gelden voor alle geleide bewakers. Elke specialiteit telt één keer (twee keer Zuinig is niet dubbel); Leiding en Training gelden voor de geleide bewakers, Zuinig voor iedereen. Bij het vuur staan ze om en om naast elkaar (`postHoek`).
  - **Geen barak nodig:** een commandeur is een persoon, geen taak in de barak; zonder barak blijft hij commandeur. Zijn bord (via de barak, knop "Commandeur") toont alle commandeurs: naam, specialiteit, en of hij geen radio heeft, iets anders doet of na het slapen wisselt. "Weg" haalt hem eraf (zijn radio gaat terug), "Aanstellen" zet hem er weer op. Daaronder wat de specialiteiten doen en "Geleid: x van y bewakers".
  - **Opslaan:** `kanBevelen` per overlevende (ook als hij nog wacht: met gloed en specialiteit). Een commandeur uit een ouder spel (0.46.0) blijft commandeur en krijgt een radio, zodat hij blijft werken zoals hij deed.
  - **Testmenu** (Mensen): "Stuur een commandeur" (in plaats van "Maak commandeur"): een commandeur loopt met gloed naar het vuur, ook 's nachts; zo nodig eerst een lege tent erbij om hem te rekruteren. "Geef radio" geeft 's nachts ook een commandeur zonder radio er meteen een.
  - **Tests:** `tests/commandeur-047.test.ts`; `tests/commandeur-036.test.ts` maakt iemand eerst commandeur (`alsCommandeur`).
- Versie 0.48.0: het radiostation en de handelaar (deel H van de nachtopdracht van 23 december 2026). Regels in `src/systemen/radiostation.ts` en `src/systemen/handel.ts` (los van het tekenen), de figuur van de handelaar in `src/systemen/Handelaar.ts`; getallen in `instellingen.radiostation` en `instellingen.handelaar`.
  - **Radiostation:** een nieuw gebouw in de groep "Opslag en werk" (het bouwbord heeft nu plek voor 8 knoppen per groep, 4 rijen). Een houten hut met een dak van golfplaat, een schotel en een hoge antenne met tuidraden (geschilderd, 2 x 2 vakjes, vast, draaibaar, zonder strook). Kost 24 hout, 6 schroot en 1 radio (de omroepmast: 12 hout, 5 schroot, 1 radio): radio en schroot gaan er meteen af bij het plaatsen (zoals bij de omroepmast) en komen terug als je hem weghaalt; het hout breng je zoals bij elk gebouw. Eén per kamp. Op het bouwbord het icoon van de radio (er is geen eigen icoon).
  - **Wat het doet** (als het af is): er komen elke nacht mensen naar het vuur in plaats van om de nacht (`radiostation.elkeNachten` 1; zonder: `overlevenden.elkeNachten` 2), en de kans op een commandeur in zo'n groep is 15% in plaats van 5% (`radiostation.commandeurKans`; nog steeds pas vanaf nacht 5). Tik erop: een korte melding wat het doet.
  - **Handelaar:** komt op dag 3 en daarna om de 4 dagen (7, 11, ...): 20 seconden na het begin van de dag uit het bos, loopt (om muren heen) naar een vrije plek bij het vuur (liefst rechtsonder; niet in een tent of gebouw), en zet daar een bordje neer: "Handel volgt later". 30 seconden voor het eind van de dag loopt hij weer het bos in. Valt de nacht eerder, dan is hij meteen weg. Zombies en overlevenden laten hem met rust; hij botst nergens tegen. Een melding als hij komt; tik op hem: "Handel volgt later". Waarmee je handelt, beslist Mike later.
  - **Opslaan:** het radiostation zoals elk gebouw (met de radio en het schroot erin). De handelaar volgt uit de regels: midden op zijn dag geladen staat hij meteen bij het vuur. Alleen de dag waarop het testmenu hem stuurde, wordt bewaard (`handelaarDag`).
  - **Testmenu:** Kamp: "Bouw radiostation" (meteen af, gratis). Mensen: "Stuur een handelaar" (alleen overdag; hij komt meteen en blijft tot het eind van de dag).
  - **Meting** (testcomputer, verborgen paneel, ruwe meting): overdag met radiostation, taakgebouwen, ommuring en de handelaar 0,66 ms per beeld; 's nachts met 200 zombies 1,4 tot 1,7 ms.
  - **Tests:** `tests/radiostation-048.test.ts`.
- Versie 0.49.0: extra gebouwen (deel I van de nachtopdracht van 23 december 2026). Regels in `src/systemen/woning.ts` en `src/systemen/straat.ts` (los van het tekenen); getallen in `instellingen.woning`, `instellingen.straat`, `instellingen.steengroeve` en `instellingen.muurtoren`.
  - **Eigen woning** (groep Wonen): het kampniveau is nu je eigen huis naast het vuur (eerst was het kamp altijd niveau 1). Niveau 1 is alleen het vuur; 2 een bankje (8 hout), 3 een tent (12 hout, 4 lappen), 4 een houten hut (30 hout, 2 lappen), 5 een groot huis (50 hout, 4 lappen, 24 steen). Eén per kamp, 3 x 2 vakjes, vast, draaibaar; het midden hooguit 360 beeldpunten van het vuur. Elk niveau maakt de bouwgrens groter (576, 704, 832, 960, 1088) en geeft de melding "Je kamp is gegroeid!". Zombies verschijnen daardoor ook verder weg (bouwgrens plus 420).
  - **Verbeteren:** tik op je woning (of "Woning verbeteren" op het bouwbord): een bordje met nu, volgende, de prijs en "Verbeteren". Er komt een tekening van het volgende niveau over de oude woning; de oude blijft staan (en vast) tot alles erin zit en verdwijnt dan. Bouwers werken voor de ingang. Een woning die af is, kun je niet weghalen; een tekening wel. Zombies vallen hem niet aan (ook niet sinds 0.54.0: tenten en andere gebouwen dan wel). Game over: de woning is weg en het kamp weer niveau 1.
  - **Stenen toren** (groep Verdediging, of "Maak van steen" op het bord van een muurtoren): een houten muurtoren die af is, wordt van steen (12 steen). Hij blijft staan tot alle steen er ligt. Leven 300 (hout: 150), plek voor 2 (de held of bewakers; staat de held erop, dan nog 1 bewaker). Kapot: een lege tekening van een stenen toren (hout en steen weer nodig).
  - **Wegen** (groep Overig): trek je zoals een muur; 1 steen per stuk, 44 breed, met ronde kinderkopjes aan de uiteinden zodat stukken naadloos aansluiten. Binnen de bouwgrens, op land, niet over het vuur en niet bovenop een andere weg (kruisen mag; over een weg bouwen ook). Op een weg loopt iedereen 1,3 keer zo snel: de held, overlevenden (niet op de muur) en zombies. Dat staat in een rooster van 16 beeldpunten dat alleen opnieuw wordt gemaakt als er een weg bij komt of weggaat. Wegen gaan niet kapot.
  - **Steengroeve** (groep Opslag en werk): 2 x 2 vakjes met een strook voor de ingang, 14 hout en 2 lappen, alleen binnen 230 beeldpunten van een rots. De steenhouwer (in het aanstelbord, met bijlplekken zoals de houthakkershut) haalt een bijl, hakt steen uit rotsen binnen 320 beeldpunten van de groeve, draagt er 2 tegelijk en brengt ze naar een opslag met plek voor steen; zonder opslag legt hij ze bij de groeve (en wacht hij bij 6). Hij houdt zijn bijl en vecht ermee.
  - **Opslaan:** het niveau van de woning (`woningNiveau`), een tekening van het volgende niveau, wegen, stenen torens en torens die van steen worden. Een spel van vóór 0.49.0 heeft geen woning: niveau 1.
  - **Testmenu** (Kamp): "Torens van steen", "Bouw steengroeve" (bij de dichtstbijzijnde rots), "Kamp een niveau hoger", "Bouw een weg".
  - **Meting** (testcomputer, verborgen paneel, ruwe meting): overdag met woning, steengroeve, ommuring met stenen torens, een weg en 6 overlevenden 0,5 ms per beeld (ook op 2x). 's Nachts met 200 zombies ongeveer 1,8 ms gemiddeld (2x: 2,2), waarvan het meeste in het tekenen zit met af en toe een uitschieter; zonder de uitschieters ongeveer 1,0 ms. De nieuwe gebouwen maken geen verschil (gemeten met en zonder). Zuiniger 's nachts komt in versie 0.52.0.
  - **Tests:** `tests/deel-i-049.test.ts`.
- Versie 0.50.0: graven met de schep (deel B van de extra nachtopdracht van 23 december 2026). Regels in `src/systemen/graven.ts` (los van het tekenen); getallen in `instellingen.gracht` en `instellingen.tunnel`.
  - **Gracht** (groep Overig, "Alleen tijd"): trek je zoals een weg; stukken van ongeveer een vakje, 40 breed, met ronde koppen. Begin of eindig je vlak bij het water, dan loopt hij er een stukje in. Binnen de bouwgrens, op land, niet door een berg, niet over het vuur, een boom, een gebouw, een muur, een weg of een tunnel; kruisen en aansluiten op een andere gracht mag, een brug erover ook. Een bouwer met een schep graaft hem uit (6 seconden per stuk). Een droge gracht die af is: zombies lopen er 0,45 keer zo snel doorheen (ze klimmen erdoor; niet op een brug), de held en overlevenden lopen eromheen of over een brug, en in de routekaart kost een vakje gracht 14 extra (begaanbaar, maar duur). Zombies slaan grachten niet kapot.
  - **Kanaal:** een uitgegraven stuk gracht dat een rivier, meer of beek raakt, loopt vol; elk uitgegraven stuk dat daaraan vast zit, loopt mee vol. Een kanaal is hard zoals de rivier (niemand kan erdoor, alleen over een brug); de routekaart, het looprooster en wat bereikbaar is, worden opnieuw uitgerekend. Weghalen: het water is weg.
  - **Tunnel** (groep Overig, 4 hout per stuk, pas met de hakbijl): een rechte lijn door een smal stuk berg (48 tot 448 beeldpunten berg), met beide uiteinden op het land, geen water onderweg, en minstens één uiteinde binnen de bouwgrens (het andere mag aan de overkant liggen). Hij wordt in stukken van ongeveer een vakje gegraven (20 seconden per stuk, plus het hout voor de stutten), vanaf het uiteinde waar je bij kunt: een stuk diep in de berg kan pas als de stukken ervoor af zijn. Een stuk dat af is, is een gang van 56 breed: iedereen kan erdoor (zombies ook), kogels en zicht ook, maar niet door de berg ernaast.
  - **Bouwer met een schep:** een bouwer (werkplaats, op "Bouwen" of "Beide") die een stuk ziet dat gegraven moet worden, haalt eerst een schep uit de voorraad (kist of wapenkamer) als hij er geen heeft, en graaft dan (elke bouwer een eigen stuk; na repareren, vóór het halen van hout of lappen). Zonder schep graaft niemand. De schep gaat terug naar de voorraad als hij ander werk krijgt of sterft. De schep zelf is niet veranderd (zeldzaam, vanaf nacht 4, altijd wit).
  - **Opslaan:** hoe ver een gracht of tunnel uitgegraven is (`graaf`, `graafNodig`) en de schep van een bouwer (`uit.schep`). Een kanaal rekent het spel bij het laden zelf uit. Een stuk zonder graafgegevens (ouder spel): wat af was, is helemaal uitgegraven.
  - **Testmenu:** Spullen: "Geef schep". Kamp: "Bouw gracht" (onder het vuur), "Bouw kanaal" (naar het dichtstbijzijnde water) en "Bouw tunnel" (door het dichtstbijzijnde smalle stuk berg), meteen af.
  - **Tests:** `tests/graven-050.test.ts`.
- Versie 0.51.0: verdediging (deel C van de extra nachtopdracht van 23 december 2026). Getallen in `instellingen.munitiekist` en `instellingen.fakkel` (`boomGrijp`, `onderBoom`, `onderAfstand`).
  - **Munitiekist** (groep Verdediging, 4 hout, pas met de hakbijl en als er een muur, muurtoren of uitkijktoren is): een kleine kist (40 leven, 30 kogels) die je binnen 110 beeldpunten van een stuk muur (ook een poort of een tekening), een muurtoren of een uitkijktoren zet. Mensen lopen eroverheen; zombies botsen ertegen en slaan erop. Kapot: er blijft een lege tekening over en de kogels zijn weg (de opdracht). Weghalen: de kogels gaan terug naar de wapenkamer, of naar de held als er geen wapenkamer is (er verdwijnt niets). Tik erop: hoeveel kogels erin zitten.
  - **Aanvullen overdag:** een bouwer (werkplaats) vult een kist waar minstens 6 kogels bij kunnen, met kogels uit de dichtstbijzijnde wapenkamer (na repareren; elke bouwer een eigen kist). Krijgt hij ander werk terwijl hij kogels draagt, dan brengt hij ze terug naar de wapenkamer. Bewakers slapen overdag, dus overdag vult alleen een bouwer (eigen keuze; de opdracht noemde "een bouwer of bewaker").
  - **Bewakers 's nachts:** heeft een bewaker kogels nodig, dan gaat hij naar de dichtstbijzijnde kist met kogels als die dichterbij is dan een wapenkamer met kogels. Staat hij op de muur binnen 70 beeldpunten van een kist, dan pakt hij ze zonder naar beneden te gaan.
  - **Fakkel in een boom:** zet je een fakkel binnen 30 beeldpunten van een boom, dan springt hij in die boom (één per boom). Zo'n boom wordt niet omgehakt (niet door de held en niet door een houthakker). Het licht is een ring: de kruin houdt het midden donker, de grond eromheen is verlicht; het vlammetje piept aan de rand van de kruin uit. Verborgen: hooguit 3 kleine domme zombies (lopers en renners) gaan eronder staan (24 beeldpunten van de stam, verstopt onder de kruin, ze slaan niet); de rest loopt door. Alleen een kolos slaat hem eruit. Bij het laden: is de boom er niet meer, dan wordt het een gewone fakkel op de grond.
  - **Opslaan:** de kogels in een kist (`inhoud`), wat een bouwer voor een kist draagt (`kistKogels`) en of een fakkel in een boom hangt (`inBoom`). Een ouder spel zonder deze gegevens laadt gewoon.
  - **Testmenu** (Kamp): "Munitiekisten" (4 volle kisten langs de muur; zet eerst de ommuring als er geen muren zijn) en "Fakkels in bomen" (5 in de bomen het dichtst bij het kamp).
  - **Tests:** `tests/verdediging-051.test.ts`.
- Versie 0.52.0: zuiniger 's nachts (deel D van de extra nachtopdracht van 23 december 2026). Er ziet niets anders uit; het spel doet minder werk.
  - **Zombies ver buiten beeld** (meer dan `instellingen.zombies.verBuitenBeeld`, 300 beeldpunten, buiten het beeld) worden om het beeld bijgewerkt: de ene helft het ene beeld, de andere helft het volgende, met de tijd van twee beelden. Ze komen even ver en slaan even vaak. Een overgeslagen zombie houdt wat hij deed (slaan, onder een boom staan). Dichterbij en in beeld: elk beeld, zoals altijd.
  - **Een zombie is één plaatje** (geen houder met delen meer). Het oplichten bij een treffer is een los rondje dat met hem meegaat. Elke soort heeft een eigen laagje (lopers, renners, kolossen, de baas): gelijke plaatjes worden na elkaar getekend, dat scheelt tekenbeurten bij gemengde soorten. Rotsen idem per plaatje (eerst wisselden 4 plaatjes elkaar af: 23 tekenbeurten, nu 4).
  - **Geen ronde vormen die elk beeld opnieuw worden uitgerekend.** Een cirkel of ronde hoek in een Graphics rekent Phaser elk beeld opnieuw uit (honderd stukjes per boog, plus opruimwerk). Het knopje naast de voorraden kostte zo ongeveer 0,6 ms per beeld (meer dan alle 200 zombies samen); nu 0,03 ms. Het knopje, het verdeelbordje, de duim en de gloed van de tutorial, de kaartregels en het proviandbord zijn nu vaste plaatjes (`rondPlaatje` in `src/uiterlijk/iconen.ts`); de spijkers van de houten borden (ook het tutorialbord) zijn twaalfhoeken. Een vaste regel hierover staat in `docs/WERKAFSPRAKEN.md` (punt 8).
  - **Meting** (testcomputer, verborgen paneel, iPhone-scherm 390 x 844 met scherpte 3, ommuring rond het vuur, 200 zombies, oud en nieuw na elkaar onder dezelfde omstandigheden): zombies nog onderweg 1,08 -> 0,66 ms per beeld; bij de muur 1,57 -> 1,56 ms per beeld, waarvan het eigen rekenwerk 0,91 -> 0,77 ms (de rest is wachten op de grafische kaart, in het verborgen paneel); gemengde soorten 1,04 -> 0,71 ms rekenwerk; op 2x 0,98 -> 0,79 ms. Tekenbeurten per beeld 89 -> 71 (alleen lopers) en 109 -> 73 (gemengd). Ruim onder het doel van 2,0 ms en onder het budget van 2,5 ms. Geheugen: plaatjes 34,7 -> 35,5 MB (de meter in het spel zegt 40 MB), JavaScript na even rust 77 MB; grootste plaatje 1728 beeldpunten (iPhone-grens 4096).
  - **De pieken** van 75 tot 270 ms die bij het meten soms opdoken (ook in 0.50.0 en 0.51.0) komen van de meetmanier: duizenden beelden achter elkaar zonder dat de browser even rust krijgt. In gewoon tempo (een beeld per keer, de browser ertussen) gaven 3600 beelden geen enkele piek. Wel kost een kapot stuk muur één keer ongeveer 4 ms (de routekaart opnieuw; voor sluipers alleen als er sluipers zijn); op een telefoon een klein schokje van één beeld. Voor later: de routekaart over een paar beelden verdelen.
  - **Tests:** `tests/zuinig-052.test.ts`.
- Versie 0.53.0: de val (deel J van de nachtopdracht van 23 december 2026, "als er tijd over is"). Regels in `src/systemen/vallen.ts` (los van het tekenen); getallen in `instellingen.val`.
  - **Bouwen** (groep Overig, want Verdediging zit vol met 8; 4 hout, pas met de hakbijl): een kleine kuil van 34 x 34 beeldpunten, overal op de kaart te zetten zoals een gebouw (draaibaar). Een bouwer met een schep graaft hem uit (8 seconden); het hout is voor de spiesen. De held graaft niet (zoals bij grachten). Bij het plaatsen een korte melding: "Een bouwer met een schep graaft hem uit / Domme zombies lopen erin".
  - **Zombies:** komt het midden van een domme zombie (loper of renner) binnen 15 beeldpunten van het midden van de val, dan valt hij erin en is hij dood. Hij telt als verslagen (ervaring, verzameling, geluid), maar er blijft geen lichaam over: niets te looten. Verborgen: sluipers (slimme zombies van een afleiding) lopen eromheen; een kolos valt erin, zit 4 seconden vast (zonder schade) en klimt eruit; de baas loopt eroverheen. Vluchtende zombies (bij zonsopgang) letten niet op de val.
  - **Vol:** na 5 zombies is de val vol (je ziet de lijven erin liggen) en lopen de volgende eroverheen. Bij zonsopgang wordt een volle val een tekening: een bouwer met een schep maakt hem leeg (5 seconden) en zet nieuwe spiesen (weer 4 hout). Een val die nog niet vol is, blijft staan met wat erin ligt.
  - **Mensen:** de held en overlevenden lopen om een val heen (hij staat in het looprooster van de mensen, niet in de routekaart van de zombies). Een tekening houdt niemand tegen. Zombies slaan een val niet kapot (eigen keuze).
  - **Tik erop:** "Val: 3 van 5 zombies".
  - **Opslaan:** hoeveel zombies erin liggen (`inhoud`) en hoe ver hij uitgegraven is (`graaf`, `graafNodig`). Een ouder spel heeft geen vallen en laadt gewoon; een vreemd getal wordt netjes 0 tot 5.
  - **Testmenu** (Kamp): "Bouw vallen" (6 vallen in een ring rond het vuur, meteen af) en "Vallen vol" (overdag meteen leeg te maken, zoals na een nacht).
  - **Meting** (testcomputer, verborgen paneel, iPhone-scherm 390 x 844, ommuring rond het vuur, 200 zombies, oud en nieuw na elkaar onder dezelfde omstandigheden): 0.52.0 0,87 ms per beeld (rekenwerk 0,35 tot 0,39 ms); 0.53.0 met 6 volle vallen 0,86 tot 0,89 ms (rekenwerk 0,35 tot 0,42 ms); op 2x hetzelfde. Geen meetbaar verschil. Geheugen: één plaatje per aantal zombies in de val (160 x 160, 100 KB), hooguit 8: samen hooguit 0,8 MB. Plaatjes samen 35 MB.
  - **Tests:** `tests/val-053.test.ts`.
  - **Bestond al, niet aangepast:** een overlevende die net ergens vaststond (bijvoorbeeld bij de kist met de schep), loopt daarna nog even schuin opzij. Moet hij dan om het vuur of tenten heen naar zijn werk, dan geeft hij dat werk soms te snel op, voor de rest van de dag. Dat geldt voor elk werk, ook voor de val. Voor later: na vastzitten het schuin lopen stoppen zodra hij een nieuw doel krijgt.
- Versie 0.54.0: antwoorden van Mike op de vragen van 0.53.0 (opdracht van 24 december 2026, deel A).
  - **Zombies slaan ook andere gebouwen kapot** (besluit Mike), maar alleen als die op hun weg naar het vuur staan; ze gaan er niet gericht op af. Regels in `src/systemen/gebouwAanval.ts` (los van het tekenen). Op weg naar het vuur beslist een zombie één keer per gebouw: moet hij er meer dan `zombies.gebouwOpzij` (30 beeldpunten) voor uitwijken, dan slaat hij zich erdoorheen, anders loopt hij eromheen. Komt hij er niet langs (gebouwen naast elkaar), dan slaat hij ook. Schade per klap zoals op een muur. Geldt voor tent, houten hut, opslag, wapenkamer, omroepmast, radiostation, proviandhut, keuken en alle werkgebouwen. Wie achter iemand aan zit of naar een fakkel loopt, en een sluiper: altijd eromheen. Onder een uitkijktoren lopen ze door, zoals eerst.
  - **Nooit kapot** (eigen keuze): je eigen tent (besluit 15: die blijft altijd staan), je woning en de proviandkist.
  - **Kapot = weer een lege tekening op dezelfde plek**, zoals bij een muur, met een korte melding ("Kapotgeslagen: Werkplaats"). Wat erin lag gaat niet verloren: hout en steen op de grond, kogels, lappen en eten in een bundeltje, gereedschap en wapens naar de rest van de voorraad. Een omroepmast of radiostation houdt zijn radio en schroot (opnieuw opbouwen kost alleen hout). Een proviandhut of keuken wordt weer een kist op die plek (6 eten), met een tekening.
  - **Bewoners** van een kapotte tent verhuizen meteen als er ergens een slaapplek vrij is. Anders houden ze hun plek, staan ze op en vechten ze mee zoals bij het alarm (de dag erna werken ze langzamer) tot de tent er weer staat. Haal je de tekening weg, dan vertrekt wie nergens anders terecht kan.
  - **Werkers** van een kapot gebouw wachten ervoor tot het er weer staat; bouwers werken door.
  - **Routekaart:** gebouwen die kapot kunnen, staan niet meer op de kaart van de gewone zombies. Een gebouw dat erbij komt of kapotgaat, kost daardoor geen nieuwe berekening. De kaart van de sluipers is zoals eerst.
  - **Gemeten** (testkamp zonder muren en zonder overlevenden, één held bij het vuur die blijft schieten): nacht 3 geen gebouw kapot, nacht 5 twee tot vijf van de zeven, nacht 8 zes van de negen. Een muur eromheen telt dus meer dan eerst.
  - **De val:** een kolos verliest een kwart van zijn volle leven (`val.kolosSchade`) elke keer dat hij erin valt; haalt hij dat niet, dan blijft hij erin liggen en telt hij mee.
  - **Bouwbord:** past een groep niet in vier rijen, dan is het bord een rij hoger (het groeit naar beneden; de tabbladen blijven op hun plek). De val staat nu bij Verdediging, en de gracht ook (eigen keuze: zo staan alle dingen tegen zombies bij elkaar). De tunnel blijft bij Overig.
  - **Besluiten zonder code** (Mike): de schep blijft zeldzaam (0,8%, vanaf nacht 4), geen zekere schep: testers gebruiken "Geef schep". Oude opgeslagen spellen worden niet omgezet naar de nieuwe kaart.
  - **Opslaan:** kapotte tenten (`kapot`) met wie erin sliep, en een proviandkist op de plek van een kapotte hut of keuken (`verplaatst`). Een ouder spel laadt gewoon.
  - **Meting** (testcomputer op een snelle kern, scherpte 3 zoals een iPhone, 's nachts met 200 zombies): met een ommuring 2,1 tot 2,3 ms per beeld (waarvan 0,5 tot 0,6 ms spelregels), een kamp zonder muren met 20 gebouwen 2,3 tot 2,4 ms. 0.53.0 op dezelfde manier: 2,1 tot 2,2 en 2,3 tot 2,4. Plaatjes samen 56 MB, net als 0.53.0.
  - **Tests:** `tests/gebouwen-054.test.ts`; `tests/val-053.test.ts` en `tests/graven-050.test.ts` aangepast (kolos, bouwbord), en `tests/deel-a-0241.test.ts` (het gebouw waar de zombie achter vastzit, is nu je woning: die gaat nooit kapot).
- Versie 0.55.0: de open fouten uit NOG-NIET-AF (opdracht van 24 december 2026, deel B).
  - **Overlevenden geven werk alleen op als ze er echt niet kunnen komen.** Eerst mat het spel recht op het doel af (wie om een huis heen liep, leek vast te zitten), en wie opgaf, deed dat werk de hele dag niet meer. Nu (regels in `src/systemen/onderweg.ts`, los van het tekenen) telt of de weg die nog over is korter wordt. Komt iemand 1,5 seconde niet vooruit, dan volgt een nieuwe route, tot 3 keer; pas daarna geeft hij dit werk op, en na 20, 40 en dan steeds 80 seconden probeert hij het opnieuw. Is er helemaal geen weg (de rivier zonder brug), dan kiest hij dat werk niet en kijkt hij elke 8 seconden of er een weg is. Getallen in `instellingen.taken`.
  - **Looprooster** (`src/systemen/looprooster.ts`, eerst een deel van `Muurloop.ts`): naast vrij en dicht nu ook krappe vakjes (vlak langs een tent of muur): die gebruikt iemand alleen als er geen andere weg is. Gebieden (`gebieden.ts`) laten meteen zien of twee plekken met elkaar verbonden zijn. Hooguit 3 mensen zoeken in één beeld een route.
  - **Getest** met vier kampindelingen (gebouwen dicht bij het vuur, tenten in een rij, werk achter het vuur, een ommuring met poort) en 10 en 20 overlevenden: eerst in 80 seconden per kamp samen 779 keer opgegeven, waarvan 94 keer terwijl er wel een weg was; nu 207 keer, en nooit terwijl er een weg was (het waren twee houthakkers met hun hut aan de overkant van de rivier, zonder brug).
  - **De routekaart van de zombies** wordt na een verandering verdeeld over een paar beelden uitgerekend (`stroming.perBeeld` vakjes per beeld, klaar in een tiende tot een vijfde seconde), op een tweede blad; intussen lopen ze door op hun oude route. Na een brug, kanaal of tunnel wordt alleen dat stukje land opnieuw bekeken (`landraster.ts`). Het beeld waarin een muur kapotgaat ('s nachts, 200 zombies, snelle kern): van 10,2 naar 1,9 ms, en met een 4 keer tragere processor van 21,3 naar 5,0 ms. Een nieuwe brug: van 42,5 naar 5,8 ms (4 keer trager: 106,8 naar 20,4).
  - **De cirkel van een uitkijktoren** is één plaatje (`cirkelPlaatje` in `iconen.ts`: een kwart, vier keer gespiegeld), één keer getekend per tik en weer weg als hij vervaagd is. Ruim 2 MB, alleen zolang je hem ziet.
  - **Munitiekist:** een bewaker vult tussen 18:00 en 22:00, na het eten, de munitiekisten bij uit de wapenkamer (de dichtstbijzijnde eerst), tot er geen meer is waar 6 of meer kogels bij kunnen. Heeft hij om 22:00 nog kogels in zijn handen, dan gaan die terug. Bouwers doen het overdag, zoals eerst. Voor een kist waar niemand bij kan komen, worden geen kogels gehaald.
  - **Het bordje van de handelaar** wisselt meteen mee met de taal.
  - **Tests hangen niet meer af van hoe druk de computer is.** Elke test begint met hetzelfde toeval (`tests/opzet.ts`; met ZAAD=2, 3, ... probeer je ander toeval), bewegingen lopen mee met de beelden van de test in plaats van met de echte klok (`tests/spel.ts`), er zijn geen eigen, krappe tijdslimieten meer, en er draaien hooguit half zoveel testbestanden tegelijk als er rekenkernen zijn (`vitest.config.ts`), zodat het geheugen niet vol raakt. De hele reeks duurt nu ruim 3 minuten (eerst 5).
  - **Tests:** `looprooster-055`, `onderweg-055`, `lopen-055`, `kampen-055a` en `-b`, `routekaart-055`, `avond-055`.
- Versie 0.56.0: telefoon-check en zuiniger (opdracht van 24 december 2026, deel C en D).
  - **Telefoon-check** (`npm run telefoon`, `scripts/telefoon-check.mjs`: een eigen testbrowser met iPhone-scherm 390 x 844, scherpte 3, processor 4 keer trager; oud en nieuw naast elkaar, met hetzelfde toeval, om de beurt). Gemiddelde rekentijd per beeld, 0.55.0 en 0.56.0: overdag in het kamp 5,5 → 4,8, over de kaart lopen 7,6 → 5,3, op 2x 6,0 → 4,4, bouwstand 8,9 → 7,1, nacht met 200 zombies 10,0 → 8,7, op 2x 10,5 → 9,8 ms. Op de snelle kern zonder vertragen: lopen 1,28 → 0,87, bouwstand 1,87 → 1,35, nacht 1,74 → 1,48 ms (budget 2,5). In echte tijd haalt het 60 beelden per seconde, ook 's nachts en op 2x. Plaatjes samen 74 MB (grens 120).
  - **Landschap schilderen** (`landschapVerf.ts`): bijna drie keer zo snel (`Penseel` rekent per rij, en slaat stukken over waar niets te schilderen valt). Alle 513 stukken van de kaart zijn beeldpunt voor beeldpunt gelijk aan vroeger. Daardoor mag het schilderen per beeld minder tijd kosten (`landschap.verfMs` 1,2 en `verfHaastMs` 4) en is het toch eerder af.
  - **Alleen tekenen wat in beeld is** (`inBeeld.ts`): losse plaatjes ver buiten beeld gaan niet meer naar de grafische chip. Vergeleken op 18 plekken, dag en nacht: precies hetzelfde beeld, met een kwart tot bijna twee derde minder dingen getekend.
  - **Zombies** (`Zombies.ts`, `vastVlak.ts`, `gebouwAanval.ts`, `Rotsen.ts`): het bijwerken staat nu in kleine functies per zombie. De ene lange functie viel in de browser steeds terug op trage code (ruim 30 keer per seconde; nu bijna nooit meer). "Staat dit gebouw in de weg" rekent zonder nieuwe lijstjes. De regels zijn precies hetzelfde: drie drukke nachten met hetzelfde toeval nagespeeld met de oude en de nieuwe code, en elke zombie stond op elk moment op precies dezelfde plek.
  - **Bekeken en zo gelaten:** de nachtlaag (kost bijna niets), het sorteren van de zombies, de borden en knoppen.
  - **Handel:** alleen een voorstel, in `docs/HANDEL.md` (geen code). Mike kiest later.
  - **Tests:** `tests/zuinig-056.test.ts` (de snellere rekenregels tegen de oude, en alleen plaatjes buiten beeld vallen af).
- Versie 0.57.0: de telefoon werd heet en de batterij liep snel leeg (testnotities van 26 december 2026, deel A).
  - **Waar het vandaan kwam:** niet van het rekenen, maar van de grafische chip. Die beschilderde elk beeld het hele scherm 6 tot 7 keer (gras, waas, plukjes, geschilderde stukken, struiken, bomen, een gloed over alles, 's nachts een donker vel in acht rondes), met 3 beeldpunten per schermpunt en 60 beelden per seconde: ruim 1000 miljoen beeldpunten per seconde. Bij het lopen kwam daar het schilderen van nieuwe stukken landschap bij.
  - **De grond is één laag** (`src/uiterlijk/grondvel.ts`): gras, waas, plukjes, geschilderde stukken en struiken worden samen op één vel getekend dat iets groter is dan het scherm. Dat vel schuift mee, en pas bij de rand komt er een nieuw. Scheelt ongeveer 3 van de 6 lagen.
  - **Het daglicht zonder laag** (`daglicht.ts`): de warme gloed overdag wordt er bij het tekenen meteen bij opgeteld. Scheelt 1 laag. **Het donkere vel** 's nachts gaat in één ronde in plaats van acht, hooguit 30 keer per seconde.
  - **"Batterij sparen"** (`batterij.ts`, knop op het pauzebord, onthouden op het toestel, op een telefoon standaard aan): 30 beelden per seconde in plaats van 60 en scherpte 2. Uit: 60 beelden en scherpte 2,5 (eerst 3; dat verschil zie je niet, en het scheelt bijna een derde). Het spel speelt hetzelfde: de regels lopen in vaste, korte stappen en de camera loopt even snel mee.
  - **Vooruit schilderen** als je stilstaat (640 beeldpunten rond het beeld), zodat er tijdens het lopen meestal niets te schilderen is.
  - **Minder geheugen in de grafische chip:** Phaser hield ongeveer 120 reservevellen klaar voor effecten die we niet gebruiken, op een iPhone samen ruim 600 MB. Die zijn weg (19 MB over, vooral het grondvel).
  - **Bomen schoven over elkaar:** welke kruin boven lag, wisselde steeds als de camera een vakje opschoof, en de kaart lag tussen twee beeldpunten in (dat trilde). Nu heeft elke boom een vaste plek in de volgorde (`Bos.ts`; op dezelfde wandeling eerst 497 wissels, nu 0) en ligt de kaart altijd op hele beeldpunten (`heleBeeldpunten.ts`).
  - **Gemeten** (`npm run telefoon`, vol kamp, per seconde, 0.56.0 en 0.57.0 met "Batterij sparen" aan): overdag 1061 → 70 miljoen beeldpunten en 280 → 117 ms rekenwerk, lopen 1025 → 74 en 351 → 160, nacht met 200 zombies 1037 → 105 en 401 → 193. Met "Batterij sparen" uit: overdag 220 tot 256 miljoen, 's nachts ongeveer 420 tot 440. Plaatjes samen 74 MB (gelijk).
  - **Warmtebudget** in de werkafspraken (punt 8) en in `instellingen.warmte`; `npm run telefoon` telt nu ook wat de grafische chip schildert en zegt of het binnen het budget blijft.
  - **Tests:** `tests/zuinig-057.test.ts`.
- Versie 0.58.0: dragen, opslag en steen (testnotities van 26 december 2026, deel B).
  - **Rug en buit apart** (`draagruimte.ts`): op de rug stammen en steen (`ervaring.dragen`: 2, en 1 meer per niveau "Meer dragen"), daarnaast 4 plekken voor buit (eten, lappen, schroot; `draagruimte.held`). Een rugtas geeft bij allebei plekken erbij. Eerst deelden ze samen 2 plekken: één lap kostte al een stam, en "Meer dragen" leek dan niets te doen.
  - **Stammen gaan samen:** is het balkje vol, dan pakt de held alles wat vlakbij ligt (`dragen.samenBereik`), zoveel als hij kan dragen. Hout en steen niet door elkaar.
  - **Opslag** (`opslagInhoud.ts`): elke soort zijn eigen maximum per opslag (`opslag.max`: hout 50, steen 60, lappen 100, schroot 50). Loopt de held erlangs, dan gaat alles wat hij draagt er in één keer in, dag en nacht. Hij houdt wat een tekening vlak bij hem nodig heeft, en hout als het vuur dat kan gebruiken. Eruit halen alleen met een tik op de opslag ("Pak hout", "Pak steen", "Pak lappen", "Pak schroot"); wat hij pakt, gaat er niet meteen weer in (pas als hij 2 seconden weg is geweest). Is een soort vol, dan hoort hij dat één keer. Repareren met spullen uit de opslag blijft.
  - **Waarom steen er bij Mike niet in ging:** lag er ergens in de looprichting een bouwtekening (tot 700 beeldpunten ver), dan legde de held niets neer, ook geen steen, ook niet als hij daarna bleef staan. Dat is weg.
  - **Houweel** (`uitrusting.ts`): een vast vakje op het bord Uitrusting, zoals de hamer; geen wapen. Staat de held stil bij een rots en is er geen zombie vlakbij, dan pakt hij het zelf. Buit met dezelfde kans als de hamer, in vijf kleuren (beter = sneller); het eerste lichaam vanaf dag 3 heeft er zeker een. Zonder houweel hoort hij kort dat hij er een nodig heeft. Een steenhouwer haalt er een uit de voorraad, zoals een houthakker een bijl.
  - **Rotsen raken op** (`steenregels.ts`, `steen.perRots` 20): een rots wordt steeds kleiner en is na 20 blokken weg. Hij groeit niet terug; je kunt er dan lopen en bouwen.
  - **Geen bundeltje meer** op de rug (held en overlevenden). De tellers bovenin tonen groot wat er in het kamp ligt en klein, met een plus, wat de held bij zich heeft. Steen en schroot staan er vanzelf bij zolang hij ze draagt.
  - **Oude spellen** laden gewoon: lappen die hij meenam tellen mee, en een steenhouwer met een hakbijl krijgt een houweel van dezelfde kleur. (Hoeveel er al uit een rots kwam, werd niet bewaard: alle rotsen zijn dan nog heel.)
  - **Tests:** `tests/dragen-058.test.ts`; aangepast: draagruimte, voorraad, steen, uitrusting en de steengroeve.
- Versie 0.19.1 (deel E): Engelse vertaling. Alle teksten staan nu ook in `src/teksten/en.ts` (lappen = Rags); de code haalt ze uit `src/teksten/taal.ts`. Op het pauzebord de knop "Taal: Nederlands / Language: English", onthouden op het toestel, Nederlands is standaard. Wisselen kan midden in het spel: niets begint opnieuw, alles wat op het scherm staat wordt meteen omgezet. Een nieuwe tekst zet je in beide bestanden.
- Versie 0.19.1 (deel D): zuiniger tekenen. De held (lijf, mes, bijl, vuurflits, zwaaispoor), de lichamen, het hongerteken en de levens- en lootbalkjes zijn vaste plaatjes (één keer gemaakt) in plaats van Graphics die elk beeld opnieuw werden opgebouwd. Balkjes werken alleen bij als ze zichtbaar veranderen. Er ziet niets anders uit.
- Versie 0.19.1 (deel C): automatische tests (`npm run test`, Vitest, het echte spel zonder scherm, map `tests/`).
- Versie 0.19.1 (deel A): meer muurfakkels: `fakkel.muurAfstand` is nu in beeldpunten, 230 (eerst 3,5 trapafstanden, ongeveer 900). De testring van 23 stukken krijgt er 6.
- Versie 0.19.0: fakkels. Losse fakkels (bord Bouwen, 1 hout en 1 lap) en fakkels die het spel zelf op muren zet; 's nachts licht; verborgen: licht lokt domme zombies (losse fakkels slaan ze kapot). Elk stuk muur kost nu ook 1 lap.
- Versie 0.18.2: bouwstand verbeterd: twee vingers is altijd draaien; bij muren schuift het beeld niet mee aan de rand; de tekening van een gebouw blijft staan als je het beeld schuift; bij het begin van de nacht een vraag "Plaatsen" of "Weggooien"; "Terug" na "Direct bouwen" laat geen stammen achter; geen pijl naar overlevenden bij het vuur.
- Versie 0.18.1: de poort (K13): twee stukken muur worden een dubbele deur, overdag open en 's nachts dicht, zombies slaan hem kapot; overlevenden lopen om muren heen door een open poort; de ommuring van het testmenu heeft een poort; de wapenkamer is vast met een vrije strook voor de ingang.
- Versie 0.18.0: aanpassingen na de test van 0.15.1 tot en met 0.17.0: knoppen zonder icoon, niet schieten tijdens looten, overlevenden komen om de paar nachten naar het vuur (wachten, vertrekken, wegrennen), het vuur is vast, testmenu "Direct bouwen", hakbijl op dag 3, de wapenkamer, muren zonder ronde palen (naden in bochten, vierkante palen op hoeken), overlevenden lopen mee over de muur en zijn zelf te sturen, gebouwen soepel plaatsen.
- Versie 0.17.0: B8 samen de nacht door: overlevenden verdedigen 's nachts het kamp (op de muur of bij hun tent), schieten met kogels uit de gezamenlijke voorraad, halen nieuwe bij het vuur, hebben eigen leven en kunnen sterven; testknop "+2 overlevenden".
- Versie 0.16.0: muren om op te lopen: dikker (30 breed, 8 hout en 120 leven per stuk), trappen die het spel zelf aan de binnenkant zet, op de muur lopen en vanaf de muur schieten; kogels en zicht gaan niet door muren; testknop "Ommuring rond het vuur".
- Versie 0.15.1: de icoontjes van de eigenaar ingebouwd (vakjes bovenin, bouwbord, mes en hakbijl, vondst, pauze, Held, geluid, muziek, Level up); de eigen voorraad blikjes van de held.
- Versie 0.15.0: nieuwe icoontjes (geschilderd, grauw; steen alvast); 's nachts looten; de proviand (kist bij het vuur, later een proviandhut van hout) waar het eten in gaat; tenten alleen om te slapen; hongerbalk voor de held en de overlevenden, met een overzicht bij de proviand.
- Versie 0.14.0: B7 overlevenden rekruteren (verschijnen aan de bosrand, pijl, balkje, naar hun tent, eten en honger tot de middag); gebouwen vrij draaien met twee vingers (los van zoomen); nieuwe icoontjes bovenin; zacht lootgeluid (CC0); rekentijd weer zo laag als in 0.10.0.
- Versie 0.11.0: B4 honger van de held; tent is vast, herkenbaar blikje, beeld verschuiven in alle bouwstanden, tellers in één rij met hout, muren zonder lengtegrens, T-splitsing, bouwen van de uiteinden naar het midden.
- Versie 0.10.1: haalbaarheidstest (losse testscène via het testmenu, drie standen, meter en samenvatting na 60 seconden).
- Versie 0.10.0: B3 (eigen tent naast het vuur, eten looten, dragen en in de tent leggen, één keer per dag eten, eten-teller, testmenu "+3 eten"); reparaties: geen woord voor de zeldzaamheid bij een vondst, blauwer "zeldzaam", gebouwen overal op de kaart (alleen muren binnen de bouwgrens), knoppen in de bouwstand "Terug", "Ongedaan" en "Plaats".
- Versie 0.3.1: één vakje met een openklappende rij, de bijl bij het eerste lichaam, "−" in het bord Held, "Level up!", een passend testmenu en een meetblok voor de wazige bovenkant.
- Het versienummer staat in `package.json` (veld `version`). Het spel leest het daar bij het bouwen uit.
- Op het pauzebord staat de versie met de datum van de bouw, bijvoorbeeld "v0.2.0 · 17 dec".
- **Nieuwe versie online:** het spel laadt die niet vanzelf, want dat zet je terug naar nacht 1. Overdag of in de pauze verschijnt een klein houten bordje "Nieuwe versie beschikbaar" met "Nu laden" en "Later". Nooit tijdens de nacht. Na "Later" komt het bordje pas de volgende dag terug.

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

_Na de koerswijziging: alles over munten, kopen en upgrades hieronder vervalt. De nieuwe balans staat in 3.7. Zombies per nacht, leven, snelheid en nachtduur blijven gelden._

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
| Blauwdruk | `#5E8FB8` | Bouwtekeningen (doorschijnend) en de bouwgrens tijdens het bouwen (sinds 0.8.0) |
| Wit | `#F4F1E8` | Zeldzaamheid "gewoon" (sinds 0.9.0) |
| Bladgroen | `#6DBA4F` | Zeldzaamheid "ongewoon" (sinds 0.9.0) |
| Paars | `#9B5FC0` | Zeldzaamheid "episch" (sinds 0.9.0) |
| Helderblauw | `#2F6FE8` | Zeldzaamheid "zeldzaam" (sinds 0.10.0; blauwdruk leek te veel op wit) |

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
   ├─ stijlcontrole            controleert palet en emoji
   └─ telefoon-check           meet de rekentijd per beeld op een nagebootste iPhone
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
7. **Munten** (vervallen door de koerswijziging, zie hoofdstuk 3). 's Nachts vliegen munten binnen bereik naar de held. Munten die blijven liggen, gaan bij zonsopgang vanzelf naar de teller. Overdag hoeft de held niets op te rapen.

### Aanvullingen op het stappenplan

8. **Pauze** (stap 8): een pauzeknop. Het spel pauzeert ook vanzelf als de speler naar een andere app gaat.
9. **Einde van de nacht** (stap 7, aangepast in 0.4.0): een nacht duurt een vaste tijd en eindigt als die om is, ook als er nog zombies leven. Bij zonsopgang vluchten die naar de rand van de kaart en verdwijnen; ze vallen dan niet meer aan en laten geen lichaam of buit achter. Het bord "De zon komt op" toont hoeveel er gevlucht zijn. (Vervalt: "pas als de tijd om is én alle zombies dood zijn".)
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
13. **Lichamen bij het begin van de nacht** (0.6.0): lichamen die bij het begin van de nacht nog niet (helemaal) geloot zijn, verdwijnen met hun buit, ook met de kogels die de held niet kon dragen. Dat is pech voor de speler; er gaat niets naar de opslag.
14. **Bouwen met hout (0.8.0), vastgelegde keuzes:**
    - Een stuk muur is één vakje lang: 5 hout en 75 leven (de helft van de balans "10 hout en 150 leven per 2 vakjes").
    - De opslag is een laag hekje van 2 × 2 vakjes, 6 hout, inhoud 50 hout (sinds 0.8.1). Je loopt eroverheen; zombies vallen hem niet aan. Er is één opslag. De stammen liggen erin in 5 nette stapels van 2 lagen van 5: zo zie je precies hoeveel erin ligt.
    - Hout naar een bouwtekening gaat altijd voor. Kom je met hout bij de opslag, dan legt de held het erin, behalve als hij die kant op loopt naar een bouwtekening die nog hout nodig heeft (binnen 45 graden en 700 beeldpunten): dan loopt hij door. Ophalen uit de opslag: stilstaan, balkje (1,2 seconde per stam). Wat hij bij aankomst niet in de opslag legde, legt hij er pas weer in als hij opnieuw aankomt.
    - Pas als een stuk muur helemaal af is, houdt het iemand tegen. Zombies blijven ervoor staan en slaan erop; een kapot stuk wordt weer een lege blauwe tekening (herstellen komt in K11).
    - Een tekening weghalen geeft het hout dat er al lag terug; een af bouwwerk afbreken (bordje "Afbreken?") geeft de helft terug, plus wat in de opslag lag. Het hout ligt als stammen op de grond.
    - Geen kruisende muren. (Een gesloten ring mag sinds 0.12.0, op verzoek: wie zichzelf opsluit, haalt overdag een stuk weg met "Weghalen".) Tussen een muur en het vuur blijft altijd ruimte, zodat de held er langs kan.
    - Vloeiende muren (0.8.1): de muur volgt je duim en wordt in gelijke stukken verdeeld (elk stuk ongeveer een vakje: 5 hout, 75 leven). Hooguit 12 stukken per keer. Een muur mag een andere muur (of zichzelf) niet raken of kruisen; alleen precies aansluiten op een uiteinde mag. Een kleine lus wordt gladgestreken; tussen twee stukken knikt een muur hooguit 40 graden.
    - Niet bouwen op bomen, het vuur of andere bouwwerken. Op de plek van een bouwwerk groeit geen boom terug.
    - 's Nachts geen bouwstand; de tekeningen blijven staan. Bij game over verdwijnt alles.
    - Kleur: de bouwtekening is blauw; daarvoor is de paletkleur Blauwdruk erbij gekomen.

15. **Het nieuwe begin van het spel (december 2026).** Het stappenplan staat in 3.0 (B-stappen).
    - Je begint met het kampvuur en een eigen tentje: geen hakbijl en geen hout.
    - Dag 1: eten looten. Dag 2: lappen looten. Dag 3: meer lappen, een tent maken. Dag 4: 2 overlevenden rekruteren (ze slapen samen in de nieuwe tent). Dag 5: met z'n drieën; overdag vind je de hakbijl. Versla je te weinig zombies, dan duurt het langer.
    - **Lappen** (Engels: Rags) loot je van zombies; daar maak je tenten van. Een tent is een slaapplek voor overlevenden.
    - **Eten** loot je van zombies (blikjes) en later pluk je bessen. Iedereen, ook de held, eet ongeveer 1 keer per dag. ~~Eten bewaar je in tenten (ongeveer 2 per tent, ook de eigen tent).~~ **Sinds 0.15.0:** eten bewaar je in de **proviand** (zie hieronder); tenten zijn alleen om te slapen. Geen eten: vanaf het moment dat de hongerbalk leeg is zakt het leven langzaam; na ongeveer een dag is een overlevende dood. 's Ochtends snel eten geven kan hem nog redden.
    - **Proviand (0.15.0):** het spel begint met een kleine, gratis proviandkist bij het vuur (6 eten). Later bouw je met hout (als je de hakbijl hebt) een proviandhut met meer ruimte (20 eten); als die af is, verhuist het eten erheen en verdwijnt de kist. Er is altijd precies één proviand. **Eigen voorraad van de held (0.15.1):** de held houdt zelf hooguit 2 blikjes op zak en eet daaruit als hij honger heeft, zodat hij niet elke ochtend naar de proviand hoeft. Nieuwe buit vult eerst zijn eigen 2 aan; wat over is, neemt hij mee en gaat vanzelf in de proviand als hij erlangs loopt. Loopt hij langs de proviand met minder dan 2, dan pakt hij er vanzelf bij (als er genoeg ligt). Heeft hij niets bij zich, honger, en staat hij bij de proviand, dan eet hij daaruit. Elke ochtend lopen de overlevenden naar de proviand, eten daar en gaan terug naar hun tent. De proviand is vast (je loopt eromheen), heeft een vrije strook bij de ingang en kan in elke hoek staan. Bij game over blijft de kist (leeg) bij het vuur, zoals je eigen tent. Tik op de proviand: een kort overzicht van iedereen met zijn hongerbalk en hoeveel eten er nog is.
    - **Hongerbalk (0.15.0):** honger is geen aan/uit meer, maar een balk. Na het eten is hij vol; in ongeveer een dag en een nacht (`honger.balkSeconden`, 420 seconden) zakt hij leeg. Leeg = honger, met de gevolgen van hierboven: de held wordt geleidelijk zwakker en langzamer (sterft niet), een overlevende sterft na `honger.sterfSeconden` (450 seconden: wie een ochtend overslaat, haalt net de ochtend erna). Bij de held staat een klein balkje onder zijn levensbalk, bij overlevenden boven hun hoofd, maar alleen als de balk onder de helft is. Op het bord "Held" staat hij altijd.
    - Veel mensen rekruteren mag niet vanzelf lonen: hoe meer zombies je verslaat, hoe meer eten, hoe meer mensen je kunt voeden. Eten is een uitdaging, maar niet de hoofdzaak.
    - **Slaaphut:** eerst een tent, later te upgraden naar een houten hut; later (met hout) kun je ook direct een hut plaatsen. Gebouwen hebben een basismodel en passen zich aan de omgeving aan.
    - **Hakken** duurt langer (anders te veel hout). Testmenu: direct hakken.
    - **Gevonden voorwerpen:** naast de melding verschijnt het plaatje groot in beeld, met een gloed in de kleur van de zeldzaamheid: wit (gewoon), groen, blauw, paars, oranje (5 niveaus). De eerste hakbijl heeft een witte gloed.
    - De zwevende tekst "+10 XP" bij dode zombies verdwijnt; het XP-balkje en "Level up!" blijven.
    - **Antwoorden op de open vragen (december 2026):**
      1. De hakbijl zit in het eerste lichaam dat je op dag 5 loot.
      2. Een held met honger sterft niet aan honger, maar wordt zwak (minder leven en langzamer) tot hij eet. Overlevenden kunnen wel van honger sterven.
      3. Overlevenden schieten met de gezamenlijke kogelvoorraad, maar moeten zelf naar de wapenkamer om hun eigen voorraad aan te vullen. Kogelriemen (buit) laten ze meer dragen. De speler kan een overlevende opdracht geven om kogels te halen; een commander kan dat automatisch doen. De wapenkamer-onderdelen die nog niet gebouwd worden, staan bij "Ideeën voor later" (Wapenkamer en munitie).
      4. Er komt één overlevende per vrije slaapplek (een tent heeft 2 plekken).
      5. Er komen twee paletkleuren bij, wit en groen, voor de 5 zeldzaamheden: gewoon (wit), ongewoon (groen), zeldzaam (blauw), episch (paars), legendarisch (oranje).
      6. De held-verbetering "Dragen" is verborgen tot je de hakbijl hebt.
      7. De eigen tent blijft staan bij game over.
      8. Eten dat niet meer past, blijft in het lichaam liggen (net als kogels) en verdwijnt bij het begin van de nacht.
    - **Gebouwd in 0.9.0 (B1 en B2), vastgelegde keuzes:**
      - "Dag 5" is de dag na nacht 5. De hakbijl zit in het eerste lichaam dat je dan (of later) loot.
      - De vijf zeldzaamheden heten gewoon (wit), ongewoon (groen), zeldzaam (blauw), episch (paars) en legendarisch (oranje). Pistool, mes en hakbijl zijn gewoon.
      - Een vondst staat ongeveer 2,6 seconden groot in beeld; tik je op het plaatje, dan gaat het meteen. Daarna schuift het naar het vakje onderin. De joystick werkt naast het plaatje gewoon door.
      - De nacht is donkerder: `dagNacht.nachtDonker` 0,93 (eerst 0,8).
    - **Gebouwd in 0.10.0 (B3 en reparaties), vastgelegde keuzes:**
      - Bij een vondst staat alleen nog de naam van het voorwerp; de zeldzaamheid zie je alleen aan de kleur van de gloed. "Zeldzaam" is helderblauw (nieuwe paletkleur); blauwdruk blijft voor bouwtekeningen.
      - Gebouwen (de opslag, straks de tent) mogen overal op de kaart, niet alleen binnen de bouwgrens; alleen muren blijven binnen de bouwgrens. Sleep je een gebouw naar de rand van het scherm, dan schuift het beeld mee. Bij een gebouw is de bouwgrens niet zichtbaar.
      - Knoppen in de bouwstand, overal dezelfde namen: links "Terug" (annuleren: niets van deze keer blijft staan), rechts "Plaats" (bevestigen, de bouwstand gaat dicht). Bij muren zit daartussen "Ongedaan" (alleen de laatste muur weg; de bouwstand blijft open). Bij "Weghalen" alleen "Klaar", want weghalen gebeurt meteen bij het tikken.
      - De eigen tent staat links van het vuur (84 x 62 beeldpunten). Er passen 2 eten in; de blikjes staan zichtbaar vóór de ingang. Niemand kan de tent weghalen en er kan niets op gebouwd worden. Held en zombies lopen er voorlopig overheen (zombies vallen hem niet aan).
      - Eten zit in 40% van de lichamen in nacht 1, daarna in 30%. De held draagt hooguit 3 eten; wat niet past blijft in het lichaam en verdwijnt bij het begin van de nacht. Je ziet het eten niet op de held; de eten-teller telt alles (tenten en handen).
      - Eten: overdag eet de held één keer uit een tent, zodra daar eten ligt (dus ook later op de dag, als hij net eten heeft gebracht). Hij eet niet uit zijn handen: eten moet eerst in een tent. Is de dag om zonder eten, dan verschijnt "Vandaag niets gegeten"; de gevolgen (honger) komen in B4.
      - De eten-teller staat rechts onder de kogels en munten, op de regel van de dagklok.
    - **Besluiten 0.18.0 (eigenaar):**
      - Overlevenden komen naar het vuur (vervangt "op dag 4 één per vrije slaapplek aan de bosrand"): om de paar nachten komen er 's ochtends 2 vanuit het bos naar het kampvuur lopen, de eerste keer op dag 4. Met een vrije slaapplek rekruteer je ze bij het vuur (stilstaan, balkje). Zonder plek gaan ze bij het vuur zitten wachten, hooguit 4; ze eten niet mee en vechten niet mee; na 3 dagen zonder plek vertrekken ze. Worden ze aangevallen, dan rennen ze weg en komen ze niet terug.
      - De hakbijl komt op dag 3 (was dag 5).
      - De wapenkamer: te bouwen met de hakbijl, 20 hout, één per kamp. De held draagt hooguit 100 kogels; de rest legt hij vanzelf in de wapenkamer, en hij vult vanzelf aan als hij erlangs loopt. Overlevenden vullen alleen nog in de wapenkamer aan, nooit uit de voorraad van de held. Zonder wapenkamer krijgen ze 12 kogels per nacht en kunnen ze niet aanvullen.
      - Op de muur lopen overlevenden vanzelf naar onrust (niet ver van hun post) en terug; of de speler stuurt er een (tik op hem, tik op de muur) en dan blijft hij daar tot de ochtend.
    - **Gebouwd in 0.19.0 (fakkels), vastgelegde keuzes:**
      - Losse fakkel: een klein gebouw op het bord "Bouwen" (met de hakbijl), overal op de kaart, niet op bomen, het vuur of bouwwerken. Kosten `fakkel.hout` 1 en `fakkel.lappen` 1: de held brengt ze zoals bij andere tekeningen. Hij brandt altijd (overdag een vlammetje met een kleine gloed, 's nachts een lichtcirkel van `fakkel.licht` 130; het vuur 300). Een losse fakkel is niet vast: je loopt eroverheen. Leven `fakkel.leven` 30 (drie klappen). Kapot is weg, zonder hout terug.
      - Muurfakkels: het spel zet ze zelf bij elke getrokken muur, om de `fakkel.muurAfstand` 3,5 trapafstanden (minstens één), liefst op een stuk zonder trap. Ze branden alleen op een stuk dat af is en niet op een poort. Zombies slaan ze niet apart kapot; gaat het stuk kapot, dan is de fakkel weg. Bouw je dat stuk opnieuw (weer hout en een lap), dan brandt hij weer: anders verdwijnen alle muurfakkels op den duur en kun je ze nergens terugzetten.
      - Elk stuk muur (ook een poortdeur) kost `muur.lappenPerStuk` 1 lap naast het hout. Het stuk blijft blauw tot hout én lap er zijn. Bij je duim staat "40 hout, 5 lappen". Een tekening weghalen geeft de lappen die er al lagen terug.
      - Verborgen (nergens uitgelegd): een domme zombie (`lichtLokt` in zombies.ts; nu alle lopers) die een fakkel ziet binnen `fakkel.lokAfstand` 380, loopt erheen in plaats van naar het vuur. Een losse fakkel slaat hij kapot; bij een muurfakkel slaat hij op dat stuk muur. De held en overlevenden in de buurt gaan voor. Licht wordt door muren heen gezien (het is licht).
      - Zuinig: het licht van alle fakkels gaat mee in dezelfde donker-laag als het kampvuur en wordt daar in één keer uitgewist; alleen fakkels in (of vlak bij) beeld tellen. De lijst met fakkels wordt alleen opnieuw gemaakt als er iets geplaatst, af, kapot of weggehaald is. Zombies zoeken het dichtste licht 4 keer per seconde (samen met het kijken naar de held).
      - Losse fakkels tellen niet mee als eigen gebouw voor de kant van een trap (ze staan vaak buiten, als lokaas).
    - **Gebouwd in 0.18.2 (bouwstand), vastgelegde keuzes:**
      - In de bouwstand is twee vingers altijd draaien; zoomen kan daar niet (buiten de bouwstand knijp je nog steeds om te zoomen).
      - Muur tekenen: het beeld blijft stil, ook als je duim bij de rand komt. Bij een gebouw schuift het beeld alleen mee aan de rand als je de tekening zelf sleept.
      - Gebouw: begin je met je duim op de tekening (met wat ruimte, `bouwen.pakMarge`), dan sleep je hem; begin je ernaast, dan schuif je alleen het beeld en blijft de tekening waar hij is. Dit was de oorzaak van de "verdwenen" tekening: eerder schoof de tekening altijd mee met elke duimbeweging, dus heen en weer schuiven zette hem buiten beeld.
      - De bouwstand gaat dicht zonder "Plaats" of "Terug" als de nacht begint (bij game over niet: dan verdwijnt alles). Is er dan een gebouwtekening die nog niet geplaatst is, dan vraagt het spel "Plaatsen" of "Weggooien". Plaatsen kan alleen als de plek goed is. Het bouwbord zelf sluit je niet terwijl je tekent (de knoppen zijn dan verborgen), dus daar is geen vraag nodig.
      - Wat met "Direct bouwen" (of de testommuring) gebouwd is, geeft bij weghalen of "Terug" geen hout terug: er blijven geen stammen liggen.
      - Geen pijl naar overlevenden die naar het vuur komen of daar wachten.
    - **Gebouwd in 0.18.1 (de poort, K13), vastgelegde keuzes:**
      - Een poort is twee stukken muur breed: het stuk waar je op tikt en het stuk ernaast, elk met één deur (samen een dubbele deur die aan de palen hangt). Eén stuk was te smal: de palen ernaast laten dan maar een kiertje over. Een muur van maar één stuk krijgt een poort van één stuk (twee kleine deuren).
      - Plaatsen: bord "Bouwen", "Poort" (met de hakbijl, als er een muur is), dan tikken op een stuk muur (gepland of af). Slepen verschuift het beeld, zoals bij weghalen. Een stuk dat af was, wordt weer een blauwe tekening: elke deur kost `poort.hout` 10 hout (samen 20; een stuk muur kost 8) en heeft `poort.leven` 160 leven (een stuk muur 120). Een poort weghalen gaat zoals een stuk muur weghalen.
      - Overdag staat elke poort open (de deuren liggen opengedraaid langs de binnenrand, je ziet de drempel); bij het begin van de nacht gaat hij dicht. Dicht is hij een stuk muur: niemand kan erdoor, kogels ook niet, en zombies slaan hem kapot (dan is het weer een tekening).
      - Op een poort kun je niet lopen (het looppad op de muur stopt ervoor) en er komt geen trap bij; stond er een trap, dan schuift die twee stukken op. Naast een poort staat altijd een paal; tussen de twee deuren niet.
      - Overlevenden op de grond: staat er een muur tussen hen en hun doel, dan zoeken ze een route over een raster (vakjes van `muur.binnenRaster`) door een open poort. Dat raster en de vrije gebieden erin worden alleen opnieuw uitgerekend als er een stuk muur af of kapot gaat of een poort open of dicht gaat; een route zoeken gebeurt alleen als hun doel verandert (en daarna hooguit twee keer per seconde). Ligt het doel in een ander gebied (geen open poort, bijvoorbeeld 's nachts), dan lopen ze voorlopig nog door de muur, zodat niemand vastloopt. Over de muur gaan ze via de trappen (zoals sinds 0.16.0).
      - De binnenkant van de trappen rekent een poort altijd als dicht (zo klappen de trappen niet om als de poort opengaat).
      - De wapenkamer is vast (zoals de tent en de proviand), met rechts een vrije strook van 26 vóór de deur (`wapenkamer.ingangStrook`), en draait mee. Overlevenden halen kogels in die strook. De held vult aan als hij binnen 40 van het gebouw komt (van elke kant).
    - **Gebouwd in 0.18.0, vastgelegde keuzes:**
      - Knoppen "Held" (ook onderin), "Geluid", "Muziek", de melding "Level up!" en het ervaringsbalkje op het bord "Held": alleen tekst. De icoontjes knop-held, knop-geluid, knop-muziek en knop-level worden niet meer geladen (ze staan klaar bij `LATER`). Het pauzeplankje en de vakjes bovenin blijven.
      - Looten: zolang het balkje loopt, kiest de held geen doel (hij schiet en slaat niet). Looten stopt alleen als hij wegloopt.
      - Naar het vuur: `overlevenden.elkeNachten` 2 (dag 4, 6, 8, ...), `perKeer` 2, `maxWachtend` 4 (komen er meer, dan alleen tot er 4 wachten), `wachtDagen` 3 (ze tellen elke ochtend; op de derde ochtend lopen ze het bos in). Ze zitten op 4 vaste plekken rond het vuur. Een slaapplek krijgen ze pas bij het rekruteren (niet meer vooraf gereserveerd); het balkje loopt alleen als er een vrije plek is. Wegrennen gaat 1,8 keer zo snel (`vluchtSnelheid`), het bos in, en ze verdwijnen ("Weggerend"). Met "Zombie-schade uit" slaan zombies ook wachtenden niet.
      - Het kampvuur is vast voor overlevenden (ook wachtenden): staan ze erin, dan schuiven ze naar de rand, met een stapje opzij, zodat ze eromheen lopen. Wachtenden lopen ook om tenten heen.
      - "Direct bouwen" (testmenu): tent, opslag, proviandhut, wapenkamer en muren zijn meteen af, zonder hout of lappen.
      - De wapenkamer: 2 x 2 vakjes, een houten huisje van boven met twee kogelkistjes, een getal met de kogels erin. Je loopt eroverheen (zoals de opslag; vast maken kan later). De held neemt naast zijn 100 kogels hooguit 200 mee voor de wapenkamer (`wapenkamer.meeDragen`, alleen als de wapenkamer af is; anders blijft de rest in het lichaam). Bij de wapenkamer (binnen 40) legt hij die erin en vult hij zijn eigen voorraad aan tot 100. Kogel-vakje: tik = "bij je" (ook wat hij meeneemt) en "in de wapenkamer" (met het icoon van de wapenkamer).
      - Overlevenden met lege kogels: met wapenkamer lopen ze erheen (de muur af) en vullen aan (12); is hij leeg, dan wachten ze ernaast. Zonder wapenkamer: aan het begin van elke nacht weer 12 (gratis), en op = op.
      - Muren: midden in een muur (een knik van hooguit `muur.paalVanafGraden` 40 graden, ook tussen twee verschillende muren) geen paal maar een naad: een kort stukje muur over de knik heen met een smal donker dwarsbalkje. Op een echte hoek, een uiteinde, een T-splitsing of waar drie of meer stukken samenkomen: een vierkante paal in de houtkleur, gedraaid met de muur mee (28 breed; 36 bij een scherpe hoek onder 50 graden).
      - Meelopen: `overlevenden.muurMeeloop` 160 beeldpunten (ongeveer 2 à 3 stukken) van zijn post. Onrust = eerst een zombie die op de muur slaat, anders de dichtstbijzijnde zombie binnen 160 + het bereik van zijn wapen. Alleen over de muur die hij op kwam (één getrokken muur) en alleen over stukken die af zijn (een gat houdt hem tegen).
      - Zelf sturen: alleen 's nachts. Tik op een overlevende: een pulserende ring om hem heen. Tik op een stuk muur dat af is: hij loopt erheen (over de muur als hij al op die muur staat, anders naar beneden en via de trap van die muur die het dichtst bij is). Tik ergens anders: de keuze vervalt. Een muur zonder trap kan niet. 's Ochtends gaat hij gewoon naar huis.
      - Gebouwen plaatsen: de tekening volgt de vinger soepel (geen stapjes per vakje); de regels voor plaatsen rekenen met de echte vorm.
    - **Gebouwd in 0.17.0 (B8 samen de nacht door), vastgelegde keuzes:**
      - Bij het begin van de nacht krijgt elke overlevende een post. Zijn er trappen, dan gaat hij de muur op: de trappen worden gesorteerd op hoeveel van 24 proef-verschijnplekken van zombies aan de buitenkant van die muur liggen (de kant waar ze vandaan komen eerst). Eerst één per trap; zijn er meer mensen dan trappen, dan om en om 2, 4, ... stukken naast de trap (alleen over stukken die af zijn). Zonder trappen blijven ze bij hun tent (bij het vuur en de tenten).
      - De weg naar boven: naar de voet van de trap, de trap op (vanaf dan "boven"), over de muur naar zijn plek. 's Ochtends dezelfde weg terug en naar zijn tent; daarna eten bij de proviand zoals in 0.15.0. Is de trap intussen weg (stuk kapot), dan stapt hij aan de binnenkant naar beneden.
      - Doel kiezen: één gedeelde functie (`zombieInZicht` in SpelScene): de dichtstbijzijnde zombie binnen bereik; op de grond niet door een muur, op de muur wel. 's Nachts 3 keer per seconde in beeld (`overlevenden.nachtBeslisSeconden`), buiten beeld elke 2 seconden. Schieten zelf: een klokje per overlevende.
      - Wapen (`overlevenden.wapen`): 8 schade, 1,2 schoten per seconde, bereik 220 (iets zwakker dan het pistool van de held). Kogels gaan vanaf de grond niet door muren, vanaf de muur wel eroverheen. Elke kogel draagt nu zijn eigen schade en bereik.
      - Kogels: eigen voorraadje van 12 (`overlevenden.kogelsDragen`). Op: de muur af, naar het vuur, aanvullen uit de gezamenlijke voorraad. Zolang er geen wapenkamer is, is de gezamenlijke voorraad de kogelteller bovenin (de kogels van de held). Is die leeg, dan wachten ze bij het vuur en proberen het steeds opnieuw.
      - Leven 60, overdag 1 per seconde herstel; een klein levensbalkje boven het hoofd als hij gewond is. Op de grond gaan zombies op een overlevende af als ze hem zien binnen 160 (`overlevenden.lokAfstand`, 4 keer per seconde bekeken) en slaan ze hem; op de muur raken ze hem niet en slaan ze op de muur. Leeg = dood ("Gevallen in de nacht"), de slaapplek komt vrij. Gaat het stuk onder hem kapot, dan komt hij binnen op de grond en verdedigt hij verder bij zijn tent. Honger werkt zoals in 0.15.0.
      - Geluid: het schotgeluid, op 45% van het volume (`overlevenden.schotVolume`), met hetzelfde maximum tegelijk als de held.
      - Testmenu: "+2 overlevenden" zet een tent met twee overlevenden op een vrije plek rond het vuur. "Zombie-schade aan/uit" bestond al.
    - **Gebouwd in 0.16.0 (muren om op te lopen, besluit van de eigenaar), vastgelegde keuzes:**
      - Een document "claude-ideeën" met "Muren om op te lopen" bestaat niet in de repository; dit is gebouwd naar de opdracht van 0.16.0.
      - Dikker: `muur.dikte` 30 (was 12): een loopbrug van planken met aan beide kanten een donkere randbalk. Een stuk is precies zo lang als het stuk zelf; op elk uiteinde en elke knik staat een paal (op een knik midden in één getrokken muur een kleinere, waar muren samenkomen of bij een scherpe hoek een grotere). Zo sluiten bochten, T-splitsingen en schuine hoeken netjes aan. Dikker kost meer: `muur.houtPerStuk` 8 (was 5) en `muur.leven` 120 (was 75). Een stuk blijft blauw tot het af is.
      - Trappen: het spel zet bij elke getrokken muur om de `muur.trapAfstand` (256 beeldpunten) een trap, gelijk verdeeld, minstens één. Een trap hoort bij één stuk (46 lang langs de muur, 18 uit de muur) en is er alleen als dat stuk af is.
      - Binnenkant: op een raster van `muur.binnenRaster` (16) beeldpunten zijn alle muren (ook tekeningen) dicht; vanaf de rand van de kaart lopen we af wat zombies kunnen bereiken. De kant van een stuk die niet bereikbaar is, is binnen. Kunnen zombies bij beide kanten (open muur), of bij geen van beide (een muurtje binnen een ommuring), dan staat de trap aan de kant van het dichtstbijzijnde eigen gebouw (vuur, tent, proviand, opslag, ook als tekening). Dit wordt alleen opnieuw uitgerekend als er muren bij komen of weggaan (ongeveer 2 tot 4 ms op de testcomputer, één keer), niet elk beeld en niet als een stuk kapot gaat (tekeningen tellen mee, zodat trappen niet omklappen tijdens een aanval).
      - Omklappen: in de bouwstand (muur of weghalen) een korte tik op een trap klapt hem naar de andere kant. Wordt een open muur later dicht, dan draaien de trappen vanzelf mee; een trap die de speler zelf heeft omgeklapt, blijft waar de speler hem zette (bewuste keuze), tot hij er nog eens op tikt.
      - Op de muur: loop een trap in en de held gaat omhoog (hij wordt iets groter, `muur.opMuurSchaal`). Boven loopt hij over alle stukken die af zijn en over de trappen; muren, tenten, bomen en het vuur houden hem daar niet tegen. Eraf kan alleen via de onderste helft van een trap; elders blijft hij op de rand staan (niet springen).
      - Schieten en zicht: kogels van de grond blijven in een muur steken; de held richt op de grond niet op zombies achter een muur. Op de muur schiet hij over muren heen (naar binnen en naar buiten). Zombies zien en ruiken de held niet door een muur (ze kijken 4 keer per seconde, `zombies.zichtSeconden`); dan gaan ze naar het vuur. Staat de held op de muur, dan zien ze hem wel, maar ze raken hem niet: ze slaan op het stuk onder hem.
      - Gaat het stuk onder de held kapot (en staat hij niet ook op een ander stuk), dan komt hij aan de binnenkant op de grond: aan de kant van de trap van dat stuk, of bij een stuk zonder trap de kant die zombies niet kunnen bereiken. Zo valt hij weg van de zombies die het stuk kapot sloegen.
      - Overlevenden lopen nog door muren (zoals in 0.14.0). Op de muur gaan ze sinds 0.17.0 (B8) via de trappen.
      - Testmenu: "Ommuring rond het vuur" zet een dichte ring (straal `testmenu.ringStraal` 230, meteen af, met trappen aan de binnenkant).
    - **Gebouwd in 0.15.1 (icoontjes van de eigenaar, eigen voorraad van de held), vastgelegde keuzes:**
      - Icoontjes: kant-en-klare plaatjes van de eigenaar (`_iconen/`, 256 x 256), ongewijzigd en alleen netjes verkleind naar `public/iconen/` (128 x 128; knoppen 160 x 160; mes en hakbijl 256 x 256 voor de vondst). Ze vervangen de getekende icoontjes uit 0.15.0 (die code is weg). Alleen de 16 plaatjes die nu gebruikt worden, worden bij het opstarten geladen (samen ongeveer 0,5 MB); de rest (steen, hut, poort, muurtoren, uitkijktoren, wapenkamer, gereedschap, taken, uitrusting) staat klaar in `src/uiterlijk/iconen.ts` (`LATER`). Elk plaatje wordt één keer per maat scherp verkleind (stap voor stap halveren) en als eigen plaatje bewaard. `_iconen/pistool.png` is weggehaald (afgekeurd); het pistool houdt zijn getekende plaatje.
      - Waar: de vakjes bovenin; het eten-icoon ook in het overzicht van de proviand, op het bord "Held" en klein (twee blikjes per plek) in de proviandkist en -hut; de knoppen op het bord "Bouwen" (tent, opslag, muur, proviand voor de proviandhut); mes en hakbijl in het vakje rechtsonder en groot bij een vondst; de pauzeknop is nu het plaatje zelf (42 beeldpunten, tikplek 52); de knop "Held" (overdag en op het pauzebord), "Geluid" en "Muziek" hebben het icoon links op de knop (vaag als het uit staat); "Level up!" heeft het icoon op het bordje, en op het bord "Held" staat het voor het ervaringsbalkje.
      - Eigen voorraad: `eten.dragen` 2 (eigen blikjes) en `eten.meeDragen` 4 (buit-eten dat hij meeneemt voor de proviand; wat daarna nog over is, blijft in het lichaam). Raakt zijn balk leeg terwijl hij eigen blikjes heeft, dan eet hij er stil een op (geen honger-melding). De oude regel "eet uit de proviand als de balk onder de helft is" (`honger.etenOnder`) is weg. Het eten-vakje bovenin telt beide bij elkaar ("bij je").
    - **Gebouwd in 0.15.0 (icoontjes, 's nachts looten, proviand, hongerbalk), vastgelegde keuzes:**
      - Icoontjes opnieuw getekend in één geschilderde, grauwe stijl: geen dikke zwarte rand meer, maar vlakken met lagen van doorschijnende paletkleuren, korte penseelstreken, licht van linksboven, een zachte schaduw op de grond en een smalle, half doorzichtige donkere omtrek (zodat ze klein herkenbaar blijven). Eten: twee blikken (laag en breed vooraan, hoog met etiket erachter). Munten: twee stapeltjes dof goud en een losse munt. Hout: twee stammen met een derde erop. Lappen: een opgevouwen lap verschoten linnen met een omgeslagen hoek en een zoom. Steen (nog niet in de rij): drie brokken. Kogels ongewijzigd. Eén keer als plaatje gemaakt (6 keer zo fijn) en hergebruikt. De voorbeeldplaatjes van internet (`_voorbeelden/`) staan niet in het spel en niet in git.
      - Looten mag ook 's nachts (zelfde manier: stilstaan, balkje). Hakken, dragen en bouwen blijven overdag. De hakbijl komt nog steeds alleen uit een lichaam dat je overdag (vanaf dag 5) loot.
      - Proviand: kist 34 x 26 (6 eten), proviandhut 70 x 56 (20 eten, kost 15 hout), vrije strook 18 vóór de ingang. De kist staat rechtsboven het vuur (`proviand.plek`). De hut plaats je als bouwtekening (slepen, draaien, "Plaats") en bouw je met hout zoals de opslag; het knopje "Proviandhut" op het bord "Bouwen" is grijs zonder hakbijl, en als de hut er al is of al getekend staat. Je ziet de blikjes in de kist of op de vloer van de hut liggen.
      - Botsen: de tent en de proviand delen dezelfde regels (`src/systemen/vastVlak.ts`): iedereen glijdt langs het vaste deel en loopt er via de beste hoek omheen.
      - De held draagt zelf hooguit 2 blikjes (`eten.dragen`) en legt ze in de proviand als hij erlangs komt. Met honger eet hij eerst wat hij bij zich heeft (zijn noodvoorraad); komt hij langs de proviand met zijn balk onder de helft (`honger.etenOnder`), dan eet hij daaruit.
      - Overlevenden: elke ochtend (vanaf de ochtend en overdag, niet 's nachts) lopen ze naar de proviand, staan naast elkaar vóór de ingang, eten (als er iets is) en lopen terug naar hun tent. Is de proviand leeg, dan gaan ze terug en komen ze later die dag weer zodra er eten in ligt. Raakt hun balk leeg, dan willen ze ook meteen eten.
      - Hongerbalk: `honger.balkSeconden` 420 (een dag van 300 seconden, een nacht van 75 tot 120, en de ochtend). Wie elke ochtend eet, heeft dus nooit honger. Held: zwak over `honger.heldZwakSeconden` (110). Overlevende: dood na `honger.sterfSeconden` (450) honger. Balkje boven het hoofd onder de helft (`honger.toonOnder`): zuinig, twee vaste plaatjes waarvan alleen de vulling wordt uitgerekt.
      - Overzicht bij de proviand: een korte tik op de kist of de hut. Bovenaan een blikje met "eten / past erin", daaronder de held (zijn vierkantje) en elke overlevende (zijn poppetje) met een balk. Meer dan 6 mensen: twee kolommen. Het staat 4 seconden (`proviand.overzichtSeconden`); nog een tik sluit het. Het spel gaat gewoon door.
      - Testmenu "Eten weg": de proviand en de handen leeg, en iedereens balk bijna leeg (over een paar seconden honger).
      - Rekentijd: 0.14.0 en 0.15.0 direct na elkaar gemeten, met hetzelfde script: even zwaar (het verschil valt binnen het schommelen van de testcomputer).
    - **Gebouwd in 0.14.0 (B7 overlevenden, gebouwen draaien, icoontjes, lootgeluid, rekentijd), vastgelegde keuzes:**
      - Overlevenden verschijnen vanaf dag 4, 8 seconden na het begin van de dag (`overlevenden.verschijnSeconden`; de dag duurt 300 seconden, dus je hebt bijna de hele dag om ze te halen). Per vrije slaapplek één, op 450 tot 900 beeldpunten van het vuur, aan de kant van een boom die naar het vuur kijkt (de bosrand). Hun slaapplek is meteen voor hen gereserveerd. Wie aan het begin van de nacht nog wacht, gaat weg; de volgende ochtend komen er nieuwe als er nog plek is.
      - Een pijl aan de schermrand (hout met een rand van oud papier, niet pulserend: geen gevaar) wijst naar de dichtstbijzijnde wachtende die niet in beeld is. De rode vuurpijl gaat voor.
      - Rekruteren: binnen 40 beeldpunten staan, het balkje loopt in 2,5 seconden vol (looten 3). Niet tijdens het looten. Daarna loopt hij zelf naar zijn tent (om tenten heen; muren houden hem voorlopig niet tegen, een poort komt later) en blijft daar vóór de ingang staan, ook 's nachts (vechten komt in B8). Geluid: met code gemaakt (een doffe schouderklop en twee lage, warme tonen).
      - Uiterlijk: een kleiner blokje in hout met een strook oud papier (sjaal), één vast plaatje per overlevende (zuinig). Zo zie je het verschil met de held (bot) en zombies (groen).
      - Eten: één keer per dag, uit zijn eigen tent, anders uit een andere tent (hij hoeft er niet heen te lopen). Wie vandaag aansloot, telt als gegeten. Niet gegeten: vanaf het begin van de nacht honger (het lege blikje boven het hoofd, en hij wordt steeds bleker). Hij sterft rond de middag van de volgende dag (nachtduur + ochtend + halve dag, `overlevenden.hongerTotMiddag`). Komt er voor die tijd eten in een tent, dan eet hij meteen en is hij gered. Zijn slaapplek komt dan vrij.
      - Wordt een tent weggehaald, dan zoekt wie erin sliep een andere vrije plek; is die er niet, dan vertrekt hij.
      - Eten per nacht telt de overlevenden mee (`mensen` = held + overlevenden in het kamp). Bij game over zijn alle overlevenden weg.
      - Zuinig: beslissen 2 keer per seconde in beeld, om de 2 seconden buiten beeld; alleen lopen gebeurt elk beeld.
      - Testmenu: "Spring naar dag 4" (zet een tent neer als er nog geen is, en de overlevenden staan er meteen).
      - Gebouwen draaien: met twee vingers draai je de tekening van een tent of opslag vrij, in elke hoek. Wat het eerst over zijn drempel gaat (12 graden draaien, of 12% uit elkaar/naar elkaar toe), bepaalt het gebaar tot je loslaat (`bouwen.draaiDrempel`, `bouwen.zoomDrempel`). Zoomen met twee vingers kan nu dus ook in de bouwstand bij een gebouw. Muren blijven zoals ze waren.
      - Rekenwerk na draaien: een gebouw heeft een draaipunt, een hoek en een rechthoek in zijn eigen assenstelsel (`src/systemen/draai.ts`). Botsen, omlopen en afstanden worden in dat assenstelsel gerekend; twee gedraaide gebouwen vergelijken gaat met de scheidende-as-regel. De strook vóór de tentingang draait mee; de blikjes en de stapels in de opslag ook.
      - Icoontjes: één keer getekend op een los doek (4 keer zo fijn) en als plaatje gebruikt, met dezelfde dikke donkere rand, licht van linksboven en alleen paletkleuren. Munten: twee stapeltjes; eten: een blikje schuin van boven (ook bij de tent); lappen: opgevouwen stof; hout: drie stammen met jaarringen. Kogels ongewijzigd.
      - Lootgeluid: zacht geritsel van stof uit een opname ("Fabric Rustling", Iochi Glaucus, CC0), 3 varianten. Geen tikje erbij (hooguit, en het geritsel is al genoeg).
      - Rekentijd: 0.10.0 en deze versie direct na elkaar gemeten in dezelfde browser met hetzelfde script. De extra kosten kwamen uit 0.12.1 (de vakjes bovenin) en 0.11.0 (het ronde houticoon): Phaser rekende die getekende vormen elk beeld opnieuw uit (bijna 2 ms per beeld). Nu zijn ze één keer als plaatje gebakken.
    - **Gebouwd in 0.13.2 (geluid verbeterd na de test van 0.13.1), vastgelegde keuzes:**
      - Het scheetgeluid was het met code gemaakte stervensgeluid: een lage, zakkende zoemtoon (70 Hz) door een dof filter, die bij elke dode zombie klonk (de kreunen komen op een klok, los van het doden). Die toon is weg. Bij het doden klinkt nu de natte klap van het raken plus een korte doodskreet uit een opname (3 varianten, CC0, `geluid.opnames.dood`). Zonder opname alleen de klap. De 4 kreun-opnames blijven.
      - Kampvuur: een rustige openhaard-opname van 29 seconden (CC0). Het eind loopt in een halve seconde zacht over in het begin (`geluid.vuurOverloop`); het knippen in stukjes uit 0.13.1 is weg. Zachter: 0,04 ver weg, 0,25 dichtbij (`geluid.vuurZacht`, `geluid.vuurDichtbij`).
      - Muziek: volume van 0,35 naar 0,15 (`geluid.muziek.volume`). Bestand met ffmpeg naar mono mp3 van 56 kbit/s: 1,9 MB naar 0,65 MB, werkt op de iPhone.
      - ffmpeg staat op de bouwcomputer (geïnstalleerd met winget). Opnames: eerst met ffmpeg naar mono WAV op de goede snelheid (beter dan het eenvoudige omrekenen in het script), dan `scripts/geluid-omzetten.mjs` (nu met een vijfde argument voor de snelheid). De opnames zelf blijven `.kgl`: dat formaat is al klein en loopt naadloos rond; mp3 heeft stilte aan begin en eind en is daarom niet geschikt voor de vuurlus.
    - **Gebouwd in 0.13.1 (geluid verbeterd na de test van 0.13.0), vastgelegde keuzes:**
      - Mes, kreunen en kampvuur komen uit echte opnames met licentie CC0 (OpenGameArt). Per bestand: naam, bron, maker en licentie in `docs/GELUID-HERKOMST.md`. Schot en de andere geluiden blijven met code gemaakt.
      - Formaat: eigen klein formaat `.kgl` in `public/geluid/` (4 bits per meting, 22050 per seconde, mono; samen ongeveer 100 KB). Het spel pakt het zelf uit, dus het werkt op elke telefoon. Omzetten van een WAV: `node scripts/geluid-omzetten.mjs <invoer.wav> <uitvoer.kgl>` (geen extra programma nodig).
      - Ontbreekt een opname, dan speelt het spel door: het mes met het gemaakte geluid, kreunen en vuur stil (het oude, gemaakte kreunen en vuur klonken niet goed en zijn weg).
      - Kreunen: 4 opnames, willekeurig gekozen, om de 3 tot 7 seconden de dichtstbijzijnde zombie (`geluid.kreunElke`).
      - Kampvuur naadloos: van de opname van bijna 3 seconden maakt het spel één keer een lus van 20 seconden (`geluid.vuurLusSeconden`), uit stukjes in wisselende volgorde die zacht in elkaar overlopen, ook van het eind naar het begin. Het vuur start één keer en loopt daarna door; alleen het volume verandert. (In 0.13.0 werd de lus aan begin en eind stil gemaakt: daardoor viel hij elke 3 seconden weg.)
      - Muziek: overdag een rustig, somber stuk met gitaar en strijkers (mp3, ongeveer 1,5 minuut, herhaalt). Het wordt gestreamd (niet in het geheugen uitgepakt) en pas geladen als de muziek aan staat. 's Nachts geen muziek: alleen het vuur en de zombies, dat is spannend genoeg. Bij dag en nacht gaat de muziek in 4 seconden zacht in en uit (`geluid.muziek`). In de pauze, op de achtergrond en met geluid uit stopt hij helemaal.
      - Knop "Muziek: aan / uit" op het pauzebord, los van "Geluid", onthouden op het toestel. "Geluid: uit" zet ook de muziek uit.
    - **Gebouwd in 0.13.0 (geluid, en eten als noodvoorraad), vastgelegde keuzes:**
      - Eten: heeft de held honger en eten bij zich, dan eet hij dat meteen op, ook als er ergens anders nog eten in een tent ligt. Komt hij langs een tent met eten, dan eet hij eerst daaruit (en legt hij zijn eigen blikjes er eerst in als er ruimte is).
      - Geluid: alle 24 geluiden zijn met code gemaakt (`src/systemen/geluidMaker.ts`): geen bestanden, geen rechten van anderen. Ze worden bij de eerste tik op het scherm uitgerekend (samen ongeveer 60 ms op de testcomputer, in 24 losse stukjes met een pauze ertussen).
      - Stijl: lage, droge, doffe klanken en mineurtonen; geen vrolijke piepjes. Geen achtergrondmuziek (niet verplicht); wel een zacht knisperend kampvuur dat harder wordt als je dichtbij bent.
      - Afstand: wat verder dan 900 beeldpunten van de held gebeurt, hoor je niet (`geluid.hoorBereik`). Dichterbij steeds harder, en een beetje links of rechts.
      - Zuinig: hooguit 12 geluiden tegelijk, en per soort een eigen maximum (bijvoorbeeld 4 schoten, 1 kreun). In de pauze, met geluid uit en als het spel op de achtergrond staat, gaat de geluidskaart in rust. Phaser maakt zelf geen geluid (`audio.noAudio`).
      - Kreunen: 's nachts om de 2,5 tot 6 seconden kreunt de dichtstbijzijnde zombie (`geluid.kreunElke`).
      - iPhone: de geluidskaart wordt pas bij de eerste tik aangemaakt. Bij elke tik kijken we of hij nog loopt (na een telefoontje of een andere app zet de iPhone hem soms stil).
      - Knop "Geluid: aan / uit" op het pauzebord, onthouden op het toestel.
      - Voor later: elk geluid in de wereld heeft een "luidheid" (`geluid.soorten.*.luidheid`, schot 700 beeldpunten). Met `geluid.luister` kan een spelregel horen waar een geluid was (zombies lokken); `demping` maakt een geluid zachter en kleiner van luidheid (geluiddemper). Dat werkt los van aan of uit. Die spelregels zijn nog niet gebouwd.
    - **Gebouwd in 0.12.1 (reparaties na de test van 0.11.0), vastgelegde keuzes:**
      - Eten per nacht (verborgen, nergens uitgelegd): mensen × 2,25 plus een willekeurig deel tot 1, naar beneden afgerond (`eten.perPersoon`, `eten.spreiding`). Alleen: 2 of 3 blikjes, met z'n drieën 6 of 7. Het eten wordt eerlijk over de zombies van die nacht verdeeld: wie de helft verslaat, vindt ongeveer de helft. "Mensen" is nu altijd 1 (de held); overlevenden tellen mee vanaf B7.
      - De held draagt standaard 2 blikjes (`eten.dragen`, was 3). Hij eet uit een tent als hij er langs komt (binnen `tent.legBereik`), niet meer uit een tent ver weg. Heeft hij honger en ligt er in geen enkele tent eten, dan eet hij wat hij bij zich heeft. (Ligt er wel eten in een tent ver weg, dan moet hij daarheen.)
      - Muur bouwen: het hout gaat naar het stuk muur het dichtst bij de held; het stuk groeit vanaf de kant waar hij staat. Elk stuk blijft blauw (tekening boven het hout) tot het af is. "Om en om, laatste gat in het midden" (0.11.0) is weg.
      - Bord "Bouwen": alleen knoppen (Tent, Opslag, Muur, Weghalen). Geen prijzen of uitleg meer; wat niet kan, is grijs (opslag en muur zonder hakbijl, weghalen als er niets is).
      - Opslag: zoveel als je wilt. De houtteller telt alle opslagplaatsen samen; de held legt hout in en haalt het uit de dichtstbijzijnde. Na neerleggen pakt hij pas weer op als hij eerst wegloopt (anders legde hij het neer en pakte het meteen weer op). "+20 hout" verdeelt over de opslagplaatsen tot ze vol zijn.
      - Een tent die af is, mag weg ("Weghalen", met het bord "Afbreken?"): de helft van de lappen terug (6 van 12). Eten dat erin lag, gaat naar een andere tent met ruimte, anders in de handen (wat niet past, is weg). De eigen starttent kan niet weg.
      - De dag duurt 5 minuten (`dagNacht.dagSeconden` 300, was 150). Gecontroleerd: honger loopt met de nachtklok (niet met de dag) en klopt nog; een omgehakte boom groeit nu in ongeveer één dag terug (`bos.teruggroeiSeconden` 300 is speeltijd); de nachten zijn niet veranderd; overlevenden (B7) moeten nog gebouwd worden en volgen dan de dag zoals die is.
      - Bovenkant van het scherm: bovenste regel links dag of nacht met de klok eronder, rechts de pauzeknop. Daaronder één rij van 5 compacte vakjes: kogels, eten, hout, munten, lappen (`src/menu/Voorraden.ts`). Kogels en eten = bij je, hout = in het kamp (alle opslagplaatsen), munten en lappen = wat je hebt. Elk getal past in zijn vakje (wordt zo nodig iets kleiner). Tik op kogels, eten of hout: een bordje met een poppetje (bij je) en een tentje (in het kamp), zonder woorden; weg na 3 seconden of nog een tik (`voorraden.verdelingSeconden`). Vanaf de zesde voorraad komt er een knopje met een pijltje voor een tweede rij (nu nog niet nodig).
      - De vuurbalk staat onder de vakjes en is alleen zichtbaar als het vuur schade heeft of wordt aangevallen, en nog 3 seconden nadat hij weer vol is (`voorraden.vuurBalkSeconden`). Snel tikken op de vuurbalk (testmenu) kan dus alleen als hij zichtbaar is; de TEST-knop werkt altijd.
      - Het ervaringsbalkje staat op het bord "Held" (onder "Verbeterpunten"), niet meer op het scherm. De melding "Level up!" blijft.
    - **Gebouwd in 0.12.0 (B5, B6 en reparaties), vastgelegde keuzes:**
      - Lappen (B5): vanaf nacht 2 heeft een lichaam 50% kans op 1 lap (`lappen.vanafNacht`, `lappen.kans`). De held neemt bij het looten altijd alle lappen mee en draagt ze zonder grens. Teller "lappen" in de rij bovenin (tussen eten en hout). Testmenu "+10 lappen".
      - Tent maken (B6): bord "Bouwen" heeft vier rijen: Tent (12 lappen, `lappen.perTent`), Opslag en Muur (op slot tot de hakbijl: "hakbijl nodig"), Weghalen. Een tent-tekening plaats je zoals de opslag (slepen, "Terug" of "Plaats"), overal op de kaart. De held legt de lappen er overdag vanzelf bij (één per 0,12 seconde, `lappen.legSeconden`) en het doek groeit van links naar rechts; de blauwe tekening ligt eronder. Is hij af, dan wordt het een echte tent (vast, 2 slaapplekken, 2 plekken voor eten). Een tent-tekening weghalen geeft de lappen terug. Een af tent kun je (nog) niet weghalen. Bij game over verdwijnen alle tenten en tekeningen, behalve je eigen tent.
      - Tent: alleen de tent zelf is vast. Vóór de ingang ligt een strook van 22 beeldpunten (`tent.ingangStrook`) waar je overheen loopt (de blikjes); daar kan niets anders gebouwd worden. Tenten tellen mee voor de regel dat zombies niet vlak naast bouwwerken verschijnen.
      - Muren: aansluiten (op een uiteinde of tegen het midden) mag in elke hoek vanaf 25 graden (`muur.minHoek`, was 75). Trek je over een muur heen, dan stopt de nieuwe muur daar (T-splitsing). Een stuk vlak bij een knooppunt mag dichter bij een andere muur liggen dan normaal. Op elk knooppunt van twee muren (T-splitsing, drie stukken op één punt, of twee muren die op elkaar aansluiten) staat een paal, dikker bij een scherpe hoek; die dekt de aansluiting af. Een dichte ommuring mag nu (ook via een T-splitsing). Getest: 27 zombies stonden 30 seconden tegen een dichte ommuring, geen kwam erin.
      - Honger van de held: zakt geleidelijk over de nacht, van vol naar 60% aan het eind (snelheid net zo, naar 75%). Daarna blijft hij zo zwak tot hij eet; een volgende nacht zonder eten maakt het niet erger. Na het eten herstelt hij weer normaal.
      - Haalbaarheidstest: de "Hoogste: 2292 ms" was een meetfout. Het eerste beeld na het (opnieuw) openen van de test gebruikte de begintijd van de vorige keer, en telde zo de tijd sindsdien als rekentijd. Nu wordt het begin na elk beeld gewist, telt het beeld waarin een stand wordt opgezet niet mee (apart als "Opzetten"), en staat bij "Hoogste" wanneer het gebeurde. De meter van het echte spel is op dezelfde manier beveiligd.
    - **Gebouwd in 0.11.0 (B4 voor de held en reparaties), vastgelegde keuzes:**
      - Honger van de held: heeft hij op een dag niet gegeten, dan heeft hij vanaf het begin van de nacht honger. Hij heeft dan 60% van zijn leven (`honger.heldLeven`), loopt 75% zo snel (`honger.heldSnelheid`), zijn leven herstelt niet vanzelf, en boven zijn hoofd staat een leeg blikje in een rood rondje. Hij sterft er niet aan. Het levensbalkje blijft gemeten tegen zijn gewone leven, zodat je ziet dat het niet meer vol kan.
      - Met honger eet de held zodra er eten in een tent ligt, ook 's nachts (de held brengt het, of het lag er al). Dat telt voor de dag ervoor: de volgende dag eet hij gewoon weer. Eten uit de handen kan nog steeds niet (B3).
      - Testmenu "Eten weg": alle eten weg (tenten en handen) en vandaag telt als niet gegeten. Het zakkende leven tot de middag (en sterven) komt pas bij de overlevenden (B7).
      - De tent is vast: de held en zombies lopen er omheen (zombies kiezen de kortste weg langs een hoek). Zombies vallen hem nog niet aan.
      - Het blikje bij de tent is schuin van opzij getekend (metalen blik, rood etiket met een lichte streep, deksel).
      - Bouwstand: bij muren blijft het beeld rond het vuur (de bouwgrens in beeld); bij een gebouw en bij weghalen begint het beeld bij de held. Een gebouw of muur slepen tot de rand van het scherm schuift het beeld mee. Bij weghalen schuift slepen het beeld (de kaart volgt je duim) en een korte tik kiest wat je weghaalt (slepen naar de rand zou daar tegen het slepen ingaan).
      - Tellers bovenin in één rij: links dag of nacht met de dagklok eronder, rechts kogels, munten, eten en hout, elk in een even breed vak met even grote iconen en cijfers. Past het niet (later meer tellers), dan worden de tellers samen iets kleiner. De houtteller telt de opslag en de stammen op de rug van de held.
      - Muren: geen lengtegrens meer (`muur.maxStukken` is weg). Een T-splitsing tegen het midden van een muur mag; vlak bij een knik sluit hij precies op de knik aan. Twee aansluitende stukken staan minstens 75 graden op elkaar (`muur.minHoek`, was 40: dan lagen ze half over elkaar). Een gesloten ring via een T-splitsing kan ook niet.
      - Een muur wordt om en om van beide uiteinden naar het midden gebouwd (hout gaat naar het eerste open stuk aan de kant waar het minst af is); het laatste gat zit dus in het midden. Een stuk dat nog niet af is (blauw), ligt boven het hout en is altijd te zien.
    - **Haalbaarheidstest (0.10.1), uitkomst en afspraken voor het echte spel:**
      - Een losse testscène (testmenu "Haalbaarheidstest", `src/scenes/HaalbaarheidScene.ts`) met drie standen: Licht (100 zombies, 30 overlevenden, 80 muren), Middel (200, 60, 150) en Zwaar (300, 100, 200). Geen spelonderdeel; het spel slaapt zolang en gaat daarna verder.
      - Op de testcomputer bleef zelfs Zwaar ruim onder het budget (gemiddeld 0,4 ms per beeld). De dure momenten zijn het opnieuw berekenen van de routekaart (2 tot 16 ms per keer, na een kapotte muur) en het tekenen.
      - **Vaste bovengrenzen (voorstel, waarde in de instellingen):** hooguit 250 zombies tegelijk actief (de rest wacht buiten de kaart en komt pas als er plek is) en hooguit 60 overlevenden. Na de meting op de iPhone pas ik dit aan.
      - **Technieken die het echte spel moet gebruiken:** één gezamenlijke routekaart (vakjes van 32, zuinige wachtrij); routekaart hooguit 2 keer per seconde opnieuw, en later verdeeld over meerdere beelden; zombies en overlevenden als "bobs" in één Blitter per soort (geen los plaatje per figuur); getallen in vaste rijen (geen nieuwe objecten per beeld); emmers voor "wie is dichtbij"; overlevenden beslissen 2 keer per seconde (buiten beeld elke 2 seconden); zombies buiten beeld elk vierde beeld bijwerken; muren en figuren buiten beeld niet tekenen; alles wat vast is in één groot achtergrondplaatje.

---

## 9. Ideeën voor later (fase 2 tot en met 5)

Fase 1 is het speelbare begin: één held, één kampvuur, nachten, munten, muren en torens. Daarna groeit het spel in fasen. Ook hier geldt: niets uit een latere fase bouwen in een eerdere.

**Al voorbereid in fase 1:** wapens en zombiesoorten zijn "kaartjes met eigenschappen" (`src/config/wapens.ts` en `src/config/zombies.ts`). Een nieuw wapen of een nieuwe zombiesoort is dan alleen een extra regel. Een golf kan al een mix van soorten aangeven.

### Tutorial (fase 1, stap K22)

**Gebouwd in 0.45.0** (zie "Versie 0.45.0"). De eerste dagen zijn een speelbare uitleg: het spel laat stap voor stap zien wat je moet doen, bijvoorbeeld looten, een boom hakken en de opslag bouwen.

### Landschap en kamp (ideeën)

- **Introfilmpje met de lore:** zombies hebben een vorm van intelligentie en hebben geleerd dat waar rook en licht is, vaak overlevenden zijn. Het filmpje geeft hints, geen regels (zie de ontwerpregels).
- **Bomen groeien terug:** gebouwd in 0.7.0 (zie K7).
- **Wegen bouwen:** op een weg lopen mensen sneller.
- **Wachttorens** (gebouwd in 0.31.0, zie het versielogboek; zonder touwladders):
  - wachters zitten hoog in de toren met ingerolde touwladders; zombies lopen eronder door en de wachters zijn veilig;
  - overdag slapen ze en halen ze eten;
  - elke wachter heeft een radio nodig om te melden wat hij ziet (radio's moet je looten);
  - torens kun je altijd bouwen en bemannen, maar zonder radio meldt de wachter niets.
- **Pijltjes aan de schermrand heroverwegen:** het idee is alleen pijltjes te tonen als een wachter met radio de zombies ziet. Wachters zien niet in het bos. (Sinds 0.31.0 klaar als instelling `pijltjes.alleenGemeld`, nog uit. Sinds 0.33.0 ziet een wachter niets in het bos en staat er een schakelaar in het testmenu. Mike beslist na het testen.)

### Wapenkamer en draaglimiet (idee)

- **Wapenkamer en munitie (besluit 15, nog niet bouwen):**
  - Overlevenden schieten met de gezamenlijke kogelvoorraad, maar halen hun eigen voorraad zelf in de wapenkamer.
  - Kogelriemen (buit) laten een overlevende meer kogels dragen.
  - De speler kan een overlevende opdracht geven om kogels te halen; een commander (fase 5) kan dat automatisch doen.
  - Later: kleine munitievoorraden bij de verdediging (muren en torens), overdag aangevuld vanuit de wapenkamer. Slaan zombies zo'n voorraad kapot, dan is die munitie weg. (Sinds 0.51.0 gebouwd: de munitiekist; zie "Versie 0.51.0".)

- **Wapenkamer:** een gebouw om wapens in op te slaan en uit te delen aan overlevenden (fase 2). (Sinds 0.18.0 staat er een wapenkamer voor kogels; wapens erin opslaan komt later.)
- **Draaglimiet:** de held draagt niet alles tegelijk, bijvoorbeeld 2 wapens + mes + hakbijl. De rest ligt in de wapenkamer.

### Takensysteem (besluit 0.18.0; deel 1 gebouwd in 0.21.0)

- **Nachttaken** slapen overdag: wachters in de wachttoren (met een eigen slaapplek daar) en bewakers op de muur.
- **Dagtaken** slapen 's nachts: houthakkers, looters, bouwers (die bouwtekeningen afmaken, ook fakkels zetten en grachten graven met een schep).
- **Scouts** slapen overdag, buiten de kaart. (**Gebouwd in 0.35.0** als verkenners: een nachttaak, één per kant; ze melden grote groepen.)
- **De held** slaapt nooit.
- Iedereen heeft een eigen bed en iedereen eet 's ochtends.
- Een nieuwe taak gaat pas in na de volgende slaap.

### Omroepmast (besluit 0.18.0, gebouwd in 0.32.0)

Gebouwd in 0.32.0 (zie de versie hierboven). Gekozen: een houten mast met metalen luidsprekers (zoals het icoon), niet helemaal van metaal. Voor later: een mast van metaal (steen of schroot) die zombies niet kapot krijgen, of een alarm dat ook overdag iets doet.

- Een gebouw: een groot metalen ding met luidsprekers, te bouwen met een radio en schroot.
- Afgaan = paniek: iedereen wordt wakker en vecht, wachters komen uit de torens naar het vuur.
- Verborgen gevolgen: de sirene lokt extra zombies, en wie gewekt is, werkt de dag erna langzamer.

### Poort (idee, staat al als K13)

Sinds 0.12.0 mag een dichte ommuring, dus kun je jezelf opsluiten met muren. Sinds 0.18.1 is er de poort (K13): overdag open, 's nachts dicht. Later misschien: een poort zelf open en dicht zetten, en overlevenden die 's nachts via een andere route (over de muur) naar buiten gaan.

### Handel met munten (idee, nog niet besloten)

Munten vind je als buit. Wat je ermee doet, besluiten we later. Een idee: af en toe komen er mensen langs (handelaars) bij wie je munten kunt ruilen tegen spullen.

### Takensysteem deel 2 en verder (besluit 0.21.0, nog niet bouwen)

- **Tutorial-stappen voor het takensysteem** (horen bij K22, gebouwd in 0.45.0): hakbijl gevonden; bouw een houthakkershut; je kunt maar 1 bijl dragen; leg je bijl in de hut. (Voor voorwerpen wijst de tutorial naar de kist bij je tent, die er vanaf het begin staat; de wapenkamer is de grote versie.)
- **Wachters in uitkijktorens** (gebouwd in 0.31.0): slapen overdag in de toren (eigen slaapplek), spotten 's nachts zombies (met een radio melden ze wat ze zien; zie "Wachttorens").
- **Scouts:** slapen overdag buiten de kaart en zoeken spullen of overlevenden verder weg. (Sinds 0.35.0 zijn er verkenners die grote groepen melden; spullen of overlevenden zoeken komt later.)
- **Omroepmast** (gebouwd in 0.32.0): zie hieronder (besluit 0.18.0).
- **Commandeur:** een overlevende die anderen vanzelf opdrachten geeft (bijvoorbeeld kogels halen, bewakers verdelen). (**Gebouwd in 0.36.0**: hij verdeelt de bewakers over de kanten waar zombies gespot zijn, met instructies en een specialiteit.)
- Werkplekken uitbouwen (meer dan 2 per gebouw), en overlevenden die hout naar het vuur brengen.

### Besloten voor later (december 2026, nog niet bouwen)

- **Muurtorens:** een houten toren voor 1 persoon, een stenen voor 2, groter te maken. Klein zicht; ze spotten zombies.
- **Overlevenden op de muur** met een geloot wapen (bijvoorbeeld een sniper: veel schade, lange herlaadtijd). Per persoon stel je in op welke zombies hij schiet: de sterkste, de snelste of die met het minste leven. (Sinds 0.36.0 kan dat voor alle bewakers samen, op het bord van de commandeur; per persoon komt later.)
- **Zombiesoorten** en een **bazenronde** met een enorme zombie. (**Gebouwd in 0.37.0**: renner, kolos en elke 10e nacht een baas.)
- **Seizoenen en winter** (in de winter geen bessen).
- **Het spel ook in het Engels**: gebouwd in 0.19.1 (`src/teksten/en.ts`, taalknop op het pauzebord).
- **Slaaphut:** een tent upgraden naar een houten hut, of met hout direct een hut plaatsen (**gebouwd in 0.33.0**). Gebouwen passen zich aan de omgeving aan.
- **Gebouwen krijgen een ander uiterlijk** (besluit 0.23.0; Mike komt erop terug). Sinds 0.24.0 erbij: Mike wil later verschillende maten gebouwen, en niet overal hetzelfde dak. **Klaar in 0.28.0** (zie het versielogboek). Nog open: de proviandhut groter maken, en een eigen tekening voor de brug.

### Fase 2: het kamp

- **Overlevenden op posten:** je zet overlevenden zelf op een post: houthakken, looten (spullen zoeken) of de muur bewaken.
- **Looten als taak voor overlevenden: alleen overdag** (besloten in 0.15.0). De held mag sinds 0.15.0 ook 's nachts looten; overlevenden doen het alleen overdag.
- **Muurwachten per kant:** wachten staan aan een kant van het kamp (links, rechts, boven of onder). De speler verplaatst ze.

### Fase 3: verdieping

- **Wisselende aanvallen:** zombies komen elke nacht van andere kanten en met een andere aanpak. (**Gebouwd in 0.34.0:** de nachtplanner.)
- **Radio (besloten):** overdag hoor je via de radio uit welke richting de horde komt (zie besluit 11).
- **Obstakels:** er staan obstakels in het terrein, en je kunt zelf obstakels bouwen om de routes van zombies te sturen.
- **Padzoeken:** zombies lopen om obstakels heen.
- **Zombiesoorten met eigen krachten:** bijvoorbeeld snel en zwak, of langzaam met veel leven. (**Gebouwd in 0.37.0**: de renner en de kolos.)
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

---

## Oud stappenplan (vervangen)

_Vervangen door hoofdstuk 3 na de koerswijziging. Stap 1 tot en met 8 en 9a hiervan zijn gebouwd._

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

