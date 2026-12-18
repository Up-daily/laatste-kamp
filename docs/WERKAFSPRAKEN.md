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
4. **Versienummer** 0.STAP.REPARATIE in `package.json`: een nieuwe stap = middelste getal +1, een reparatie = laatste getal +1.
5. **Testen.**
   - Bouwen (`npm run build`) en de stijlcontrole (`npm run stijl`) moeten slagen.
   - De automatische tests (`npm run test`, sinds 0.19.1) moeten slagen voordat je samenvoegt. Ze spelen het echte spel zonder scherm (map `tests/`). Gaat een test mis door een echte fout in het spel, meld die dan in het verslag. Verandert een spelregel bewust, pas dan de test mee aan.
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
   - Hooguit 60 beelden per seconde (`zuinig.beeldenPerSeconde`), gelijkmatig verdeeld over de beelden van het scherm (op 120 Hz precies elk tweede beeld).
   - Het rekenbudget per beeld staat in de instellingen (`zuinig.rekenBudgetMs`, gemiddeld, gemeten op de testcomputer). Het is zo gekozen dat 60 beelden per seconde op een telefoon haalbaar blijft: een telefoon is 3 à 4 keer trager en een beeld duurt daar 16,7 ms. Pieken mogen niet boven het dubbele van het budget komen. Komt een stap daarboven, dan waarschuw je.
   - Kies altijd de zuinigste oplossing die goed werkt.
9. **Afgekapt?** Controleer altijd of de opdracht eindigt met "EINDE OPDRACHT". Zo niet: stop en meld dat hij is afgekapt.
