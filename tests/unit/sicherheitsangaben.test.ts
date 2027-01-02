// Sicherheitsangaben der Seite (SPT-02, Issue #50, Szenarien S1–S3; seit #145 zwei weitere, Szenarien S4 und S5 aus
// #145, Kommentar „Szenarien (01.01.2027)“): Jede Antwort des Programms bei Cloudflare trägt
// sie, egal ob gebaute Datei, Fehlerseite, Umleitung oder Antwort von /redaktion und der Anmeldung zur Fahrt. Ob der
// Browser damit tatsächlich blockiert, prüft tests/e2e/sicherheitsangaben.spec.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../../src/worker.ts';

const env = {
  ASSETS: {
    fetch: async (request: Request) =>
      new URL(request.url).pathname === '/gibt-es-nicht'
        ? new Response('Seite nicht gefunden', { status: 404, headers: { 'content-type': 'text/html' } })
        : new Response('<!doctype html><title>Seite</title>', { status: 200, headers: { 'content-type': 'text/html' } }),
  },
};

/** Die Angaben der Content-Security-Policy als Liste je Name, z. B. `script-src` → [`'self'`]. */
function directives(policy: string | null): Record<string, string[]> {
  assert.ok(policy, 'Content-Security-Policy fehlt');
  return Object.fromEntries(
    policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...values]) => [name, values]),
  );
}

const site = 'https://scpisteundprosecco.de';
const requests: [string, () => Request][] = [
  ['Startseite', () => new Request(`${site}/`)],
  ['/redaktion', () => new Request(`${site}/redaktion`)],
  ['Fehlerseite', () => new Request(`${site}/gibt-es-nicht`)],
  ['Umleitung von www', () => new Request('https://www.scpisteundprosecco.de/redaktion')],
  ['Start der Anmeldung bei GitHub', () => new Request(`${site}/redaktion/anmelden?state=abc`)],
  ['Tausch des Codes gegen den Zugang', () => new Request(`${site}/redaktion/token`, { method: 'POST', body: '{}' })],
  ['Laden in /redaktion', () => new Request(`${site}/redaktion/laden`, { method: 'POST', body: '{}' })],
  ['Anmeldung zur Fahrt', () => new Request(`${site}/anmeldung/bestaetigen?id=gibt-es-nicht`)],
];

describe('Sicherheitsangaben in jeder Antwort (#50)', () => {
  for (const [name, request] of requests) {
    it(`${name}: Code, Stile und Verbindungen nur von der eigenen Seite, kein Einbetten, Referrer nur auf der eigenen Seite`, async () => {
      const response = await worker.fetch(request(), env as unknown as Parameters<typeof worker.fetch>[1]);
      const csp = directives(response.headers.get('content-security-policy'));
      // S3: Eingeschleuster Code darf nichts an fremde Server schicken, weder per Anfrage noch als Bild oder Formular.
      assert.deepEqual(csp['default-src'], ["'none'"]);
      assert.deepEqual(csp['script-src'], ["'self'"]);
      assert.deepEqual(csp['connect-src'], ["'self'"]);
      assert.deepEqual(csp['img-src'], ["'self'", 'blob:']);
      assert.deepEqual(csp['style-src'], ["'self'"]);
      assert.deepEqual(csp['font-src'], ["'self'"]);
      assert.deepEqual(csp['form-action'], ["'self'"]);
      assert.deepEqual(csp['base-uri'], ["'none'"]);
      // S2: Keine Seite, auch keine eigene, darf die Seite einbetten.
      assert.deepEqual(csp['frame-ancestors'], ["'none'"]);
      assert.equal(response.headers.get('referrer-policy'), 'same-origin');
    });
  }

  for (const [name, request] of requests) {
    it(`#145, S4: ${name}: Browser verbindet sich ein Jahr lang nur verschlüsselt und rät keinen Dateityp`, async () => {
      const response = await worker.fetch(request(), env as unknown as Parameters<typeof worker.fetch>[1]);
      assert.match(response.headers.get('strict-transport-security') ?? '', /^max-age=31536000(;|$)/);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    });

    it(`#145, S5: ${name}: „immer verschlüsselt verbinden“ gilt nur für die eigene Adresse, nicht für Bingo, und ohne „Preload“`, async () => {
      const response = await worker.fetch(request(), env as unknown as Parameters<typeof worker.fetch>[1]);
      const value = response.headers.get('strict-transport-security');
      assert.ok(value, 'Strict-Transport-Security fehlt');
      assert.doesNotMatch(value, /includeSubDomains/i);
      assert.doesNotMatch(value, /preload/i);
    });
  }

  it('die Antwort bleibt sonst unverändert (Status, Umleitungsziel, Inhalt)', async () => {
    const redirect = await worker.fetch(new Request('https://www.scpisteundprosecco.de/impressum'), env as never);
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), `${site}/impressum`);
    const missing = await worker.fetch(new Request(`${site}/gibt-es-nicht`), env as never);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('content-type'), 'text/html');
    assert.equal(await missing.text(), 'Seite nicht gefunden');
  });
});
