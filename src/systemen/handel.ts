// De handelaar (sinds 0.48.0, deel H): de spelregels, los van het tekenen (WERKAFSPRAKEN punt 10).
//
// Om de zoveel dagen komt er overdag een handelaar langs: hij loopt uit het bos naar het vuur, staat daar met een bordje
// "Handel volgt later" en vertrekt aan het eind van de dag weer. Waarmee je handelt, komt later.

/** Komt de handelaar op deze dag (vanafDag, en daarna om de elkeDagen dagen)? */
export function handelaarKomt(dag: number, vanafDag: number, elkeDagen: number): boolean {
  return dag >= vanafDag && (dag - vanafDag) % Math.max(1, elkeDagen) === 0;
}

/** Wat de handelaar nu doet: weg, onderweg naar het vuur, bij het vuur, of onderweg terug het bos in. */
export type HandelaarFase = 'weg' | 'komt' | 'staat' | 'gaat';

/**
 * Hoort de handelaar nu bij het vuur te zijn (overdag, op een dag dat hij komt, tussen zijn aankomst en zijn vertrek)?
 * `dagKlok`: seconden sinds het begin van de dag; `vertrekKlok`: wanneer hij weer gaat.
 */
export function handelaarHier(isDag: boolean, komtVandaag: boolean, dagKlok: number, komtSeconden: number, vertrekKlok: number): boolean {
  return isDag && komtVandaag && dagKlok >= komtSeconden && dagKlok < vertrekKlok;
}
