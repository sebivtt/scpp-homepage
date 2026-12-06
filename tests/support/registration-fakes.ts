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

/**
 * Ersetzt `fetch` für Anfragen an Resend und merkt sich jede Mail. `fail` lässt Resend so tun, als sei es nicht
 * erreichbar (S17). Andere Adressen beantwortet der Ersatz nicht, damit kein Test fremde Server fragt.
 */
export function fakeResend() {
  const mails: SentMail[] = [];
  const requests: string[] = [];
  const state = { fail: false };
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    requests.push(request.url);
    if (request.url !== 'https://api.resend.com/emails') throw new Error(`Unerwartete Anfrage an ${request.url}`);
    if (state.fail) return new Response(JSON.stringify({ message: 'nicht erreichbar' }), { status: 503 });
    const body = (await request.json()) as Omit<SentMail, 'idempotencyKey' | 'authorization'>;
    mails.push({
      ...body,
      to: Array.isArray(body.to) ? body.to : [body.to],
      idempotencyKey: request.headers.get('idempotency-key'),
      authorization: request.headers.get('authorization'),
    });
    return new Response(JSON.stringify({ id: `mail-${mails.length}` }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { mails, requests, state, fetch };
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
