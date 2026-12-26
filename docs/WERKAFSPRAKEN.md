# Laatste Kamp: vaste werkafspraken

Een opdracht kan kort zijn: "Volg docs/WERKAFSPRAKEN.md". Dan gelden deze regels.

1. **Begin.** Lees eerst `docs/PLAN.md`. Werk op een eigen branch vanaf de nieuwste main.
2. **Grenzen.**
   - Niets verwijderen zonder toestemming (behalve wat in de opdracht staat).
   - Geen geheimen, sleutels of wachtwoorden.
   - Zuinig met verbruik.
   - Bouw niets uit latere stappen.
3. **Waar dingen staan.**
   - Alle spelwaarden in het instellingenbestand (`src/config/instellingen.ts`).
   - Alle teksten in `src/teksten/nl.ts`, en sinds 0.19.1 dezelfde tekst in het Engels in `src/teksten/en.ts` (de code haalt ze uit `src/teksten/taal.ts`).
   - Alle kleuren uit het palet.
   - Tekst moet altijd binnen knoppen en borden passen, in beide talen.
4. **Versienummer** 0.STAP.REPARATIE in `package.json`: een nieuwe stap = middelste getal +1, een reparatie = laatste getal +1. Elke nieuwe versie krijgt een blok bovenaan in `src/teksten/nieuws.ts` ("Wat is er nieuw" op het pauzebord): 1 tot 3 korte regels voor spelers, in het Nederlands én het Engels, zonder technische woorden. Kleine reparaties mogen samen als "Kleine fouten opgelost".
5. **Testen.**
   - Bouwen (`npm run build`) en de stijlcontrole (`npm run stijl`) moeten slagen.
   - De automatische tests (`npm run test`, sinds 0.19.1) moeten slagen voordat je samenvoegt. Ze spelen het echte spel zonder scherm (map `tests/`). Gaat een test mis door een echte fout in het spel, meld die dan in het verslag. Verandert een spelregel bewust, pas dan de test mee aan.
   - Een test hangt niet af van de echte klok of van geluk (sinds 0.55.0), zodat hij ook slaagt als de computer druk is: het toeval ligt vast (`tests/opzet.ts`), en `stap(n)` speelt beelden, ook voor bewegingen. Wacht dus nooit met `setTimeout` op iets in het spel.
   - Test in de browser op telefoonformaat, met aanraken.
   - Schermafbeeldingen in `_verslag/`.
6. **Samenvoegen.**
   - Slaagt alles, dan zelf samenvoegen in main en pushen.
   - Alleen git in deze map, de GitHub-inlog niet veranderen, nooit force push.
   - Lukt dat niet zonder problemen: stop en meld het.
   - Uitzondering: bij "alleen plannen" niet zelf samenvoegen.
7. **Verslag** in de chat én in `_verslag/LAATSTE.md` (overschrijven), kort en in eenvoudig Nederlands:
   - wat is klaar;
   - is het samengevoegd en welke versie staat online;
   - wat kan ik testen op mijn telefoon en hoe;
   - wat niet lukte of waar je twijfelt.
8. **Zuinig is verplicht** (harde eis: de telefoon mag niet warm worden en de batterij niet snel leeglopen).
   - Na elke stap meet je het rekenwerk per beeld (snelheidsmeter in testmodus, en de "Zware test") en meld je het in het verslag.
   - **Warmtebudget (sinds 0.57.0): elke nieuwe functie blijft binnen het warmtebudget.** Een telefoon wordt heet van wat de grafische chip schildert, en daarna pas van het rekenwerk. Schilderen = beeldpunten x lagen x beelden per seconde. De grenzen staan in `instellingen.warmte` en gelden voor een vol kamp op een iPhone-scherm met "Batterij sparen" aan (30 beelden, scherpte 2) en een 4 keer tragere processor:

     | | lagen per beeld | miljoen beeldpunten per seconde | rekenwerk (ms per seconde) |
     |---|---|---|---|
     | overdag, hooguit | 3 | 120 | 180 |
     | 's nachts met 200 zombies, hooguit | 3,9 | 155 | 280 |
     | gemeten in 0.57.0, overdag | 1,8 tot 2,2 (dicht bos 2,7) | 70 tot 90 (dicht bos 108) | 90 tot 140 |
     | gemeten in 0.57.0, 's nachts | 3,6 | 140 | 210 |
     | ter vergelijking 0.56.0 | 6 tot 7 | ruim 1000 | 280 tot 400 |

     Op 2x snelheid mag het rekenwerk twee keer zoveel zijn. `npm run telefoon` meet dit en zegt of het erbinnen blijft; de lagen worden geteld, dus die zijn elke keer hetzelfde. Komt een stap erboven, dan maak je hem eerst zuiniger. Lukt dat niet, dan gaat hij er niet in zonder dat Mike het weet.
   - Wat veel warmte kost: een vlak over het hele scherm (een kleur, waas of gloed: één laag erbij), veel grote doorzichtige plaatjes over elkaar, elk beeld van tekenvel wisselen, en plaatjes schilderen terwijl je loopt. Daarom: wat stilligt op de grond gaat op het grondvel (`grondvelVan(scene).leg(...)`, `src/uiterlijk/grondvel.ts`), een kleur over alles gaat in het tekenprogramma (`daglicht.ts`), en schilderen doe je vooraf of als het beeld stilstaat.
   - Alles moet ook goed werken met 30 beelden per seconde: reken met de tijd (`dt`), nooit met "elk beeld een beetje". De spelregels lopen in stappen van hooguit `zuinig.stapSeconden`.
   - Meten op de computer: `npm run build` en dan `npm run telefoon` (sinds 0.56.0). Dat opent een eigen, onzichtbare browser met een iPhone-scherm en een 4 keer tragere processor, en meet het rekenwerk en (sinds 0.57.0) het werk van de grafische chip. Met `npm run telefoon -- --oud <map met een oudere bouw>` meet je oud en nieuw naast elkaar: alleen zo weet je zeker dat iets lichter of zwaarder is. Uitleg staat boven in `scripts/telefoon-check.mjs`.
   - Hooguit 60 beelden per seconde (`zuinig.beeldenPerSeconde`), gelijkmatig verdeeld over de beelden van het scherm (op 120 Hz precies elk tweede beeld). Met "Batterij sparen" (sinds 0.57.0, op een telefoon standaard aan) 30 (`zuinig.spaarBeelden`).
   - Het rekenbudget per beeld staat in de instellingen (`zuinig.rekenBudgetMs`, gemiddeld, gemeten op de testcomputer). Het is zo gekozen dat 60 beelden per seconde op een telefoon haalbaar blijft: een telefoon is 3 à 4 keer trager en een beeld duurt daar 16,7 ms. Pieken mogen niet boven het dubbele van het budget komen. Komt een stap daarboven, dan waarschuw je.
   - Kies altijd de zuinigste oplossing die goed werkt.
   - Werk voor veel dingen tegelijk (zombies, overlevenden) staat in een eigen functie per ding, niet in één lange functie die één keer per beeld draait. Zo'n lange functie valt in de browser steeds terug op trage code. (Sinds 0.56.0: bij de zombies gebeurde dat ruim 30 keer per seconde. Alleen het opsplitsen maakte een nacht met 200 zombies ongeveer een tiende lichter, met precies dezelfde regels.)
   - Geen cirkels, bogen of ronde hoeken (`fillCircle`, `fillRoundedRect`, `arc`) in een Graphics die in beeld blijft: Phaser rekent die elk beeld opnieuw uit (honderd stukjes per boog). Gebruik een vast plaatje (`rondPlaatje` in `src/uiterlijk/iconen.ts`) of een veelhoek. (Sinds 0.52.0: één klein knopje met ronde hoeken kostte ongeveer 0,6 ms per beeld.)
9. **Afgekapt?** Controleer altijd of de opdracht eindigt met "EINDE OPDRACHT". Zo niet: stop en meld dat hij is afgekapt.
10. **Rekening houden met multiplayer** (besluit Mike, december 2026; zie `docs/MULTIPLAYER.md`, deel 5b). Voor alle nieuwe code:
    1. Nieuwe spelregels in gewone TypeScript, zonder Phaser: het tekenen roept de regels aan, niet andersom. Een nieuwe regel moet te testen zijn zonder scherm.
    2. Toeval uit één bron met een zaadje, niet `Math.random`. Bestaande plekken bouwen we om als we er toch zijn.
    3. Tijd uit de spelklok: geen `Date.now()` of tijd van de scène in spelregels.
    4. Elk nieuw ding (gebouw, overlevende, lichaam) krijgt een vast id.
    5. Toestand als gewone gegevens in gewone velden, niet alleen in een Phaser-plaatje.
    6. Handelingen als opdracht: een knop roept één functie aan met een korte opdracht, en die functie doet de regels.
    7. Niet uitgaan van één held: "de held die dit doet" is invoer, niet `spel.held`.
    8. Nooit vanuit spelregels het scherm lezen (geen camera, schermpunten of HUD).
11. **Geheugen: denk aan de iPhone** (sinds 0.32.1, na de crash op de iPhone). Nieuwe grote plaatjes of canvassen controleer je altijd op de grenzen van een iPhone:
    - één plaatje hooguit 4096 x 4096 beeldpunten (16,7 miljoen; `geheugen.maxZijde` en `geheugen.maxBeeldpunten`), anders blijft het op de iPhone leeg;
    - alle plaatjes samen onder `geheugen.totaalMB`. Een plaatje kost breedte x hoogte x 4 bytes, en met de grafische chip vaak nog eens zoveel. De snelheidsmeter in testmodus toont het ("plaatjes ... MB") en `tests/geheugen-0321.test.ts` bewaakt het;
    - let op verborgen doeken: een herhaald vlak (TileSprite), een tekst en een tekenvel maken elk een eigen doek zo groot als zijzelf;
    - tijdelijke doeken meteen vrijgeven (breedte en hoogte op 0);
    - meld het geheugen vóór en na in het verslag, gemeten met de scherpte van een iPhone (3 keer);
    - is het krap, dan liever iets minder scherp dan een spel dat niet start.
