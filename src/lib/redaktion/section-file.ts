/**
 * Lesen und Schreiben einer Abschnitts-Datei für den Bearbeitungsbereich (SPT-02 Teil B, Issue #23). Aufbau der
 * Dateien: `docs/entscheidungen.md`, 05.12.2026, Nr. 3 (oben `title` und `position`, darunter der Text).
 * Bewusst ohne YAML-Paket: Der Bearbeitungsbereich ändert nur diese zwei Zeilen und den Text; alles andere im Kopf
 * der Datei (z. B. Erklärungen mit `#`) bleibt Zeichen für Zeichen stehen. Ob die Datei gültig ist, prüft danach der
 * Bau mit Astro.
 */

/** Was der Bearbeitungsbereich von einem Abschnitt kennt. */
export interface SectionContent {
  title: string;
  position: number;
  body: string;
}

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;

/** Liest einen YAML-Wert in einer Zeile: ohne, mit einfachen oder mit doppelten Anführungszeichen. */
function readScalar(raw: string): string {
  const value = raw.trim();
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) return value.slice(1, -1).replaceAll("''", "'");
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) return JSON.parse(value) as string;
  return value.replace(/\s+#.*$/, '');
}

/** Schreibt eine Überschrift so, dass YAML sie als Text liest; mit `:`, `#` oder `-` am Anfang in einfachen Anführungszeichen. */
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
    const field = line.match(/^(title|position):(.*)$/);
    if (field) fields.set(field[1], readScalar(field[2]));
  }
  return { title: fields.get('title') ?? '', position: Number(fields.get('position')), body: match[2].trim() };
}

/**
 * Baut den Inhalt einer Abschnitts-Datei. Mit `original` bleiben dessen übrige Kopfzeilen stehen; Überschrift und
 * Position werden ersetzt (oder ergänzt, falls sie fehlen). Der Text wird nicht verändert, nur außen getrimmt.
 */
export function writeSectionFile(section: SectionContent, original?: string): string {
  const head = original?.replaceAll('\r\n', '\n').match(FRONT_MATTER)?.[1].split('\n') ?? [];
  const lines = { title: `title: ${writeTitle(section.title)}`, position: `position: ${section.position}` };
  const kept = head.map((line) => {
    const key = line.match(/^(title|position):/)?.[1] as keyof typeof lines | undefined;
    return key ? lines[key] : line;
  });
  for (const key of ['title', 'position'] as const) if (!kept.includes(lines[key])) kept.push(lines[key]);
  return `---\n${kept.join('\n')}\n---\n\n${section.body.trim()}\n`;
}
