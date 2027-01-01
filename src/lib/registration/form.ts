// Formular der Anmeldung zur Fahrt (Issue #34): Felder, Prüfen der Eingaben und das HTML dazu. Dasselbe HTML
// nutzen die gebaute Seite /anmeldung und das Programm bei Cloudflare, das bei fehlenden Angaben das Formular mit
// Meldungen und den bisherigen Eingaben zurückgibt. So funktioniert alles ohne JavaScript (S18).
import { homeLinkHtml } from '../home-link.ts';
import { formatGermanDate, type RegistrationSettings } from './settings.ts';
import { confirmQuestion, escapeHtml, TEXTS } from './texts.ts';

/** Was jemand ins Formular eingibt. Handynummer und Nachricht sind freiwillig (leer, wenn nicht angegeben). */
export interface RegistrationValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  message: string;
}

/** Felder mit Meldung, z. B. `{ email: 'Bitte ausfüllen' }`. */
export type RegistrationErrors = Partial<Record<keyof RegistrationValues, string>>;

/** Längste erlaubte Eingabe je Feld; der Browser hält sich daran, das Programm kürzt nur, was ihn umgeht. */
const MAX_LENGTH: Record<keyof RegistrationValues, number> = { firstName: 100, lastName: 100, email: 254, phone: 40, message: 2000 };

/** Name des unsichtbaren Feldes, das nur Programme ausfüllen (S7). */
export const TRAP_FIELD = 'website';

/**
 * Eine einzelne Mail-Adresse. Zeichen, mit denen sich ein Name davor oder eine zweite Adresse angeben ließe
 * („Text<carla@example.org>“), sind nicht erlaubt, damit niemand so eigenen Text an Fremde schickt (#79).
 */
const EMAIL = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]+$/;

/** Was die Prüfung ergibt: die bereinigten Eingaben, Meldungen je Feld und ob die Falle ausgefüllt war. */
export interface CheckedRegistration {
  values: RegistrationValues;
  errors: RegistrationErrors;
  trapped: boolean;
}

/**
 * Prüft die Eingaben des Formulars. Leerzeichen am Rand fallen weg, in einzeiligen Feldern auch Zeilenumbrüche;
 * Pflicht sind Vorname, Nachname und eine gültige Mail-Adresse (S12).
 */
export function checkRegistration(form: FormData): CheckedRegistration {
  const read = (name: keyof RegistrationValues) => {
    const raw = String(form.get(name) ?? '');
    const text = name === 'message' ? raw.replace(/\r\n?/g, '\n').trim() : raw.replace(/\s+/g, ' ').trim();
    return text.slice(0, MAX_LENGTH[name]);
  };
  const values: RegistrationValues = {
    firstName: read('firstName'),
    lastName: read('lastName'),
    email: String(form.get('email') ?? '').trim().slice(0, MAX_LENGTH.email),
    phone: read('phone'),
    message: read('message'),
  };
  const errors: RegistrationErrors = {};
  if (!values.firstName) errors.firstName = TEXTS.required;
  if (!values.lastName) errors.lastName = TEXTS.required;
  if (!values.email) errors.email = TEXTS.required;
  else if (!EMAIL.test(values.email)) errors.email = TEXTS.invalidEmail;
  return { values, errors, trapped: String(form.get(TRAP_FIELD) ?? '') !== '' };
}

const EMPTY: RegistrationValues = { firstName: '', lastName: '', email: '', phone: '', message: '' };

/** Ein Eingabefeld mit Beschriftung und, falls nötig, Meldung darunter. */
function field(name: keyof RegistrationValues, values: RegistrationValues, errors: RegistrationErrors, attributes: string): string {
  const error = errors[name];
  const described = error ? ` aria-invalid="true" aria-describedby="${name}-error"` : '';
  const control =
    name === 'message'
      ? `<textarea id="${name}" name="${name}" rows="4" maxlength="${MAX_LENGTH[name]}"${described}>${escapeHtml(values[name])}</textarea>`
      : `<input id="${name}" name="${name}" ${attributes} maxlength="${MAX_LENGTH[name]}" value="${escapeHtml(values[name])}"${described}>`;
  const message = error ? `<p class="field-error" id="${name}-error">${escapeHtml(error)}</p>` : '';
  return `<div class="field"><label for="${name}">${TEXTS.labels[name]}</label>${control}${message}</div>`;
}

/**
 * Das Formular mit Name der Fahrt und Anmeldeschluss, bei Bedarf mit Meldungen und den bisherigen Eingaben.
 * `novalidate`: Die Meldungen kommen immer vom Programm, damit sie in jedem Browser den Wortlaut aus S12 haben.
 */
export function renderForm(
  settings: Extract<RegistrationSettings, { open: true }>,
  values: RegistrationValues = EMPTY,
  errors: RegistrationErrors = {},
): string {
  return [
    `<p class="registration-trip"><strong>${escapeHtml(settings.trip)}</strong><br>${TEXTS.deadline} ${formatGermanDate(settings.deadline)}</p>`,
    '<form class="registration-form" method="post" action="/anmeldung" novalidate>',
    field('firstName', values, errors, 'type="text" autocomplete="given-name" required'),
    field('lastName', values, errors, 'type="text" autocomplete="family-name" required'),
    field('email', values, errors, 'type="email" autocomplete="email" inputmode="email" required'),
    field('phone', values, errors, 'type="tel" autocomplete="tel"'),
    field('message', values, errors, ''),
    // Für Menschen unsichtbar und nicht erreichbar; nur Programme füllen es aus (S7).
    `<div class="registration-trap" aria-hidden="true"><label for="${TRAP_FIELD}">Bitte leer lassen</label><input id="${TRAP_FIELD}" name="${TRAP_FIELD}" type="text" tabindex="-1" autocomplete="off"></div>`,
    `<button type="submit">${TEXTS.submit}</button>`,
    '<p class="registration-note">Deine Angaben nutzen wir nur, um die Fahrt zu organisieren. Mehr dazu im <a href="/datenschutz#anmeldung">Datenschutz</a>.</p>',
    '</form>',
  ].join('\n');
}

/**
 * Was statt des Formulars steht, wenn die Anmeldung geschlossen ist (S10, S16), mit Link zur Startseite (#128). Das
 * Formular selbst hat den Link bewusst nicht, damit nichts vom Abschicken ablenkt.
 */
export const closedHtml = (): string => `<p>${TEXTS.closed}</p>\n${homeLinkHtml()}`;

/**
 * Zwischenseite zum Link aus der Mail (#78): Text und Knopf, der den Link als Formular abschickt. Zeigt bewusst nur
 * den Namen der Fahrt, damit niemand über einen fremden Link persönliche Angaben sieht.
 */
export const confirmHtml = (trip: string, token: string): string =>
  [
    `<p>${escapeHtml(confirmQuestion(trip))}</p>`,
    '<form class="registration-form" method="post" action="/anmeldung/bestaetigen">',
    `<input type="hidden" name="link" value="${escapeHtml(token)}">`,
    `<button type="submit">${TEXTS.confirm}</button>`,
    '</form>',
  ].join('\n');

/** Der Knopf auf der Startseite (S1). */
export const buttonHtml = (): string => `<p class="section-button"><a class="button" href="/anmeldung">${TEXTS.button}</a></p>`;

/** Stellen der gebauten Seiten, die das Programm bei Cloudflare austauschen darf. */
export type Region = 'registration-form' | 'registration-button' | 'registration-confirm';

/** Umgibt HTML mit Markierungen, an denen das Programm bei Cloudflare die Stelle wiederfindet. */
export const region = (name: Region, html: string): string => `<!--${name}-->${html}<!--/${name}-->`;

/** Tauscht den Inhalt einer markierten Stelle aus; fehlt sie, bleibt die Seite unverändert. */
export function replaceRegion(page: string, name: Region, html: string): string {
  const start = page.indexOf(`<!--${name}-->`);
  const end = page.indexOf(`<!--/${name}-->`);
  if (start < 0 || end < start) return page;
  return page.slice(0, start) + region(name, html) + page.slice(end + `<!--/${name}-->`.length);
}
