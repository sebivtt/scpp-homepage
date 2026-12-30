/**
 * Lesen und Schreiben einer Abschnitts-Datei für den Bearbeitungsbereich (SPT-02 Teil B, Issue #23). Aufbau der
 * Dateien: `docs/entscheidungen.md`, 05.12.2026, Nr. 3 (oben `title` und `position`, darunter der Text).
 * Bewusst ohne YAML-Paket: Der Bearbeitungsbereich ändert nur diese zwei Zeilen und den Text; alles andere im Kopf
 * der Datei (z. B. Erklärungen mit `#`, auch hinter einem Wert) bleibt Zeichen für Zeichen stehen. Ob die Datei
 * gültig ist, prüft danach der Bau mit Astro.
 */

/** Was der Bearbeitungsbereich von einem Abschnitt kennt. */
export interface SectionContent {
  title: string;
  position: number;
  body: string;
}

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;

// Wert in Anführungszeichen, dahinter höchstens ein Kommentar. Ein `#` innerhalb der Anführungszeichen gehört zum Wert.
// Vor einem Kommentar zählen in YAML nur Leerzeichen und Tabulator, kein geschütztes Leerzeichen.
const SINGLE_QUOTED = /^\s*'((?:[^']|'')*)'([ \t]+#.*|\s*)$/;
const DOUBLE_QUOTED = /^\s*("(?:[^"\\]|\\.)*")([ \t]+#.*|\s*)$/;

/**
 * Liest einen Wert in doppelten Anführungszeichen. YAML kennt darin seltene Schreibweisen, die JSON nicht kennt (z. B.
 * `\x20`); so ein Wert bleibt roh stehen, damit eine einzelne Zeile nicht das Laden aller Abschnitte aufhält.
 */
function readDoubleQuoted(quoted: string): string {
  try {
    return JSON.parse(quoted) as string;
  } catch {
    return quoted;
  }
}

/**
 * Liest einen YAML-Wert in einer Zeile wie Astro: ohne, mit einfachen oder mit doppelten Anführungszeichen. `comment`
 * ist ein Kommentar dahinter, samt dem Leerraum davor (z. B. ` # Info`), sonst leer.
 */
function readScalar(raw: string): { value: string; comment: string } {
  const single = raw.match(SINGLE_QUOTED);
  if (single) return { value: single[1].replaceAll("''", "'"), comment: single[2].trimEnd() };
  const double = raw.match(DOUBLE_QUOTED);
  if (double) return { value: readDoubleQuoted(double[1]), comment: double[2].trimEnd() };
  const comment = raw.match(/[ \t]+#.*$/)?.[0] ?? '';
  return { value: raw.slice(0, raw.length - comment.length).trim(), comment: comment.trimEnd() };
}

/** Zerlegt eine Zeile `title: …` oder `position: …` aus dem Kopf; `undefined` bei jeder anderen Zeile. */
function readField(line: string) {
  const field = line.match(/^(title|position):(.*)$/);
  return field ? { key: field[1] as 'title' | 'position', ...readScalar(field[2]) } : undefined;
}

/**
 * Schreibt eine Überschrift so, dass YAML sie als Text liest. Ohne Anführungszeichen bleibt sie nur, wenn sie mit einem
 * Buchstaben beginnt, bloß Buchstaben, Ziffern, Leerzeichen und `.,!?()–&+/-` enthält und kein Wort wie `yes` oder
 * `null` ist; alles andere (z. B. `2028 …` oder mit `:`) kommt in einfache Anführungszeichen, im Zweifel lieber zu oft.
 */
function writeTitle(title: string): string {
  const plain = title.replace(/\s+/g, ' ').trim();
  // Ohne Sonderzeichen bleibt die Zeile so lesbar wie in den bestehenden Dateien. Wörter, die YAML als Ja/Nein oder
  // „leer“ liest, und Zahlen am Anfang kommen in Anführungszeichen, damit die Überschrift Text bleibt.
  const readable = /^\p{L}[\p{L}\p{N} .,!?()–&+/-]*$/u.test(plain) && !/^(true|false|yes|no|on|off|null|y|n)$/i.test(plain);
  return readable ? plain : `'${plain.replaceAll("'", "''")}'`;
}

/** Zerlegt den Inhalt einer Abschnitts-Datei; ohne Kopf zwischen `---` gilt die Datei als kaputt. */
export function parseSectionFile(text: string): SectionContent {
  const match = text.replaceAll('\r\n', '\n').match(FRONT_MATTER);
  if (!match) throw new Error('Die Datei hat keinen Kopf mit Überschrift und Position.');
  const fields = new Map<string, string>();
  for (const line of match[1].split('\n')) {
    const field = readField(line);
    if (field) fields.set(field.key, field.value);
  }
  return { title: fields.get('title') ?? '', position: Number(fields.get('position')), body: match[2].trim() };
}

/**
 * Baut den Inhalt einer Abschnitts-Datei. Mit `original` bleiben dessen übrige Kopfzeilen stehen. Haben sich
 * Überschrift oder Position nicht geändert, bleibt auch ihre Zeile Zeichen für Zeichen; sonst wird sie neu geschrieben,
 * und ein Kommentar dahinter bleibt (#92). Fehlt eine der beiden, kommt sie dazu. Der Text wird nur außen getrimmt.
 */
export function writeSectionFile(section: SectionContent, original?: string): string {
  const head = original?.replaceAll('\r\n', '\n').match(FRONT_MATTER)?.[1].split('\n') ?? [];
  const lines = { title: `title: ${writeTitle(section.title)}`, position: `position: ${section.position}` };
  const missing = new Set(['title', 'position'] as const);
  const kept = head.map((line) => {
    const field = readField(line);
    if (!field) return line;
    missing.delete(field.key);
    const unchanged = field.key === 'title' ? field.value === section.title : Number(field.value) === section.position;
    return unchanged ? line : lines[field.key] + field.comment;
  });
  for (const key of missing) kept.push(lines[key]);
  return `---\n${kept.join('\n')}\n---\n\n${section.body.trim()}\n`;
}
