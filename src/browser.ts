// Zorgt dat de browser niet inzoomt, scrollt of menu's toont als je het scherm aanraakt.

export function blokkeerBrowserGebaren(): void {
  const stop = (e: Event): void => e.preventDefault();
  const actief = { passive: false } as const;

  // Inzoomen met twee vingers (iPhone).
  document.addEventListener('gesturestart', stop, actief);
  document.addEventListener('gesturechange', stop, actief);
  document.addEventListener('gestureend', stop, actief);
  // Meescrollen en trekken-om-te-verversen.
  document.addEventListener('touchmove', stop, actief);
  // Dubbeltikken om in te zoomen.
  document.addEventListener('dblclick', stop, actief);
  // Lang drukken (menu met "kopiëren" en dergelijke).
  document.addEventListener('contextmenu', stop);
}
