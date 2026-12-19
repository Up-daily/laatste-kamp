// De regels voor een feedbackbericht (sinds 0.22.0). Gedeeld door het spel (het bordje) en de Worker (het eindpunt),
// zodat beide precies hetzelfde controleren. Hier staat niets van de browser of van Phaser.
import { instellingen } from '../config/instellingen';

/** Wat het spel opstuurt en wat de server bewaart (plus de datum). Niets anders: geen e-mail, geen locatie. */
export interface FeedbackBericht {
  /** De suggestie zelf. */
  bericht: string;
  /** Leeg als de speler geen naam invult. */
  naam: string;
  /** Bijvoorbeeld "0.22.0". */
  versie: string;
  /** Bijvoorbeeld "dag 3" of "nacht 4". */
  moment: string;
  /** Grof soort apparaat, bijvoorbeeld "iPhone (app)" of "Android". */
  apparaat: string;
}

/** Wat erbij komt bij het versturen, alleen voor de spamgrens (niet bij het bericht bewaard). */
export interface FeedbackVerzending extends FeedbackBericht {
  /** Een willekeurige code van dit toestel (geen naam, geen nummer van de telefoon). */
  toestel: string;
}

export type Controle = { ok: true; bericht: FeedbackVerzending } | { ok: false; reden: 'leeg' | 'teLang' | 'fout' };

const KORT = 40;

/** Tekst inkorten en vreemde tekens (onzichtbare stuurtekens) weghalen; regels in het bericht mogen blijven. */
function schoon(waarde: unknown, max: number, regelsMogen = false): string | null {
  if (typeof waarde !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const zonder = waarde.replace(regelsMogen ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, '').trim();
  return [...zonder].length > max ? null : zonder;
}

/** Een getal of letters, kort: voor versie, moment, apparaat en toestelcode. */
function kort(waarde: unknown): string {
  return typeof waarde === 'string' ? schoon(waarde.slice(0, KORT), KORT) ?? '' : '';
}

/**
 * Controleert een bericht. Leeg bericht of te lang: afgekeurd. Een lege naam mag (niet verplicht).
 * Te lang telt in letters (een letter met een accent of een leesteken telt als één).
 */
export function controleer(invoer: unknown): Controle {
  if (typeof invoer !== 'object' || invoer === null) return { ok: false, reden: 'fout' };
  const ruw = invoer as Record<string, unknown>;
  const { maxTekens, maxNaam } = instellingen.feedback;
  if (typeof ruw.bericht !== 'string') return { ok: false, reden: 'fout' };
  const bericht = schoon(ruw.bericht, maxTekens, true);
  if (bericht === null) return { ok: false, reden: 'teLang' };
  if (bericht.length === 0) return { ok: false, reden: 'leeg' };
  const naam = ruw.naam === undefined || ruw.naam === null ? '' : schoon(ruw.naam, maxNaam);
  if (naam === null) return { ok: false, reden: 'teLang' };
  const toestel = kort(ruw.toestel);
  if (!toestel) return { ok: false, reden: 'fout' };
  return { ok: true, bericht: { bericht, naam, versie: kort(ruw.versie), moment: kort(ruw.moment), apparaat: kort(ruw.apparaat), toestel } };
}
