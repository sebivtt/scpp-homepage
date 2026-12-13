/**
 * Wer im Bearbeitungsbereich /redaktion bearbeiten darf (#43): Sebastian, dem das Repo gehört, immer; sonst, wer in
 * der Liste `REDAKTION_EDITORS` steht. Die Liste pflegt Sebastian als Variable der Umgebung `production` bei GitHub;
 * sie gilt ab dem nächsten Veröffentlichen (`docs/betrieb.md`, „Eine Person freischalten“). Ein Schreibrecht im Repo
 * braucht niemand mehr. Warum so: `docs/entscheidungen.md`, Eintrag zu #43.
 */
import { REPO } from './github.ts';

/** Sebastians GitHub-Name: der Eigentümer des Repos. */
export const OWNER = REPO.slice(0, REPO.indexOf('/'));

/** So sieht ein GitHub-Name aus: Buchstaben, Ziffern und Bindestriche, nicht am Anfang, höchstens 39 Zeichen. */
const LOGIN = /^[a-z\d][a-z\d-]{0,38}$/i;

/**
 * Die GitHub-Namen aus der Einstellung, klein geschrieben. Getrennt durch Komma, Semikolon, Leerzeichen oder Zeilen;
 * alles, was kein GitHub-Name sein kann (etwa der Platzhalter „-“ für eine leere Liste), zählt nicht.
 */
export function parseEditors(setting: string | undefined): string[] {
  return (setting ?? '')
    .split(/[\s,;]+/)
    .filter((entry) => LOGIN.test(entry))
    .map((entry) => entry.toLowerCase());
}

/** Ob `login` bearbeiten darf; GitHub unterscheidet bei Namen nicht zwischen Groß- und Kleinschreibung. */
export function mayEdit(login: string, setting: string | undefined): boolean {
  const name = login.toLowerCase();
  return name === OWNER.toLowerCase() || parseEditors(setting).includes(name);
}
