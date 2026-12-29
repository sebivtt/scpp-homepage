// Was das Programm bei Cloudflare (src/worker.ts) für die Anmeldung zur Fahrt tut (SPT-01, Issue #34):
// Formular annehmen, Bestätigungslink verschicken, nach dem Tipp auf „Anmeldung bestätigen“ (#78) Sebastian
// benachrichtigen und nach dem Anmeldeschluss Knopf und Formular ausblenden. Jede Meldung ist eine eigene gebaute Seite unter /anmeldung/…;
// nach dem Absenden leitet das Programm dorthin weiter, sodass auch Neuladen nichts doppelt abschickt.
import settingsFile from '../../content/registration.json' with { type: 'json' };
import { checkRegistration, closedHtml, confirmHtml, renderForm, replaceRegion, type RegistrationErrors, type RegistrationValues } from './form.ts';
import { connectionId, LINK_LIFETIME_MS, linkId, openRegistration, sealRegistration, type PendingRegistration } from './link.ts';
import { confirmationMail, pause, registrationMail, sendMail } from './mail.ts';
import { isRegistrationOpen, readRegistrationSettings, type RegistrationSettings } from './settings.ts';
import type { ResultPage } from './texts.ts';

/** Der Speicher bei Cloudflare (KV), soweit das Programm ihn braucht. */
export interface RegistrationStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/**
 * Was Cloudflare dem Programm für die Anmeldung mitgibt (docs/betrieb.md, Schritt F). Fehlt etwas, zeigt die Seite
 * beim Absenden „Das hat nicht geklappt …“ statt kaputt zu sein; der Rest der Seite läuft normal.
 */
export interface RegistrationEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  REGISTRATION_STORE?: RegistrationStore;
  RESEND_API_KEY?: string;
  REGISTRATION_SECRET?: string;
}

/** Für Tests: andere Einstellungen als in der Datei, eine feste Uhrzeit und Warten ohne echte Wartezeit (#88, #79). */
export interface RegistrationOptions {
  registration?: unknown;
  now?: () => Date;
  wait?: (ms: number) => Promise<void>;
}

/** Höchstens so viele Anmeldungen je Verbindung und Stunde (S8). */
const LIMIT_PER_HOUR = 5;
/** Höchstens so viele Anmeldungen pro Stunde für alle Verbindungen zusammen (#79). */
const LIMIT_PER_HOUR_EVERYONE = 30;
const EVERYONE_KEY = 'alle';
/** Etwas mehr als die Sekunde, die Cloudflare zwischen zwei Schreibvorgängen auf denselben Eintrag verlangt. */
const WRITE_PAUSE_MS = 1100;
/** So oft versucht das Programm das Mitzählen noch einmal, wenn mehrere sich im selben Moment anmelden. */
const WRITE_RETRIES = 3;
const HOUR_MS = 60 * 60 * 1000;

interface Ready {
  store: RegistrationStore;
  apiKey: string;
  secret: string;
}

const ready = (env: RegistrationEnv): Ready | null =>
  env.REGISTRATION_STORE && env.RESEND_API_KEY && env.REGISTRATION_SECRET
    ? { store: env.REGISTRATION_STORE, apiKey: env.RESEND_API_KEY, secret: env.REGISTRATION_SECRET }
    : null;

const redirect = (url: URL, path: string) =>
  new Response(null, { status: 303, headers: { location: `${url.origin}${path}`, 'cache-control': 'no-store' } });

const result = (url: URL, page: ResultPage) => redirect(url, `/anmeldung/${page}`);

/** Eine gebaute Seite mit ausgetauschter Stelle, sonst mit Status und Kopfzeilen der Datei. */
async function adjustedPage(url: URL, env: RegistrationEnv, path: string, change: (html: string) => string, status?: number) {
  const response = await env.ASSETS.fetch(new Request(`${url.origin}${path}`));
  if (!response.ok) return response;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'no-store');
  return new Response(change(await response.text()), { status: status ?? response.status, headers });
}

/** Zeitpunkte der Anmeldungen aus der letzten Stunde, die unter diesem Eintrag gezählt sind. */
async function recentTimes(store: RegistrationStore, key: string, now: Date): Promise<number[]> {
  const times = JSON.parse((await store.get(key)) ?? '[]') as number[];
  return times.filter((time) => time > now.getTime() - HOUR_MS);
}

/** Merkt sich nur Zeitpunkte, keine Angaben; Cloudflare löscht den Eintrag eine Stunde nach der letzten Anmeldung. */
const saveTimes = (store: RegistrationStore, key: string, times: number[]) =>
  store.put(key, JSON.stringify(times), { expirationTtl: HOUR_MS / 1000 });

/**
 * Zählt die Anmeldung zur Obergrenze für alle; `false`, wenn es schon 30 in der letzten Stunde waren (#79). Diesen
 * Eintrag teilen sich alle, und Cloudflare nimmt je Eintrag nur einen Schreibvorgang pro Sekunde an: Melden sich
 * mehrere in derselben Sekunde an, zählt die Funktion nach einer Pause neu; der Zufall darin sorgt dafür, dass nicht
 * alle wieder gleichzeitig kommen. Klappt es nie, wirft sie den Fehler weiter, damit keine ungezählte Mail rausgeht.
 */
async function countForEveryone(store: RegistrationStore, now: Date, wait: typeof pause, retries = WRITE_RETRIES): Promise<boolean> {
  const recent = await recentTimes(store, EVERYONE_KEY, now);
  if (recent.length >= LIMIT_PER_HOUR_EVERYONE) return false;
  try {
    await saveTimes(store, EVERYONE_KEY, [...recent, now.getTime()]);
    return true;
  } catch (error) {
    if (retries === 0) throw error;
    await wait(WRITE_PAUSE_MS * (1 + Math.random()));
    return countForEveryone(store, now, wait, retries - 1);
  }
}

/**
 * Zählt die Anmeldung; `false`, wenn die Grenze dieser Verbindung (S8) oder die für alle zusammen (#79) erreicht ist.
 * Was an einer der beiden Grenzen scheitert, zählt bei keiner mit.
 */
async function withinLimits(setup: Ready, request: Request, now: Date, wait: typeof pause): Promise<boolean> {
  const key = `verbindung:${await connectionId(request.headers.get('cf-connecting-ip') ?? 'unbekannt', setup.secret)}`;
  const recent = await recentTimes(setup.store, key, now);
  if (recent.length >= LIMIT_PER_HOUR) return false;
  if (!(await countForEveryone(setup.store, now, wait))) return false;
  await saveTimes(setup.store, key, [...recent, now.getTime()]);
  return true;
}

/** Formular abgeschickt (S2, S7, S8, S12, S16, S17, #79). */
async function submit(request: Request, url: URL, env: RegistrationEnv, settings: RegistrationSettings, now: Date, wait = pause) {
  if (!isRegistrationOpen(settings, now)) return redirect(url, '/anmeldung');
  const { values, errors, trapped } = checkRegistration(await request.formData().catch(() => new FormData()));
  // Programme sollen nicht merken, dass sie aufgefallen sind (S7).
  if (trapped) return result(url, 'fast-geschafft');
  if (Object.keys(errors).length > 0) return formWithErrors(url, env, settings, values, errors);
  const setup = ready(env);
  if (!setup) return result(url, 'fehler');
  if (!(await withinLimits(setup, request, now, wait))) return result(url, 'zu-viele');
  const token = await sealRegistration({ ...values, trip: settings.trip, expires: now.getTime() + LINK_LIFETIME_MS }, setup.secret);
  const link = `${url.origin}/anmeldung/bestaetigen?link=${token}`;
  const sent = await sendMail(confirmationMail({ ...values, trip: settings.trip }, link), setup.apiKey);
  return result(url, sent ? 'fast-geschafft' : 'fehler');
}

/** Das Formular noch einmal, mit Meldungen an den Feldern und den bisherigen Eingaben (S12). */
function formWithErrors(
  url: URL,
  env: RegistrationEnv,
  settings: Extract<RegistrationSettings, { open: true }>,
  values: RegistrationValues,
  errors: RegistrationErrors,
) {
  return adjustedPage(url, env, '/anmeldung', (html) => replaceRegion(html, 'registration-form', renderForm(settings, values, errors)), 400);
}

/** Ein gültiger, noch nicht bestätigter Link. */
interface OpenLink {
  setup: Ready;
  registration: PendingRegistration;
  id: string;
  key: string;
}

/**
 * Prüft einen Link, ohne etwas zu verschicken oder zu merken; ist nichts mehr zu bestätigen, der Name der passenden
 * Meldung (S13, S14). Der Anmeldeschluss zählt hier nicht mehr, nur der Link (S16).
 */
async function checkLink(token: string, env: RegistrationEnv, now: Date): Promise<OpenLink | ResultPage> {
  const setup = ready(env);
  if (!setup) return 'fehler';
  const registration = await openRegistration(token, setup.secret, now);
  if (!registration) return 'abgelaufen';
  const id = await linkId(token);
  const key = `link:${id}`;
  return (await setup.store.get(key)) ? 'danke' : { setup, registration, id, key };
}

/**
 * Link aus der Mail geöffnet: zeigt nur den Knopf „Anmeldung bestätigen“, weil Mail-Prüfprogramme und Virenscanner
 * Links von selbst öffnen (#78).
 */
async function showConfirmation(url: URL, env: RegistrationEnv, now: Date) {
  const token = url.searchParams.get('link') ?? '';
  const link = await checkLink(token, env, now);
  if (typeof link === 'string') return result(url, link);
  const html = confirmHtml(link.registration.trip, token);
  return adjustedPage(url, env, '/anmeldung/bestaetigen', (page) => replaceRegion(page, 'registration-confirm', html));
}

/**
 * Knopf „Anmeldung bestätigen“ angetippt (S3, S14, S17, #78): schickt die Anmeldung an Sebastian. „Danke“ und das
 * Merken des Links gibt es nur, wenn Resend die Mail angenommen hat (#88).
 */
async function confirm(request: Request, url: URL, env: RegistrationEnv, now: Date, wait?: RegistrationOptions['wait']) {
  const form = await request.formData().catch(() => new FormData());
  const link = await checkLink(String(form.get('link') ?? ''), env, now);
  if (typeof link === 'string') return result(url, link);
  const { setup, registration, id, key } = link;
  if (!(await sendMail(registrationMail(registration), setup.apiKey, id, wait))) return result(url, 'fehler');
  // Erst merken, wenn Resend angenommen hat: Scheitert es oder läuft ein anderer Klick noch, geht der Link weiter (S17, #88).
  // Klappt das Merken nicht (Cloudflare nimmt je Eintrag nur einen Schreibvorgang pro Sekunde an, etwa bei zwei
  // gleichzeitigen Klicks), ist die Mail trotzdem verschickt; Resend verschickt sie mit demselben Kennzeichen nicht noch einmal.
  const remaining = Math.ceil((registration.expires - now.getTime()) / 1000);
  await setup.store.put(key, '1', { expirationTtl: Math.max(60, remaining) }).catch(() => undefined);
  return result(url, 'danke');
}

/** Öffnen des Links zeigt den Knopf, erst sein Absenden bestätigt (#78); andere Anfragen gehen an die gebaute Seite. */
async function answerLink(request: Request, url: URL, env: RegistrationEnv, now: Date, wait?: RegistrationOptions['wait']) {
  if (request.method === 'GET') return showConfirmation(url, env, now);
  return request.method === 'POST' ? confirm(request, url, env, now, wait) : null;
}

/** Liest die Einstellungen; ungültige gelten als geschlossen, weil sie schon den Bau aufhalten (settings.ts). */
function settingsFrom(input: unknown): RegistrationSettings {
  try {
    return readRegistrationSettings(input);
  } catch {
    return { open: false };
  }
}

/**
 * Antwortet auf Anfragen, die die Anmeldung betreffen, sonst `null`. Vor dem Anmeldeschluss bleiben die gebauten
 * Seiten unverändert; danach blendet das Programm Knopf und Formular aus (S16).
 */
export function createRegistration(options: RegistrationOptions = {}) {
  const settings = settingsFrom(options.registration ?? settingsFile);
  const clock = options.now ?? (() => new Date());
  return async (request: Request, url: URL, env: RegistrationEnv): Promise<Response | null> => {
    const { pathname } = url;
    try {
      if (pathname === '/anmeldung' && request.method === 'POST') return await submit(request, url, env, settings, clock(), options.wait);
      if (pathname === '/anmeldung/bestaetigen') return await answerLink(request, url, env, clock(), options.wait);
    } catch {
      // Speicher bei Cloudflare nicht erreichbar o. Ä.: dieselbe Meldung wie bei Resend (S17) statt einer leeren Seite.
      return result(url, 'fehler');
    }
    if (request.method !== 'GET' || !settings.open || isRegistrationOpen(settings, clock())) return null;
    if (pathname === '/') return adjustedPage(url, env, '/', (html) => replaceRegion(html, 'registration-button', ''));
    if (pathname === '/anmeldung') return adjustedPage(url, env, '/anmeldung', (html) => replaceRegion(html, 'registration-form', closedHtml()));
    return null;
  };
}
