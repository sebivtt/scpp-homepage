// Der Bestätigungslink der Anmeldung zur Fahrt (Issue #34). Die Angaben stecken verschlüsselt im Link selbst, damit
// die Seite sie nirgends speichern muss: Erst wenn die Person den Link öffnet und dort den Knopf antippt
// (#78), schickt das Programm bei Cloudflare sie an Sebastian. Den Schlüssel kennt nur das Programm (REGISTRATION_SECRET,
// docs/betrieb.md, Schritt F); wer den Link verändert, macht ihn ungültig.
import type { RegistrationValues } from './form.ts';

/** Eine abgeschickte, noch nicht bestätigte Anmeldung, wie sie im Link steckt. */
export interface PendingRegistration extends RegistrationValues {
  /** Name der Fahrt beim Absenden; gilt auch, wenn die Einstellungen sich danach ändern (S16). */
  trip: string;
  /** Bis wann der Link gilt, in Millisekunden seit 1970. */
  expires: number;
}

/** Wie lange ein Link gilt (S3, S13). */
export const LINK_LIFETIME_MS = 24 * 60 * 60 * 1000;

/** Wann das Formular abgeschickt wurde; steht mit dem Ende der Gültigkeit fest im Link (#88). */
export function submittedAt(registration: PendingRegistration): Date {
  return new Date(registration.expires - LINK_LIFETIME_MS);
}

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

const toHex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

async function encryptionKey(secret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest('SHA-256', encoder.encode(`anmeldung-link:${secret}`));
  return crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Verschlüsselt eine Anmeldung zu dem Teil des Links, der nach `?link=` steht. */
export async function sealRegistration(registration: PendingRegistration, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = encoder.encode(JSON.stringify(registration));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(secret), plain));
  const bytes = new Uint8Array(iv.length + sealed.length);
  bytes.set(iv);
  bytes.set(sealed, iv.length);
  return toBase64Url(bytes);
}

/**
 * Entschlüsselt den Link. Liefert `null`, wenn er verändert, unvollständig oder abgelaufen ist; die Seite zeigt dann
 * „Dieser Link ist abgelaufen …“ (S13).
 */
export async function openRegistration(token: string, secret: string, now: Date): Promise<PendingRegistration | null> {
  let registration: PendingRegistration;
  try {
    const bytes = fromBase64Url(token);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, await encryptionKey(secret), bytes.slice(12));
    registration = JSON.parse(new TextDecoder().decode(plain)) as PendingRegistration;
  } catch {
    // Verändert oder abgeschnitten: Die Person soll sich einfach neu anmelden, ein Fehler der Seite ist das nicht.
    return null;
  }
  return typeof registration.expires === 'number' && registration.expires > now.getTime() ? registration : null;
}

/**
 * Kennzeichen eines Links ohne Personendaten, um doppelte Klicks zu erkennen (S14). Gerechnet über den Inhalt, nicht
 * über den Text: Im letzten Zeichen zählen nicht alle Bits, ein dort veränderter Link ist sonst ein „anderer“.
 */
export async function linkId(token: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', fromBase64Url(token)));
}

/**
 * Kennzeichen einer Verbindung für die Grenze von 5 Anmeldungen pro Stunde (S8). Aus der IP-Adresse und dem
 * geheimen Schlüssel gerechnet, sodass sich die IP-Adresse daraus nicht zurückgewinnen lässt.
 */
export async function connectionId(ip: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(`anmeldung-verbindung:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(ip)));
}
