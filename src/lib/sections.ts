/**
 * Reihenfolge und Pflichtangaben der Abschnitte auf der Startseite (SPT-02 Teil A, Issue #22).
 */

/** Was die Startseite von einem Abschnitt braucht; passt zu den Einträgen aus `getCollection('sections')`. */
export interface SectionEntry {
  id: string;
  body?: string;
  filePath?: string;
  data: { title: string; position: number };
}

/** Kennung von „Pisten-Bingo“: Dieser Abschnitt steht immer zuletzt (Klärung von #7 und #9). */
export const lastSectionId = 'bingo';

/**
 * Bringt die Abschnitte in die Reihenfolge der Startseite: nach Position, bei gleicher Position nach Kennung,
 * „Pisten-Bingo“ immer zuletzt. Bricht mit dem Dateinamen ab, wenn ein Text leer ist, damit nie ein leerer
 * Abschnitt online geht (eine fehlende Überschrift meldet schon Astro beim Lesen der Datei).
 */
export function orderSections<T extends SectionEntry>(entries: T[]): T[] {
  for (const entry of entries) {
    if (!entry.body?.trim()) {
      throw new Error(`Der Text fehlt im Abschnitt ${entry.filePath ?? entry.id}. Bitte unter der Überschrift Text ergänzen.`);
    }
  }
  const isLast = (entry: T) => entry.id === lastSectionId;
  const sorted = entries
    .filter((entry) => !isLast(entry))
    .sort((a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id));
  return [...sorted, ...entries.filter(isLast)];
}
