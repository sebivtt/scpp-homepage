/**
 * Führt den offenen Vorschlag aus /redaktion mit dem neuen Stand von `main` zusammen (Issue #42), ohne Browser und
 * ohne GitHub, damit es sich einzeln testen lässt. Verglichen wird je Datei der Inhalte (Abschnitte, ihre Bilder, die
 * Anmeldung) mit dem gemeinsamen Vorgänger: Hat nur eine Seite eine Datei geändert, gilt deren Fassung (S1). Haben
 * beide denselben Abschnitt geändert, zählen Überschrift, Position und Text einzeln: Nur was beide verschieden geändert
 * haben, kommt von der Seite (`main`), der Rest des Vorschlags bleibt, und ein Hinweis nennt, was ersetzt wurde (#89).
 * Bei der Anmeldung zählt auch jede Angabe einzeln; widerspricht sich eine, kommen aber alle von der Seite, weil sie
 * zusammenhängen. Warum so: `docs/entscheidungen.md`, Einträge zu #42 und #89.
 */
import { SECTIONS_DIR } from './editor.ts';
// Ringbezug mit github.ts, der dort nur beim Aufruf zählt, nicht beim Laden: Die Regel für Abschnitts-Dateien steht so an einer Stelle.
import { isSectionPath } from './github.ts';
import { IMAGE_DIR, sectionImageNames } from '../section-images.ts';
import { REGISTRATION_PATH } from './registration.ts';
import { parseSectionFile, writeSectionFile, type SectionContent } from './section-file.ts';

/** Inhalte eines Stands: Pfad im Repo → Kennung der Datei (bei GitHub gleich, wenn der Inhalt gleich ist). */
export type ContentFiles = Map<string, string>;

const SECTION_FIELDS = ['title', 'position', 'body'] as const;
/** Eine Angabe eines Abschnitts, die einzeln verglichen wird: Überschrift, Position oder Text. */
export type SectionField = (typeof SECTION_FIELDS)[number];

/** Hinweis für /redaktion: Hier gilt jetzt ganz oder teilweise die Fassung von der Seite (S2–S4, #89). */
export interface ProposalNotice {
  kind: 'section' | 'registration';
  /** Dateiname des Abschnitts ohne `.md`; bei der Anmeldung `anmeldung`. */
  id: string;
  /** Überschrift für den Hinweis: die von der Seite, ist der Abschnitt dort gelöscht, die aus dem Vorschlag. */
  title: string;
  /**
   * Welche Angaben des Abschnitts jetzt von der Seite kommen (#89); fehlt, wenn die ganze Fassung von der Seite gilt:
   * bei der Anmeldung, bei gelöschten Abschnitten und wenn sich nichts einzeln vergleichen lässt.
   */
  replaced?: SectionField[];
  /** Ob andere Änderungen des Vorschlags an diesem Abschnitt geblieben sind; nur zusammen mit `replaced` (#89). */
  othersKept?: boolean;
  /** Was ersetzt wurde, zum Kopieren; fehlt, wenn es nichts zu kopieren gibt (S4; nur die Position ersetzt, #89). */
  copy?: string;
}

/** Je Pfad die Kennung einer vorhandenen Datei oder ein neuer Text; fehlt ein Pfad, gibt es die Datei nicht mehr. */
export interface MergedContent {
  files: Map<string, { sha: string } | { content: string }>;
  notices: ProposalNotice[];
  /**
   * Überschriften (oder „Anmeldung“, bei Bildern der Pfad) aller Dateien, die beide Seiten verschieden geändert haben,
   * auch wenn sie sich einzeln zusammenführen ließen: Git sieht dort womöglich einen Konflikt, weil es Zeile für Zeile
   * vergleicht (unabhängige Prüfung zu #42, Befund 2). Daran erkennt der Ablauf „Vorschlag prüfen“, wann er Bescheid gibt.
   */
  overlaps: string[];
}

/** Liest den Text einer Datei über ihre Kennung. */
export type ReadFile = (sha: string) => Promise<string>;

const REGISTRATION_ORDER = ['open', 'trip', 'deadline', 'section'];

/** Wert nach der Regel „wer geändert hat, gewinnt“; `conflict`, wenn beide dieselbe Angabe verschieden geändert haben. */
function pick<T>(base: T, ours: T, theirs: T, same: (a: T, b: T) => boolean): { value: T } | 'conflict' {
  if (same(ours, theirs) || same(ours, base)) return { value: theirs };
  if (same(theirs, base)) return { value: ours };
  return 'conflict';
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function parseSection(text: string | undefined): SectionContent | undefined {
  if (text === undefined) return undefined;
  try {
    return parseSectionFile(text);
  } catch {
    // Kaputte Datei: Dann lässt sich nichts einzeln zusammenführen, und die Fassung von der Seite gilt.
    return undefined;
  }
}

function parseRegistration(text: string | undefined): Record<string, unknown> | undefined {
  if (text === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
  } catch {
    // Kaputte Datei: wie oben, die Fassung von der Seite gilt.
    return undefined;
  }
}

/** Eine zusammengeführte Datei, mit Hinweis, wenn etwas aus dem Vorschlag ersetzt wurde. */
interface MergedFile {
  content: string;
  notice?: ProposalNotice;
}

/**
 * Überschrift, Position und Text einzeln zusammengeführt: Was sich widerspricht, kommt von der Seite, der Rest des
 * Vorschlags bleibt (#89). `undefined`, wenn eine der Dateien kaputt ist und sich nichts einzeln vergleichen lässt.
 */
function mergeSection(id: string, base: string, ours: string, theirs: string): MergedFile | undefined {
  const [b, o, t] = [parseSection(base), parseSection(ours), parseSection(theirs)];
  if (!b || !o || !t || [b, o, t].some((section) => Number.isNaN(section.position))) return undefined;
  const merged = { ...t };
  const replaced: SectionField[] = [];
  let othersKept = false;
  for (const field of SECTION_FIELDS) {
    const result = pick(b[field], o[field], t[field], (x, y) => x === y);
    if (result === 'conflict') replaced.push(field);
    else {
      Object.assign(merged, { [field]: result.value });
      othersKept ||= o[field] !== b[field];
    }
  }
  // Bleibt nichts Eigenes vom Vorschlag, gilt die Datei von der Seite Zeichen für Zeichen.
  const content = SECTION_FIELDS.every((field) => merged[field] === t[field]) ? theirs : writeSectionFile(merged, theirs);
  if (replaced.length === 0) return { content };
  const copy = replacedText(o, replaced);
  return { content, notice: { kind: 'section', id, title: merged.title, replaced, othersKept, ...(copy === undefined ? {} : { copy }) } };
}

/** Überschrift und Text aus dem Vorschlag zum Kopieren, soweit ersetzt; `undefined`, wenn nur die Position ersetzt wurde. */
function replacedText(section: SectionContent, replaced: SectionField[]): string | undefined {
  const parts = (['title', 'body'] as const).filter((field) => replaced.includes(field)).map((field) => section[field]);
  return parts.length === 0 ? undefined : parts.join('\n\n');
}

/** Die Angaben der Anmeldung einzeln zusammengeführt, oder `undefined`, wenn sich das widerspricht. */
function mergeRegistration(base: string, ours: string, theirs: string): MergedFile | undefined {
  const [b, o, t] = [parseRegistration(base), parseRegistration(ours), parseRegistration(theirs)];
  if (!b || !o || !t) return undefined;
  const keys = [...new Set([...REGISTRATION_ORDER, ...Object.keys(t), ...Object.keys(o)])];
  const merged: Record<string, unknown> = {};
  for (const key of keys) {
    const result = pick(b[key], o[key], t[key], sameJson);
    if (result === 'conflict') return undefined;
    if (result.value !== undefined) merged[key] = result.value;
  }
  return { content: `${JSON.stringify(merged, null, 2)}\n` };
}

const sectionId = (path: string) => path.slice(SECTIONS_DIR.length + 1).replace(/\.md$/, '');

/** Text des Abschnitts zum Kopieren; mit Überschrift davor, wenn sie im Vorschlag anders war. */
function sectionCopy(section: SectionContent, shownTitle: string): string {
  return section.title === shownTitle ? section.body : `${section.title}\n\n${section.body}`;
}

/** Die Angaben der Anmeldung aus dem Vorschlag, lesbar, mit den Namen der Felder in /redaktion. */
async function registrationCopy(values: Record<string, unknown>, ours: ContentFiles, read: ReadFile): Promise<string> {
  const lines = [`Anmeldung offen: ${values.open === true ? 'ja' : 'nein'}`];
  if (typeof values.trip === 'string') lines.push(`Name der Fahrt: ${values.trip}`);
  if (typeof values.deadline === 'string') lines.push(`Anmeldeschluss: ${values.deadline}`);
  if (typeof values.section === 'string') {
    const sha = ours.get(`${SECTIONS_DIR}/${values.section}.md`);
    const title = sha === undefined ? undefined : parseSection(await read(sha))?.title;
    lines.push(`Abschnitt mit dem Knopf „Jetzt anmelden“: ${title ?? values.section}`);
  }
  return lines.join('\n');
}

/** Der Hinweis zu einer Datei, in der die ganze Fassung von der Seite gewonnen hat; Bilder bekommen keinen. */
async function noticeFor(path: string, sides: { ours?: string; theirs?: string }, ours: ContentFiles, read: ReadFile) {
  const text = async (sha: string | undefined) => (sha === undefined ? undefined : read(sha));
  if (path === REGISTRATION_PATH) {
    const values = parseRegistration(await text(sides.ours));
    const notice: ProposalNotice = { kind: 'registration', id: 'anmeldung', title: 'Anmeldung' };
    return values ? { ...notice, copy: await registrationCopy(values, ours, read) } : notice;
  }
  if (!isSectionPath(path)) return undefined;
  const [proposal, online] = [parseSection(await text(sides.ours)), parseSection(await text(sides.theirs))];
  const title = online?.title ?? proposal?.title ?? sectionId(path);
  const notice: ProposalNotice = { kind: 'section', id: sectionId(path), title };
  return proposal ? { ...notice, copy: sectionCopy(proposal, title) } : notice;
}

/** Führt eine Datei zusammen, die beide Seiten verschieden geändert haben; `undefined`: Die ganze Fassung von der Seite gilt. */
async function mergeBoth(path: string, base: string | undefined, ours: string | undefined, theirs: string | undefined, read: ReadFile) {
  if (base === undefined || ours === undefined || theirs === undefined) return undefined;
  if (isSectionPath(path)) return mergeSection(sectionId(path), await read(base), await read(ours), await read(theirs));
  if (path === REGISTRATION_PATH) return mergeRegistration(await read(base), await read(ours), await read(theirs));
  return undefined;
}

/**
 * Führt die Inhalte des Vorschlags (`ours`) mit denen von `main` (`theirs`) zusammen, beide verglichen mit dem
 * gemeinsamen Vorgänger (`base`). Gelesen wird nur, was beide Seiten geändert haben.
 */
export async function mergeContent(base: ContentFiles, ours: ContentFiles, theirs: ContentFiles, read: ReadFile): Promise<MergedContent> {
  const files: MergedContent['files'] = new Map();
  const notices: ProposalNotice[] = [];
  const overlaps: string[] = [];
  const keep = (path: string, sha: string | undefined) => sha !== undefined && files.set(path, { sha });
  for (const path of [...new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])].sort()) {
    const [b, o, t] = [base.get(path), ours.get(path), theirs.get(path)];
    const result = pick(b, o, t, (x, y) => x === y);
    if (result !== 'conflict') {
      keep(path, result.value);
      continue;
    }
    const merged = await mergeBoth(path, b, o, t, read);
    if (merged) {
      files.set(path, { content: merged.content });
      if (merged.notice) notices.push(merged.notice);
      overlaps.push(path === REGISTRATION_PATH ? 'Anmeldung' : (parseSection(merged.content)?.title ?? path));
      continue;
    }
    keep(path, t);
    const notice = await noticeFor(path, { ours: o, theirs: t }, ours, read);
    if (notice) notices.push(notice);
    overlaps.push(notice?.title ?? path);
  }
  await keepUsedImages(files, [ours, theirs], read);
  return { files, notices, overlaps };
}

/**
 * Behält Bilddateien, die im Ergebnis fehlen würden, auf die aber ein Abschnitt im Ergebnis zeigt. Das passiert, wenn
 * der Vorschlag einen Abschnitt samt Bild gelöscht hat und der Abschnitt mit der Fassung von der Seite zurückkommt
 * (S4; unabhängige Prüfung zu #42, Befund 1). Gelesen wird nur, wenn überhaupt ein Bild wegfiele.
 */
async function keepUsedImages(files: MergedContent['files'], sides: ContentFiles[], read: ReadFile) {
  const prefix = `${SECTIONS_DIR}/${IMAGE_DIR}/`;
  const missing = new Map<string, string>();
  for (const side of sides) {
    for (const [path, sha] of side) if (path.startsWith(prefix) && !files.has(path) && !missing.has(path)) missing.set(path, sha);
  }
  if (missing.size === 0) return;
  const texts = await Promise.all(
    [...files].filter(([path]) => isSectionPath(path)).map(([, entry]) => ('content' in entry ? entry.content : read(entry.sha))),
  );
  for (const name of new Set(texts.flatMap((text) => sectionImageNames(text)))) {
    const sha = missing.get(`${prefix}${name}`);
    if (sha !== undefined) files.set(`${prefix}${name}`, { sha });
  }
}
