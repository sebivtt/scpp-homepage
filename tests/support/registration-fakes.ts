// Ersatz für Speicher und Mailversand der Anmeldung zur Fahrt (#34), damit Tests nie echte Mails verschicken und
// nichts bei Cloudflare speichern. Genutzt von tests/unit/anmeldung.test.ts und tests/e2e/anmeldung.spec.ts.

/** Ein Eintrag im Ersatz-Speicher, mit der Lebensdauer, die das Programm verlangt hat. */
export interface StoredEntry {
  value: string;
  expirationTtl?: number;
}

/** Ersatz für den Speicher bei Cloudflare (KV): merkt sich Werte und die verlangte Lebensdauer in Sekunden. */
export function fakeStore() {
  const entries = new Map<string, StoredEntry>();
  return {
    entries,
    async get(key: string) {
      return entries.get(key)?.value ?? null;
    },
    async put(key: string, value: string, options?: { expirationTtl?: number }) {
      entries.set(key, { value, expirationTtl: options?.expirationTtl });
    },
  };
}

/** Eine Mail, wie sie bei Resend angekommen wäre. */
export interface SentMail {
  from: string;
  to: string[];
  reply_to?: string | string[];
  subject: string;
  text: string;
  html?: string;
  idempotencyKey: string | null;
  authorization: string | null;
}

/** Eine Fehlermeldung von Resend, wie sie seine Doku („Errors“) und sein Programmpaket beschreiben. */
const resendError = (statusCode: number, name: string) =>
  new Response(JSON.stringify({ statusCode, name, message: name }), { status: statusCode, headers: { 'content-type': 'application/json' } });

/**
 * Ersetzt `fetch` für Anfragen an Resend und merkt sich jede verschickte Mail. Andere Adressen beantwortet der Ersatz
 * nicht, damit kein Test fremde Server fragt. Kennzeichen („Idempotency-Key“) wirken wie bei Resend: gleicher Inhalt
 * noch einmal ergibt dieselbe Antwort ohne zweite Mail, anderer Inhalt oder ein noch laufender Auftrag eine 409 (#88).
 * `state.fail`: Resend ist nicht erreichbar (S17). `state.hold`: Ein neuer Auftrag läuft, bis das Versprechen
 * entschieden ist; `false` lässt ihn scheitern. `state.conflict`: Jede Anfrage bekommt diese Antwort.
 */
export function fakeResend() {
  const mails: SentMail[] = [];
  const requests: string[] = [];
  const bodies: string[] = [];
  const running = new Set<string>();
  const accepted = new Map<string, string>();
  const state: { fail: boolean; hold?: Promise<boolean>; conflict?: () => Response } = { fail: false };
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    requests.push(request.url);
    if (request.url !== 'https://api.resend.com/emails') throw new Error(`Unerwartete Anfrage an ${request.url}`);
    const text = await request.text();
    bodies.push(text);
    if (state.fail) return resendError(503, 'nicht_erreichbar');
    if (state.conflict) return state.conflict();
    const idempotencyKey = request.headers.get('idempotency-key');
    if (idempotencyKey !== null) {
      if (running.has(idempotencyKey)) return resendError(409, 'concurrent_idempotent_requests');
      const earlier = accepted.get(idempotencyKey);
      if (earlier !== undefined) return earlier === text ? Response.json({ id: 'mail-schon-verschickt' }) : resendError(409, 'invalid_idempotent_request');
      if (state.hold) {
        running.add(idempotencyKey);
        const works = await state.hold;
        running.delete(idempotencyKey);
        if (!works) return resendError(500, 'application_error');
      }
      accepted.set(idempotencyKey, text);
    }
    const body = JSON.parse(text) as Omit<SentMail, 'idempotencyKey' | 'authorization'>;
    mails.push({
      ...body,
      to: Array.isArray(body.to) ? body.to : [body.to],
      idempotencyKey,
      authorization: request.headers.get('authorization'),
    });
    return Response.json({ id: `mail-${mails.length}` });
  };
  return { mails, requests, bodies, state, fetch };
}

/** Der Bestätigungslink aus einer Mail an die Person, die sich anmeldet. */
export function confirmationLink(mail: SentMail): string {
  const match = mail.text.match(/https?:\/\/\S+\/anmeldung\/bestaetigen\?\S+/);
  if (!match) throw new Error(`Kein Bestätigungslink in der Mail:\n${mail.text}`);
  return match[0];
}

/** Erfundene Angaben einer Anmeldung (CLAUDE.md, „Datenschutz und Sicherheit“). */
export const anna = {
  firstName: 'Anna',
  lastName: 'Beispiel',
  email: 'anna@example.org',
  phone: '0151 0000000',
  message: 'Ich bringe meine eigenen Ski mit.',
};
