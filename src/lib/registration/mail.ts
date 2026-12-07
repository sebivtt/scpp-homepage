// Mails der Anmeldung zur Fahrt (Issue #34), verschickt über Resend mit dem eigenen Schlüssel der Vereinsseite
// (RESEND_API_KEY, docs/betrieb.md, Schritt F). Nur Text, ohne Bilder und ohne Zählpixel.
import type { PendingRegistration } from './link.ts';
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

/** Die Mail an die Person, die sich anmeldet, mit dem Bestätigungslink (S2). */
export function confirmationMail(registration: Pick<PendingRegistration, 'firstName' | 'email' | 'trip'>, link: string): Mail {
  return {
    to: registration.email,
    replyTo: CONTACT_ADDRESS,
    subject: `Bitte bestätige deine Anmeldung: ${registration.trip}`,
    text: [
      `Hallo ${registration.firstName},`,
      '',
      `du hast dich für „${registration.trip}“ angemeldet. Bitte bestätige deine Anmeldung über diesen Link:`,
      '',
      link,
      '',
      'Der Link gilt 24 Stunden. Erst nach dem Klick kommt deine Anmeldung bei uns an.',
      '',
      'Hast du dich nicht angemeldet? Dann ignoriere diese Mail einfach; ohne Klick passiert nichts.',
      '',
      'Viele Grüße',
      'Ski Club Piste&Prosecco',
    ].join('\n'),
  };
}

/** Die Mail an Sebastian nach dem Klick auf den Link; „Antworten“ geht an die Person (S3, S4). */
export function registrationMail(registration: PendingRegistration, confirmedAt: Date): Mail {
  const name = `${registration.firstName} ${registration.lastName}`;
  return {
    to: CONTACT_ADDRESS,
    replyTo: registration.email,
    subject: `Anmeldung: ${registration.trip} – ${name}`,
    text: [
      `Neue Anmeldung für „${registration.trip}“, bestätigt am ${formatGermanDateTime(confirmedAt)}.`,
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

/**
 * Schickt eine Mail über Resend; `true`, wenn Resend sie angenommen hat. Mit `idempotencyKey` verschickt Resend
 * dieselbe Mail innerhalb von 24 Stunden nur einmal, auch bei zwei gleichzeitigen Klicks (S14).
 */
export async function sendMail(mail: Mail, apiKey: string, idempotencyKey?: string): Promise<boolean> {
  const headers: Record<string, string> = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
  if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers,
      body: JSON.stringify({ from: SENDER, to: [mail.to], reply_to: mail.replyTo, subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(10_000),
    });
    // 409: Dieselbe Mail ist gerade schon unterwegs (zweiter Klick im selben Moment); sie kommt einmal an.
    return response.ok || (idempotencyKey !== undefined && response.status === 409);
  } catch {
    // Netz weg oder Zeit abgelaufen: Die Seite meldet „Das hat nicht geklappt …“ (S17), nichts ist halb verschickt.
    return false;
  }
}
