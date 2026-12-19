# Feedback van spelers (sinds 0.22.0)

Spelers sturen een idee of opmerking via het pauzebord ("Feedback"). Zo komt het binnen en zo lees je het.

## Hoe het werkt

1. Het spel stuurt het bericht naar `/api/feedback` op dezelfde site.
2. Daar draait een klein stukje servercode, `worker/index.ts`. Het draait alleen voor adressen die met `/api/` beginnen. Alle andere adressen (het spel zelf) stuurt Cloudflare rechtstreeks uit `dist`, net als vroeger.
3. De Worker controleert het bericht:
   - leeg of langer dan 1000 tekens: afgekeurd;
   - meer dan 3 berichten per toestel per uur: "Even wachten";
   - meer dan 300 per dag van iedereen samen: ook "Even wachten" (een noodrem tegen een vloed).
4. Is alles goed, dan bewaart de Worker het bericht in een kleine D1-database (`laatste-kamp-feedback`).
5. Geen internet? Dan blijft het bericht op de telefoon en gaat het later alsnog.

**Wat er bewaard wordt:**
- het bericht;
- de naam, als de speler die invult;
- de versie;
- "dag N" of "nacht N";
- een grof soort apparaat (bijvoorbeeld "iPhone (app)").

Geen e-mail, geen locatie, geen IP-adres.

Voor de spamgrens maakt elk toestel één keer een willekeurige code. Die code staat los van de berichten, alleen met de tijd erbij, en wordt na een dag weggegooid.

**Waarom D1 en niet KV:** de spamgrens is een simpele telling ("hoeveel berichten van dit toestel in het laatste uur"). Met D1 is dat één vraag aan de database, en uitlezen "alles na nummer 12" ook. KV kan dat niet goed tellen en werkt een paar seconden achter. Beide zijn gratis voor zo weinig berichten.

**Aanmaken:** de database maakt Cloudflare zelf aan bij de eerste deploy na het samenvoegen. In `wrangler.jsonc` staat geen `database_id`; dan maakt wrangler hem automatisch en gebruikt hem daarna steeds opnieuw. De tabellen maakt de Worker zelf bij het eerste bericht. Er hoeft niemand bij Cloudflare in te loggen of iets met de hand te doen, behalve de leessleutel hieronder.

## De leessleutel (één keer instellen)

Uitlezen kan alleen met een geheime sleutel. Die staat op twee plekken: bij Cloudflare en in een bestand op jouw computer. Nooit in de code en nooit in de chat. Zolang de sleutel niet in Cloudflare staat, bestaat het uitleesadres niet (alleen versturen werkt dan).

1. Maak de sleutel op je computer. Dit commando zet hem in een bestand en op het klembord, zonder hem te tonen:

   ```powershell
   $map = "$env:USERPROFILE\Laatste-kamp-geheimen"; New-Item -ItemType Directory -Force $map | Out-Null; $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b).TrimEnd('=').Replace('+','-').Replace('/','_') | Set-Content -NoNewline -Encoding ascii "$map\feedback-sleutel.txt"; Get-Content "$map\feedback-sleutel.txt" | Set-Clipboard
   ```

2. Ga in Cloudflare naar **Workers & Pages**, project **laatste-kamp**, **Settings**, **Variables and Secrets**. Kies **Add**, type **Secret**, naam `FEEDBACK_LEESSLEUTEL`. Plak de waarde (staat op je klembord) en sla op.
3. Klaar. Wil je de sleutel liever in een andere map met geheimen? Zet dan het pad in de omgevingsvariabele `LK_FEEDBACK_SLEUTEL_BESTAND`.

## Uitlezen

```powershell
npm run feedback
```

- Alle nieuwe berichten komen in `_verslag/FEEDBACK.md` (nieuwste bovenaan, met datum, naam, versie, dag of nacht en apparaat). Nieuwe berichten staan erbij gemarkeerd met "(nieuw)".
- Wat al opgehaald is, staat in `_verslag/feedback.json`. De volgende keer komen alleen de nieuwe berichten erbij.
- `_verslag/` gaat niet in git.
- Op de server wordt niets weggehaald.

## Lokaal testen (zonder Cloudflare)

1. `npm run build`
2. `npx wrangler dev --local --var FEEDBACK_LEESSLEUTEL:proef` (een database op deze computer, in `.wrangler/`)
3. Speel op `http://localhost:8787`.
4. Uitlezen met `LK_ADRES=http://127.0.0.1:8787` en `LK_FEEDBACK_SLEUTEL=proef`.

Gooi daarna `_verslag/feedback.json` weg, anders denkt het commando dat de proefberichten al opgehaald zijn.
