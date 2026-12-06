/**
 * Bilder in Abschnitten der Startseite (Issue #32, Teil A von #25): wo sie liegen, welche Dateien zählen und wie viele
 * ein Abschnitt haben darf. Dieselbe Regel entscheidet, welche Bilder die Startseite zeigt (`plain-markdown.ts`) und
 * welche Bilddateien die automatische Übernahme als „nur Texte“ zählt (`redaktion/auto-merge.ts`).
 * Warum so: `docs/entscheidungen.md`, Eintrag zu #32.
 */

/** Unterordner im Ordner der Abschnitte, in dem die Bilder liegen; im Text steht `bilder/<datei>`. */
export const IMAGE_DIR = 'bilder';

/** Höchstens so viele Bilder je Abschnitt (Klärung von #25, Frage 3). */
export const MAX_IMAGES_PER_SECTION = 3;

// Nur einfache Dateinamen (Buchstaben, Ziffern, Punkt, Strich, Unterstrich; nicht mit Punkt am Anfang) mit einer
// Endung für JPEG, PNG oder WebP. Ohne Unterordner, Leerzeichen und kodierte Zeichen kann ein Name nie aus dem Ordner
// herausführen (z. B. mit `..` oder `%2F`).
const imageName = /^[a-z0-9_-][a-z0-9._-]*\.(jpe?g|png|webp)$/i;

/** Ob `name` ein erlaubter Name einer Bilddatei im Bilder-Ordner ist (nur der Dateiname, ohne Ordner). */
export function isImageFileName(name: string): boolean {
  return imageName.test(name);
}

/** Ob die Adresse eines Bildes im Text auf eine Datei im Bilder-Ordner zeigt, genau in der Form `bilder/<datei>`. */
export function isSectionImageUrl(url: string): boolean {
  return url.startsWith(`${IMAGE_DIR}/`) && isImageFileName(url.slice(IMAGE_DIR.length + 1));
}
