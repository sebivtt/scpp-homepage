/**
 * Knöpfe für die Gestaltung im Text des Bearbeitungsbereichs (SPT-02 Teil B, Issue #23): fett, kursiv, Link und
 * Aufzählung, so wie sie die Startseite darstellt (`src/lib/plain-markdown.ts`). Einen Knopf für Bilder gibt es noch nicht; er kommt mit #33.
 * Jede Funktion bekommt den Text und die Auswahl und gibt den neuen Text mit der neuen Auswahl zurück.
 */

/** Text eines Feldes mit markiertem Bereich (Anfang und Ende als Zeichenstelle). */
export interface Edit {
  text: string;
  start: number;
  end: number;
}

/** Setzt `mark` vor und hinter die Auswahl (`**` für fett, `_` für kursiv); ohne Auswahl um ein Platzhalterwort. */
export function wrapSelection({ text, start, end }: Edit, mark: string, placeholder: string): Edit {
  const inner = text.slice(start, end) || placeholder;
  const result = `${text.slice(0, start)}${mark}${inner}${mark}${text.slice(end)}`;
  return { text: result, start: start + mark.length, end: start + mark.length + inner.length };
}

/** Macht aus der Auswahl einen Link; markiert danach `https://`, damit man die Adresse gleich eintippen kann. */
export function insertLink({ text, start, end }: Edit): Edit {
  const label = text.slice(start, end) || 'Linktext';
  const before = `${text.slice(0, start)}[${label}](`;
  const address = 'https://';
  return { text: `${before}${address})${text.slice(end)}`, start: before.length, end: before.length + address.length };
}

/** Setzt „- “ vor jede Zeile der Auswahl (oder die Zeile mit der Schreibmarke), die noch kein Aufzählungspunkt ist. */
export function bulletLines({ text, start, end }: Edit): Edit {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = text.indexOf('\n', end);
  const to = lineEnd < 0 ? text.length : lineEnd;
  const lines = text
    .slice(from, to)
    .split('\n')
    .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
    .join('\n');
  const result = text.slice(0, from) + lines + text.slice(to);
  const cursor = from + lines.length;
  return { text: result, start: cursor, end: cursor };
}
