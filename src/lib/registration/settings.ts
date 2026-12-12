// Ob die Anmeldung zur Fahrt offen ist (SPT-01, Issue #34). Die Einstellungen stehen in
// src/content/registration.json; gepflegt werden sie in /redaktion (Teil B, #35). Beim Bau entscheiden sie, was die
// Seiten zeigen; das Programm bei Cloudflare (src/worker.ts) prüft zusätzlich bei jedem Aufruf den Anmeldeschluss,
// damit das Formular danach von selbst schließt, ohne dass jemand neu veröffentlicht (S16).

/**
 * Einstellungen der Anmeldung. Ist sie offen, sind Name der Fahrt, Anmeldeschluss und der Abschnitt der Startseite
 * Pflicht, an dessen Ende der Knopf „Jetzt anmelden“ steht (Kennung wie `gruendungsfahrt`; Vorschau zu #34).
 */
export type RegistrationSettings = { open: false } | { open: true; trip: string; deadline: string; section: string };

/** Hinweis, wenn der Abschnitt der Fahrt fehlt oder es ihn nicht gibt; gleicher Wortlaut für beide Fälle. */
export const SECTION_MISSING =
  'Anmeldung: Die Anmeldung ist offen, aber der Abschnitt der Fahrt ("section") fehlt oder es gibt ihn nicht. ' +
  'Dort steht der Knopf „Jetzt anmelden“; einzutragen ist der Dateiname aus src/content/sections/ ohne .md, z. B. gruendungsfahrt.';

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Prüft ein Datum der Form `2027-09-30` auf einen echten Kalendertag; auch /redaktion nutzt das (#35). */
export function isCalendarDate(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === value;
}

/**
 * Liest die Einstellungen aus `src/content/registration.json`. Bricht mit einer verständlichen Meldung ab, wenn die
 * Anmeldung offen ist, aber Name der Fahrt, Anmeldeschluss oder Abschnitt fehlen; so geht nie ein halbes Formular
 * online. Ob es den Abschnitt gibt, prüft die Startseite beim Bau.
 */
export function readRegistrationSettings(input: unknown): RegistrationSettings {
  const raw = (input ?? {}) as { open?: unknown; trip?: unknown; deadline?: unknown; section?: unknown };
  if (raw.open !== true) {
    if (raw.open !== false) throw new Error('Anmeldung: In src/content/registration.json fehlt "open" (true oder false).');
    return { open: false };
  }
  const trip = typeof raw.trip === 'string' ? raw.trip.trim() : '';
  const deadline = typeof raw.deadline === 'string' ? raw.deadline.trim() : '';
  if (!trip) throw new Error('Anmeldung: Die Anmeldung ist offen, aber der Name der Fahrt ("trip") fehlt.');
  if (!isCalendarDate(deadline)) {
    throw new Error('Anmeldung: Die Anmeldung ist offen, aber der Anmeldeschluss ("deadline") fehlt oder ist kein Datum wie 2027-09-30.');
  }
  const section = typeof raw.section === 'string' ? raw.section.trim() : '';
  if (!section) throw new Error(SECTION_MISSING);
  return { open: true, trip, deadline, section };
}

/** Der Kalendertag in Deutschland zu einem Zeitpunkt, als `2027-09-30`. */
function germanDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Ob man sich gerade anmelden kann: offen und der Anmeldeschluss (in Deutschland) noch nicht vorbei. */
export function isRegistrationOpen(settings: RegistrationSettings, now: Date): settings is Extract<RegistrationSettings, { open: true }> {
  return settings.open && germanDay(now) <= settings.deadline;
}

/** Ein Datum `2027-09-30` so, wie es auf der Seite steht: `30.09.2027`. */
export function formatGermanDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year}`;
}

/** Datum und Uhrzeit in Deutschland, für Sebastians Mail: `06.12.2026 um 10:15 Uhr`. */
export function formatGermanDateTime(moment: Date): string {
  const parts = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(moment);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('day')}.${part('month')}.${part('year')} um ${part('hour')}:${part('minute')} Uhr`;
}
