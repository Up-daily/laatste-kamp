// Taakgebouwen en taken (sinds 0.21.0, takensysteem deel 1): de soorten, los van de rest, zodat zowel het tekenen
// (vormen.ts) als de bouwwerken en de overlevenden ze kunnen gebruiken.

/** De taakgebouwen (sinds 0.49.0, deel I, ook de steengroeve). */
export const TAAK_SOORTEN = ['houthakkershut', 'werkplaats', 'barak', 'verzamelpost', 'steengroeve'] as const;
export type TaakSoort = (typeof TAAK_SOORTEN)[number];

/**
 * Een klein huisje (vast, met een strook vóór de ingang, draaibaar): de wapenkamer en de taakgebouwen. Sinds 0.32.0 ook
 * de omroepmast (vast en draaibaar, maar zonder ingang), sinds 0.48.0 (deel H) het radiostation (ook zonder strook), en
 * sinds 0.49.0 (deel I) je eigen woning (een erf met een hek, zonder strook).
 */
export type HuisSoort = 'wapenkamer' | TaakSoort | 'omroepmast' | 'radiostation' | 'woning';

/**
 * De taak die bij een taakgebouw hoort; de wachter (sinds 0.31.0) hoort bij de uitkijktoren. De verkenner (sinds 0.35.0)
 * werkt in geen gebouw: hij verkent één kant van de kaart (je stelt hem aan bij de verzamelpost). De commandeur (sinds
 * 0.36.0) ook niet: je promoveert hem bij de barak.
 */
export type Baan = 'houthakker' | 'bouwer' | 'bewaker' | 'looter' | 'wachter' | 'verkenner' | 'commandeur' | 'steenhouwer';

export const baanVan: Readonly<Record<TaakSoort, Baan>> = {
  houthakkershut: 'houthakker',
  werkplaats: 'bouwer',
  barak: 'bewaker',
  verzamelpost: 'looter',
  steengroeve: 'steenhouwer',
};

export function isTaak(soort: string): soort is TaakSoort {
  return (TAAK_SOORTEN as readonly string[]).includes(soort);
}

export function isHuis(soort: string): soort is HuisSoort {
  return soort === 'wapenkamer' || soort === 'omroepmast' || soort === 'radiostation' || soort === 'woning' || isTaak(soort);
}

/** Een gebouw waar je iemand aan het werk zet (sinds 0.31.0): de taakgebouwen en de uitkijktoren (de wachter). */
export type WerkSoort = TaakSoort | 'uitkijktoren';

export function isWerkplek(soort: string): soort is WerkSoort {
  return soort === 'uitkijktoren' || isTaak(soort);
}

/** De taak in dit gebouw. */
export function baanIn(soort: WerkSoort): Baan {
  return soort === 'uitkijktoren' ? 'wachter' : baanVan[soort];
}

/**
 * Werkt deze taak 's nachts (en slaapt hij overdag)? De bewaker, (sinds 0.31.0) de wachter, (0.35.0) de verkenner en
 * (0.36.0) de commandeur.
 */
export function isNachtBaan(baan: Baan | null): boolean {
  return baan === 'bewaker' || baan === 'wachter' || baan === 'verkenner' || baan === 'commandeur';
}
