// De hongerbalk (sinds 0.15.0). Iedereen (de held en elke overlevende) heeft er één.
// Na het eten is hij vol (1); daarna zakt hij langzaam leeg, in instellingen.honger.balkSeconden. Leeg (0) = honger,
// en vanaf dat moment telt `leeg` hoe lang die honger al duurt (de held wordt zwakker, een overlevende sterft na
// instellingen.honger.sterfSeconden). Eten zet de balk weer vol en de honger is weg.

import { instellingen } from '../config/instellingen';

export interface Hongerbalk {
  /** Hoe vol (0 tot 1). */
  balk: number;
  /** Seconden sinds de balk leeg is, of -1 als hij nog niet leeg is. */
  leeg: number;
}

export function volleBalk(): Hongerbalk {
  return { balk: 1, leeg: -1 };
}

/**
 * De balk zakt `dt` seconden. Geeft true op het moment dat hij leeg raakt (de honger begint). `tempo`: hoe snel hij
 * zakt (sinds 0.36.0: een zuinige commandeur maakt het langzamer); de tijd tot de dood bij honger blijft gelijk.
 */
export function zakHonger(h: Hongerbalk, dt: number, tempo = 1): boolean {
  if (h.leeg >= 0) {
    h.leeg += dt;
    return false;
  }
  h.balk = Math.max(0, h.balk - (dt * tempo) / instellingen.honger.balkSeconden);
  if (h.balk > 0) return false;
  h.leeg = 0;
  return true;
}

/** Gegeten: de balk is weer vol. */
export function eet(h: Hongerbalk): void {
  h.balk = 1;
  h.leeg = -1;
}

/** Heeft hij honger (de balk is leeg)? */
export function heeftHonger(h: Hongerbalk): boolean {
  return h.leeg >= 0;
}

/** Testmenu: de balk bijna leeg (over een paar seconden begint de honger). */
export function bijnaLeeg(h: Hongerbalk, seconden = 6): void {
  h.balk = Math.min(h.balk, seconden / instellingen.honger.balkSeconden);
  h.leeg = -1;
}
