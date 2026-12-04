// Vorläufige Nachzeichnung des Vereinslogos (Issue #4); das echte Logo ersetzt sie später (#17).
// Der Berg steht nur hier, damit Logo im Kopf und Symbol im Browser-Tab nicht auseinanderlaufen.

/** Umriss des Bergs mit drei Gipfeln, als Linie gezeichnet; Koordinaten im Logo von 240 × 160. */
export const MOUNTAIN_OUTLINE = 'M30 72 L72 38 L90 52 L120 14 L152 46 L170 32 L210 72';

/** Schneekante am Hauptgipfel. */
export const MOUNTAIN_SNOW = 'M107 31 L114 37 L120 31 L126 37 L133 31';

/**
 * Symbol für den Browser-Tab: nur der Berg, in Karamell, quadratisch zugeschnitten.
 * Die Linie ist dicker als im Logo, damit sie in 16 × 16 Pixeln noch zu erkennen ist.
 */
export function faviconSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="24 -48 192 192">',
    // Gleich --caramel in src/styles/theme.css: Eine eigene SVG-Datei kann die Farbnamen der Seite nicht lesen.
    '<g fill="none" stroke="#b2855b" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">',
    `<path d="${MOUNTAIN_OUTLINE}"/>`,
    '</g>',
    '</svg>',
  ].join('');
}
