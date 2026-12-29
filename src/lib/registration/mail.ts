// Mails der Anmeldung zur Fahrt (Issue #34), verschickt über Resend mit dem eigenen Schlüssel der Vereinsseite
// (RESEND_API_KEY, docs/betrieb.md, Schritt F). Nur Text, ohne Bilder und ohne Zählpixel.
import { submittedAt, type PendingRegistration } from './link.ts';
import { formatGermanDateTime } from './settings.ts';

/** Absender beider Mails (Akzeptanzkriterium in #34). */
export const SENDER = 'Ski Club Piste&Prosecco <anmeldung@scpisteundprosecco.de>';

/** Kontaktadresse: Antworten auf die Mail an die Person gehen hierher; Sebastians Mail geht hierher (leitet nur an ihn weiter). */
export const CONTACT_ADDRESS = 'kontakt@scpisteundprosecco.de';

/** Eine Mail für Resend. */
export interface Mail {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
}

/**
 * Die Mail an die Person, die sich anmeldet, mit dem Bestätigungslink (S2). Sie geht an eine ungeprüfte Adresse und
 * enthält deshalb keinen Text aus dem Formular, auch nicht den Vornamen; sonst ließe sich darüber Werbung an Fremde
 * verschicken (#79).
 */
export function confirmationMail(registration: Pick<PendingRegistration, 'email' | 'trip'>, link: string): Mail {
  return {
    to: registration.email,
    replyTo: CONTACT_ADDRESS,
    subject: `Bitte bestätige deine Anmeldung: ${registration.trip}`,
    text: [
      'Hallo,',
      '',
      `du hast dich für „${registration.trip}“ angemeldet. Bitte öffne diesen Link und tippe dort auf „Anmeldung bestätigen“:`,
      '',
      link,
      '',
      'Der Link gilt 24 Stunden. Erst nach dem Tipp auf den Knopf kommt deine Anmeldung bei uns an.',
      '',
      'Hast du dich nicht angemeldet? Dann ignoriere diese Mail einfach; ohne Bestätigung passiert nichts.',
      '',
      'Viele Grüße',
      'Ski Club Piste&Prosecco',
    ].join('\n'),
  };
}

/**
 * Die Mail an Sebastian nach dem Tipp auf „Anmeldung bestätigen“ (#78); „Antworten“ geht an die Person (S3, S4). Für denselben Link ist
 * sie bei jedem Klick Zeichen für Zeichen gleich, sonst lehnt Resend das gleiche Kennzeichen ab; deshalb steht hier
 * die Zeit des Formulars und nicht die des Klicks (#88).
 */
export function registrationMail(registration: PendingRegistration): Mail {
  const name = `${registration.firstName} ${registration.lastName}`;
  return {
    to: CONTACT_ADDRESS,
    replyTo: registration.email,
    subject: `Anmeldung: ${registration.trip} – ${name}`,
    text: [
      `Neue Anmeldung für „${registration.trip}“, abgeschickt am ${formatGermanDateTime(submittedAt(registration))}.`,
      '',
      `Vorname: ${registration.firstName}`,
      `Nachname: ${registration.lastName}`,
      `Mail-Adresse: ${registration.email}`,
      `Handynummer: ${registration.phone || '–'}`,
      'Nachricht:',
      registration.message || '–',
      '',
      `„Antworten“ schreibt direkt an ${registration.firstName}.`,
      'Bitte spätestens 3 Monate nach der Fahrt löschen (Datenschutzerklärung, „Anmeldung zur Fahrt“).',
    ].join('\n'),
  };
}

/** Pausen vor jedem erneuten Fragen, solange Resend „läuft noch“ meldet (#88). */
const RETRY_PAUSES_MS = [500, 1000, 1500, 2000];

/** Später als so lange nach der ersten Anfrage fragt das Programm nicht mehr, auch wenn Resend langsam antwortet (#88). */
const RETRY_LIMIT_MS = 5000;

/** Wartet so viele Millisekunden. */
export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Ob Resend meldet, dass ein Auftrag mit demselben Kennzeichen noch läuft; jede andere 409 ist ein Fehler. */
async function isStillRunning(response: Response): Promise<boolean> {
  if (response.status !== 409) return false;
  // Eine Antwort ohne lesbaren Grund zählt als Fehler, damit nie „Danke“ ohne angenommene Mail erscheint.
  const answer = (await response.json().catch(() => null)) as { name?: unknown } | null;
  return answer?.name === 'concurrent_idempotent_requests';
}

/**
 * Schickt eine Mail über Resend; `true` nur, wenn Resend sie angenommen hat (#88). Mit `idempotencyKey` verschickt
 * Resend dieselbe Mail innerhalb von 24 Stunden nur einmal (S14), solange der Inhalt gleich ist. Läuft ein Auftrag
 * mit demselben Kennzeichen noch (zweiter Klick im selben Moment), steht nicht fest, ob er klappt: Dann fragt die
 * Funktion nach kurzen Pausen unverändert erneut, zuletzt nach etwa 5 Sekunden, und gibt dann mit `false` auf.
 */
export async function sendMail(mail: Mail, apiKey: string, idempotencyKey?: string, wait = pause): Promise<boolean> {
  const headers: Record<string, string> = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
  if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
  const body = JSON.stringify({ from: SENDER, to: [mail.to], reply_to: mail.replyTo, subject: mail.subject, text: mail.text });
  const send = () => fetch('https://api.resend.com/emails', { method: 'POST', headers, body, signal: AbortSignal.timeout(10_000) });
  const lastRetry = Date.now() + RETRY_LIMIT_MS;
  try {
    let response = await send();
    for (const ms of RETRY_PAUSES_MS) {
      const remaining = lastRetry - Date.now();
      if (remaining <= 0 || !(await isStillRunning(response))) break;
      await wait(Math.min(ms, remaining));
      response = await send();
    }
    return response.ok;
  } catch {
    // Netz weg oder Zeit abgelaufen: Die Seite meldet „Das hat nicht geklappt …“ (S17). Kam die Mail doch noch an,
    // verhindert das Kennzeichen beim nächsten Klick eine zweite.
    return false;
  }
}
