/**
 * Regeln hinter dem Bereich „Anmeldung“ im Bearbeitungsbereich (SPT-01 Teil B, Issue #35, Szenarien S5 und S6 aus
 * #8): die Einstellungen aus `src/content/registration.json` lesen, Pflichtangaben prüfen und die Datei schreiben.
 * Ohne Browser und ohne GitHub, damit es sich einzeln testen lässt. Was die Einstellungen bedeuten und wann der Bau
 * sie ablehnt, steht in `src/lib/registration/settings.ts` (#34); hier gelten dieselben Pflichtangaben, damit nie ein
 * Vorschlag gespeichert wird, an dem der Bau scheitert.
 */
import { isCalendarDate } from '../registration/settings.ts';
import { sectionIds, type ChangePlan, type EditorSection, type SectionFileEntry } from './editor.ts';

/** Datei mit den Einstellungen der Anmeldung im Repo; die einzige außerhalb der Abschnitte, die /redaktion schreibt. */
export const REGISTRATION_PATH = 'src/content/registration.json';

/**
 * Die Anmeldung, wie der Bearbeitungsbereich sie zeigt. `section` ist der `key` des Abschnitts in der Liste, an dessen
 * Ende der Knopf „Jetzt anmelden“ steht (`docs/entscheidungen.md`, Eintrag zu #34, Nr. 7), sonst leer. Der `key`
 * statt des Dateinamens, weil ein neuer Abschnitt seinen Dateinamen erst beim Speichern bekommt.
 */
export interface EditorRegistration {
  open: boolean;
  trip: string;
  deadline: string;
  section: string;
}

/** Pflichtangaben der offenen Anmeldung, in der Reihenfolge auf dem Bildschirm. */
export type RegistrationField = 'trip' | 'deadline' | 'section';

/** Die Angaben in der Datei, in der Reihenfolge, in der sie dort stehen. */
export const REGISTRATION_KEYS = ['open', 'trip', 'deadline', 'section'] as const satisfies (keyof EditorRegistration)[];

/** Liest die Angaben aus dem Inhalt der Datei; `undefined`, wenn sie fehlt oder kaputt ist. */
export function parseRegistration(text: string | undefined): Record<string, unknown> | undefined {
  if (text === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
  } catch {
    // Kaputte Datei: Der Bau lehnt sie ohnehin ab. Beim Bearbeiten gilt sie als leer, beim Zusammenführen die von der Seite.
    return undefined;
  }
}

/** Wie `parseRegistration`; eine kaputte Datei gilt als leer, damit jemand sie mit „Speichern“ wieder heil machen kann. */
const readFile = (text: string | undefined) => parseRegistration(text) ?? {};

/** Ob zwei gelesene Dateien dieselben Angaben haben, egal in welcher Reihenfolge. */
function sameValues(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const sorted = (value: Record<string, unknown>) => JSON.stringify(Object.entries(value).sort(([x], [y]) => x.localeCompare(y)));
  return sorted(a) === sorted(b);
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

/**
 * Die Anmeldung aus dem Inhalt von `src/content/registration.json` (S6: so, wie sie gerade auf der Seite steht).
 * Ein Abschnitt, den es in `sections` nicht gibt, gilt als nicht gewählt.
 */
export function registrationFromFile(fileText: string | undefined, sections: EditorSection[]): EditorRegistration {
  const raw = readFile(fileText);
  const section = sections.find((entry) => entry.id !== undefined && entry.id === raw.section);
  return { open: raw.open === true, trip: text(raw.trip), deadline: text(raw.deadline), section: section?.key ?? '' };
}

/**
 * Was fehlt, wenn die Anmeldung offen ist (Akzeptanzkriterium „Bitte ausfüllen“ in #35): Name der Fahrt, ein echtes
 * Datum als Anmeldeschluss und ein Abschnitt, den es in der Liste noch gibt. Geschlossen ist nichts Pflicht.
 */
export function findMissingRegistration(registration: EditorRegistration, sections: EditorSection[]): RegistrationField[] {
  if (!registration.open) return [];
  const missing: RegistrationField[] = [];
  if (!registration.trip.trim()) missing.push('trip');
  if (!isCalendarDate(registration.deadline.trim())) missing.push('deadline');
  if (!sections.some((section) => section.key === registration.section)) missing.push('section');
  return missing;
}

/**
 * Die Datei, wie sie gespeichert wird: eine Angabe je Zeile, in der Reihenfolge von `REGISTRATION_KEYS`.
 * Leere Angaben fallen weg. Geschlossen bleiben Fahrt, Anmeldeschluss und Abschnitt stehen (S6), damit man später
 * nur wieder einschalten muss; ein gelöschter Abschnitt fällt dabei heraus.
 */
function writeRegistrationFile(registration: EditorRegistration, sectionId: string | undefined): string {
  const values = { open: registration.open, trip: registration.trip.trim(), deadline: registration.deadline.trim(), section: sectionId };
  const filled = REGISTRATION_KEYS.filter((key) => key === 'open' || values[key]).map((key) => [key, values[key]]);
  return `${JSON.stringify(Object.fromEntries(filled), null, 2)}\n`;
}

/**
 * Was sich beim Speichern an der Anmeldung ändert: die Datei, wenn ihr Inhalt anders wäre als `original`, sonst
 * nichts. Der Abschnitt wird über `sectionIds` zum Dateinamen, denselben, den `planChanges` einem neuen Abschnitt gibt.
 */
export function planRegistration(
  registration: EditorRegistration,
  sections: EditorSection[],
  files: SectionFileEntry[],
  original: string | undefined,
): ChangePlan {
  const sectionId = sectionIds(sections, files).get(registration.section);
  const content = writeRegistrationFile(registration, sectionId);
  // Steht in der Datei dasselbe in anderer Schreibweise oder Reihenfolge, bleibt sie unberührt (Prüfung zu #35, Befund 3).
  const unchanged = original !== undefined && sameValues(readFile(original), readFile(content));
  return { writes: unchanged ? [] : [{ path: REGISTRATION_PATH, content }], deletes: [] };
}
