/**
 * Reihenfolge und Pflichtangaben der Abschnitte auf der Startseite (SPT-02 Teil A, Issue #22).
 */

/** Was die Startseite von einem Abschnitt braucht; passt zu den Einträgen aus `getCollection('sections')`. */
export interface SectionEntry {
  id: string;
  body?: string;
  filePath?: string;
  /** Der übersetzte Text, wie ihn die Startseite zeigt; nur beim Bau vorhanden, nicht im Bearbeitungsbereich. */
  rendered?: { html: string };
  data: { title: string; position: number };
}

/** Kennung von „Pisten-Bingo“: Dieser Abschnitt steht immer zuletzt (Klärung von #7 und #9). */
export const lastSectionId = 'bingo';

// Ein HTML-Element samt Angaben; ein „>“ innerhalb von Anführungszeichen beendet es nicht.
const htmlTag = /<(?:"[^"]*"|'[^']*'|[^'">])*>/g;

/**
 * Ob im übersetzten Text etwas zu sehen ist: ein Bild oder mindestens ein Buchstabe, eine Ziffer, ein Satzzeichen oder
 * ein Symbol. Leerraum, unsichtbare Zeichen und leere Elemente (z. B. ein Link ohne Linktext) zählen nicht.
 */
function showsSomething(html: string): boolean {
  return /<img\b/i.test(html) || /[\p{L}\p{N}\p{P}\p{S}]/u.test(html.replace(htmlTag, ''));
}

/**
 * Bringt die Abschnitte in die Reihenfolge der Startseite: nach Position, bei gleicher Position nach Kennung,
 * „Pisten-Bingo“ immer zuletzt. Bricht mit dem Dateinamen ab, wenn von einem Abschnitt nach dem Bau weder Text noch
 * Bild zu sehen wäre, auch wenn in der Datei etwas steht, z. B. nur eine Trennlinie (#92); so geht nie ein leerer
 * Abschnitt online (eine fehlende Überschrift meldet schon Astro beim Lesen der Datei). Im Bearbeitungsbereich gibt es
 * keinen übersetzten Text; dort zählt der Text der Datei.
 */
export function orderSections<T extends SectionEntry>(entries: T[]): T[] {
  for (const entry of entries) {
    const filled = entry.rendered ? showsSomething(entry.rendered.html) : Boolean(entry.body?.trim());
    if (!filled) {
      throw new Error(`Der Text fehlt im Abschnitt ${entry.filePath ?? entry.id}. Bitte unter der Überschrift Text ergänzen.`);
    }
  }
  const isLast = (entry: T) => entry.id === lastSectionId;
  const sorted = entries
    .filter((entry) => !isLast(entry))
    .sort((a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id));
  return [...sorted, ...entries.filter(isLast)];
}
