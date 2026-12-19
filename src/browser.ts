// Zorgt dat de browser niet inzoomt, scrollt, ververst of terugveegt als je het scherm aanraakt.
// Uitzondering (sinds 0.22.0): tekstvakken (het feedbackbordje). Daar moet de browser het tikken zelf doen, anders
// komt het toetsenbord niet tevoorschijn en kun je niet plakken of de cursor verplaatsen.
import { isInvoer } from './menu/Invoervelden';

export function blokkeerBrowserGebaren(): void {
  const stop = (e: Event): void => {
    if (isInvoer(e.target)) return;
    if (e.cancelable) e.preventDefault();
  };
  const actief = { passive: false } as const;

  // Inzoomen met twee vingers (iPhone).
  document.addEventListener('gesturestart', stop, actief);
  document.addEventListener('gesturechange', stop, actief);
  document.addEventListener('gestureend', stop, actief);
  // Aanraken en slepen: geen scrollen, geen trekken-om-te-verversen, geen veeg vanaf de rand.
  document.addEventListener('touchstart', stop, actief);
  document.addEventListener('touchmove', stop, actief);
  // Dubbeltikken om in te zoomen.
  document.addEventListener('dblclick', stop, actief);
  // Lang drukken (menu met "kopiëren" en dergelijke).
  document.addEventListener('contextmenu', stop);

  houdTerugVegenTegen();
}

/**
 * Terugvegen (of de terugknop) zou het spel verlaten. Daarom zetten we één extra stap
 * in de geschiedenis van de browser. Veeg je terug, dan kom je weer in het spel.
 */
function houdTerugVegenTegen(): void {
  const stap = { laatsteKamp: true };
  history.pushState(stap, '');
  window.addEventListener('popstate', () => history.pushState(stap, ''));
}
