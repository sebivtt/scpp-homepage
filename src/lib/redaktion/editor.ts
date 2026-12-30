/**
 * Regeln hinter den Knöpfen des Bearbeitungsbereichs (SPT-02 Teil B, Issue #23, Szenarien S4–S7, S10, S13, S16 aus
 * #9): Abschnitte anlegen, löschen, verschieben, Pflichtangaben prüfen und daraus die zu schreibenden Dateien
 * ableiten, mit den Bilddateien, die neu dazukommen oder nicht mehr gebraucht werden (#33). Ohne Browser und ohne
 * GitHub, damit es sich einzeln testen lässt. „Pisten-Bingo“ bleibt immer zuletzt
 * und lässt sich weder löschen noch verschieben (Klärung von #7 und #9).
 */
import { IMAGE_DIR, MAX_IMAGES_PER_SECTION, sectionImageNames } from '../section-images.ts';
import { lastSectionId, orderSections } from '../sections.ts';
import { parseSectionFile, writeSectionFile } from './section-file.ts';

/** Ordner der Abschnitts-Dateien im Repo; nur hier darf der Bearbeitungsbereich schreiben. */
export const SECTIONS_DIR = 'src/content/sections';

/**
 * Ob ein Pfad eine Abschnitts-Datei ist: eine Markdown-Datei direkt im Ordner der Abschnitte. Bestehende Dateien
 * dürfen beliebig heißen (z. B. mit Unterstrich, Prüfung zu #23, Befund 4); nur Unterordner, versteckte Dateien und
 * `..` sind ausgeschlossen. Dieselbe Regel entscheidet, was der Bearbeitungsbereich zeigt (#84) und schreibt (#23) und
 * welche Pull Requests automatisch übernommen werden (#24).
 */
export function isSectionPath(path: string): boolean {
  const name = path.startsWith(`${SECTIONS_DIR}/`) ? path.slice(SECTIONS_DIR.length + 1) : '';
  return /^[^/\\]+\.md$/.test(name) && !name.startsWith('.');
}

/** Kennung des Abschnitts zu einem Pfad, für den `isSectionPath` gilt: der Dateiname ohne `.md`. */
export const sectionIdOf = (path: string) => path.slice(SECTIONS_DIR.length + 1).replace(/\.md$/, '');

/** Ein Abschnitt, wie ihn der Bearbeitungsbereich zeigt. `id` ist der Dateiname ohne `.md`, bei neuen noch leer. */
export interface EditorSection {
  /** Eindeutig innerhalb der Liste, auch für neue Abschnitte; wird nie gespeichert. */
  key: string;
  id?: string;
  title: string;
  body: string;
}

/** Eine Abschnitts-Datei, wie sie im Repo liegt. */
export interface SectionFileEntry {
  id: string;
  text: string;
}

/** Fehlende Pflichtangabe eines Abschnitts (S13). */
export interface MissingField {
  key: string;
  field: 'title' | 'body';
}

/**
 * Dateien, die beim Speichern geschrieben oder gelöscht werden (Pfade im Repo). Bilddateien (#33) stehen mit
 * `encoding: 'base64'` dabei; ihr Inhalt ist dann Base64, wie GitHub ihn annimmt.
 */
export interface ChangePlan {
  writes: { path: string; content: string; encoding?: 'base64' }[];
  deletes: string[];
}

/** Bilder beim Speichern (#33): Namen der Dateien im Bilder-Ordner und eingefügte, noch nicht gespeicherte Bilder. */
export interface ImageFiles {
  existing: string[];
  /** Dateiname → Inhalt in Base64. */
  pending: Map<string, string>;
}

let newKeys = 0;

const isLast = (section: EditorSection) => section.id === lastSectionId;
const pathOf = (id: string) => `${SECTIONS_DIR}/${id}.md`;
const imagePathOf = (name: string) => `${SECTIONS_DIR}/${IMAGE_DIR}/${name}`;

/** Macht aus den Dateien die Liste in der Reihenfolge der Startseite (S2), mit denselben Regeln wie dort. */
export function sectionsFromFiles(files: SectionFileEntry[]): EditorSection[] {
  const entries = files.map(({ id, text }) => {
    const { title, position, body } = parseSectionFile(text);
    return { id, body, data: { title, position } };
  });
  return orderSections(entries).map(({ id, body, data }) => ({ key: `datei-${id}`, id, title: data.title, body }));
}

/** Ob sich ein Abschnitt um eine Stelle nach oben (-1) oder unten (1) verschieben lässt; nie hinter Pisten-Bingo. */
export function canMove(list: EditorSection[], key: string, delta: -1 | 1): boolean {
  const index = list.findIndex((section) => section.key === key);
  const target = list[index + delta];
  return index >= 0 && !isLast(list[index]) && target !== undefined && !isLast(target);
}

/** Verschiebt einen Abschnitt um eine Stelle; was nicht erlaubt ist (S10), ändert nichts. */
export function moveSection(list: EditorSection[], key: string, delta: -1 | 1): EditorSection[] {
  if (!canMove(list, key, delta)) return list;
  const index = list.findIndex((section) => section.key === key);
  const result = [...list];
  [result[index], result[index + delta]] = [result[index + delta], result[index]];
  return result;
}

/** Entfernt einen Abschnitt aus der Liste (S6, S16); Pisten-Bingo bleibt immer (S10). */
export function removeSection(list: EditorSection[], key: string): EditorSection[] {
  return list.filter((section) => section.key !== key || isLast(section));
}

/** Hängt einen leeren Abschnitt an, direkt vor Pisten-Bingo (S4). */
export function addSection(list: EditorSection[]): EditorSection[] {
  newKeys += 1;
  const added: EditorSection = { key: `neu-${newKeys}`, title: '', body: '' };
  const lastIndex = list.findIndex(isLast);
  return lastIndex < 0 ? [...list, added] : [...list.slice(0, lastIndex), added, ...list.slice(lastIndex)];
}

// Eine Trennlinie in Markdown: mindestens drei gleiche Zeichen `*`, `-` oder `_`, auch mit Leerzeichen dazwischen.
const ruleLine = /^ {0,3}([*_-])(?:[ \t]*\1){2,}[ \t]*$/;

/**
 * Ob ein Text nur aus Trennlinien und Leerraum besteht; die Startseite zeigt davon nichts (#92, S5). Seltenere Fälle
 * ohne sichtbaren Inhalt, z. B. nur ein fremdes Bild ohne Beschreibung, fängt erst der Bau (`orderSections`).
 */
function isBlankBody(body: string): boolean {
  return body
    .trim()
    .split('\n')
    .every((line) => !line.trim() || ruleLine.test(line));
}

/** Alle leeren Überschriften und Texte, in der Reihenfolge auf dem Bildschirm (S13); ein Text nur aus Trennlinien zählt als leer. */
export function findMissing(list: EditorSection[]): MissingField[] {
  return list.flatMap((section) =>
    (['title', 'body'] as const)
      .filter((field) => (field === 'body' ? isBlankBody(section.body) : !section.title.trim()))
      .map((field) => ({ key: section.key, field })),
  );
}

/** Abschnitte mit mehr als 3 Bildern; solange es welche gibt, lässt sich nicht speichern (#33, S7). */
export function sectionsOverImageLimit(list: EditorSection[]): string[] {
  return list.filter((section) => sectionImageNames(section.body).length > MAX_IMAGES_PER_SECTION).map((section) => section.key);
}

/**
 * Abschnitte mit einem Bild, zu dem es weder eine Datei noch ein eingefügtes Foto gibt, z. B. nach dem Neuladen
 * wieder eingefügter Text (unabhängige Prüfung zu #33, Befund 1). Gespeichert würde der Bau daran scheitern.
 */
export function sectionsWithMissingImages(list: EditorSection[], images: ImageFiles): string[] {
  const available = new Set([...images.existing, ...images.pending.keys()]);
  return list.filter((section) => sectionImageNames(section.body).some((name) => !available.has(name))).map((section) => section.key);
}

/**
 * Bilddateien, die sich beim Speichern ändern (#33): Neu eingefügte Bilder, die noch im Text stehen, kommen dazu
 * (S1); vor dem Speichern wieder entfernte nicht. Eine vorhandene Datei wird gelöscht, wenn ihr Bild vorher in einem
 * Abschnitt stand und jetzt in keinem mehr, auch weil der Abschnitt gelöscht ist (S4, S5). Dateien, die nie im Text
 * standen, bleiben unberührt.
 */
function planImages(list: EditorSection[], files: SectionFileEntry[], images: ImageFiles): ChangePlan {
  const used = new Set(list.flatMap((section) => sectionImageNames(section.body)));
  const usedBefore = new Set(files.flatMap(({ text }) => sectionImageNames(text)));
  const existing = new Set(images.existing);
  const writes = [...images.pending]
    .filter(([name]) => used.has(name) && !existing.has(name))
    .map(([name, content]) => ({ path: imagePathOf(name), content, encoding: 'base64' as const }));
  const deletes = [...existing].filter((name) => usedBefore.has(name) && !used.has(name)).map(imagePathOf);
  return { writes, deletes };
}

/** Dateiname für einen neuen Abschnitt aus seiner Überschrift: klein, ohne Umlaute, eindeutig, nie `bingo`. */
export function newSectionId(title: string, taken: string[]): string {
  const base =
    title
      .toLowerCase()
      .replaceAll('ä', 'ae')
      .replaceAll('ö', 'oe')
      .replaceAll('ü', 'ue')
      .replaceAll('ß', 'ss')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/, '') || 'abschnitt';
  const used = new Set([...taken, lastSectionId]);
  let id = base;
  for (let counter = 2; used.has(id); counter += 1) id = `${base}-${counter}`;
  return id;
}

/**
 * Der Dateiname (ohne `.md`) jedes Abschnitts der Liste, nach seinem `key`: bei bestehenden der bisherige, bei neuen
 * einer aus der Überschrift, der noch frei ist. Dieselbe Zuordnung nutzen `planChanges` und der Bereich „Anmeldung“
 * (#35), damit der Knopf „Jetzt anmelden“ auch an einem gerade angelegten Abschnitt hängen kann.
 */
export function sectionIds(list: EditorSection[], files: SectionFileEntry[]): Map<string, string> {
  const taken = files.map(({ id }) => id);
  const ids = new Map<string, string>();
  for (const section of list) {
    const id = section.id ?? newSectionId(section.title, taken);
    taken.push(id);
    ids.set(section.key, id);
  }
  return ids;
}

/**
 * Leitet aus der Liste ab, welche Dateien sich ändern. Die Position folgt der Reihenfolge in Zehnerschritten
 * (10, 20, …), wie in den bestehenden Dateien; Pisten-Bingo behält seine. Nur Dateien, deren Inhalt sich wirklich
 * ändert, werden geschrieben. Mit `images` kommen neue und nicht mehr gebrauchte Bilddateien dazu (`planImages`).
 */
export function planChanges(list: EditorSection[], files: SectionFileEntry[], images?: ImageFiles): ChangePlan {
  const originals = new Map(files.map(({ id, text }) => [id, text]));
  const ids = sectionIds(list, files);
  const writes: ChangePlan['writes'] = [];
  list.forEach((section, index) => {
    const id = ids.get(section.key) ?? '';
    const original = originals.get(id);
    const position = isLast(section) && original ? parseSectionFile(original).position : (index + 1) * 10;
    const content = writeSectionFile({ title: section.title, position, body: section.body }, original);
    if (content !== original) writes.push({ path: pathOf(id), content });
  });
  const kept = new Set(list.map((section) => section.id));
  const deletes = [...originals.keys()].filter((id) => !kept.has(id) && id !== lastSectionId).map(pathOf);
  if (!images) return { writes, deletes };
  const imagePlan = planImages(list, files, images);
  return { writes: [...writes, ...imagePlan.writes], deletes: [...deletes, ...imagePlan.deletes] };
}
