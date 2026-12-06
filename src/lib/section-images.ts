/**
 * Bilder in Abschnitten der Startseite (Issue #32, Teil A von #25): wo sie liegen, welche Dateien zählen und wie viele
 * ein Abschnitt haben darf. Dieselbe Regel entscheidet, welche Bilder die Startseite zeigt (`plain-markdown.ts`) und
 * welche Bilddateien die automatische Übernahme als „nur Texte“ zählt (`redaktion/auto-merge.ts`); der
 * Bearbeitungsbereich zählt damit die Bilder je Abschnitt (#33).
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

// Ein Bild im Markdown-Text: `![Beschreibung](adresse)` oder `![…](<adresse> "Titel")`; in der Beschreibung dürfen
// geschützte Zeichen wie `\]` und Klammerpaare wie `[2027]` stehen (unabhängige Prüfung zu #33, Befund 2).
// Bewusst einfacher als der Übersetzer beim Bau: Der Bearbeitungsbereich braucht das nur zum Zählen (S7) und um zu
// erkennen, welche Bilddateien nicht mehr gebraucht werden (#33, S4, S5).
const imageInText = /!\[(?:\\.|\[(?:\\.|[^\\\]])*\]|[^\\\]])*\]\(\s*<?([^\s<>()]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;

/** Die Dateinamen der Bilder aus dem Bilder-Ordner, die im Text eines Abschnitts stehen, in ihrer Reihenfolge. */
export function sectionImageNames(markdown: string): string[] {
  return [...markdown.matchAll(imageInText)]
    .map((match) => match[1])
    .filter(isSectionImageUrl)
    .map((url) => url.slice(IMAGE_DIR.length + 1));
}
