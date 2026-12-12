/**
 * Bereich „Anmeldung“ im Bearbeitungsbereich (SPT-01 Teil B, Issue #35). Gerüst; die Regeln folgen.
 */
import type { ChangePlan, EditorSection, SectionFileEntry } from './editor.ts';

/** Datei mit den Einstellungen der Anmeldung im Repo. */
export const REGISTRATION_PATH = 'src/content/registration.json';

/** Die Anmeldung, wie der Bearbeitungsbereich sie zeigt. `section` ist der `key` eines Abschnitts der Liste, sonst leer. */
export interface EditorRegistration {
  open: boolean;
  trip: string;
  deadline: string;
  section: string;
}

/** Pflichtangaben der offenen Anmeldung. */
export type RegistrationField = 'trip' | 'deadline' | 'section';

/** Gerüst. */
export function registrationFromFile(_text: string | undefined, _sections: EditorSection[]): EditorRegistration {
  return { open: false, trip: '', deadline: '', section: '' };
}

/** Gerüst. */
export function findMissingRegistration(_registration: EditorRegistration, _sections: EditorSection[]): RegistrationField[] {
  return [];
}

/** Gerüst. */
export function planRegistration(
  _registration: EditorRegistration,
  _sections: EditorSection[],
  _files: SectionFileEntry[],
  _original: string | undefined,
): ChangePlan {
  return { writes: [], deletes: [] };
}
