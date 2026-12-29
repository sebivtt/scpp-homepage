// Vorschau ohne Schlüssel (#77): Im Worker `scpp-homepage-vorschau` bekommt das Programm nur die gebauten Dateien,
// keine Geheimnisse und keinen Speicher (wrangler.vorschau.jsonc). Szenarien S5 und S6 aus #77, Kommentar
// „Szenarien (21.12.2026)“. Die Texte der Seiten prüfen tests/e2e/anmeldung.spec.ts und tests/e2e/redaktion.spec.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createWorker } from '../../src/worker.ts';
import { anna } from '../support/registration-fakes.ts';
import { RESULTS } from '../../src/lib/registration/texts.ts';

const PREVIEW = 'https://pr-7-scpp-homepage-vorschau.scpisteundprosecco.workers.dev';
const OPEN = { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'testfahrt' };

/** Was Cloudflare dem Programm im Worker für Vorschauen mitgibt: nur die Dateien der Seite (Bindung aus den Einstellungen). */
function previewEnv() {
  const text = readFileSync(new URL('../../wrangler.vorschau.jsonc', import.meta.url), 'utf8');
  const config = JSON.parse(text.split('\n').filter((line) => !/^\s*\/\//.test(line)).join('\n')) as { assets: { binding: string }; kv_namespaces?: unknown };
  assert.equal(config.assets.binding, 'ASSETS');
  assert.equal(config.kv_namespaces, undefined, 'kein Speicher');
  return { ASSETS: { fetch: async () => new Response('<title>Ski Club Piste&amp;Prosecco</title>', { status: 200 }) } };
}

let outgoing: string[];
const originalFetch = globalThis.fetch;
beforeEach(() => {
  outgoing = [];
  // Jede Anfrage an einen fremden Server (Resend, GitHub) wird gemerkt und abgelehnt.
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    outgoing.push(String(input instanceof Request ? input.url : input));
    return new Response('nicht erwartet', { status: 500 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const worker = () => createWorker({ registration: OPEN, now: () => new Date('2027-03-01T10:00:00+01:00'), editorFetch: globalThis.fetch });

describe('Vorschau ohne Schlüssel und ohne Speicher (#77)', () => {
  it('S1: die Seite selbst zeigt die Vorschau normal', async () => {
    const response = await worker().fetch(new Request(`${PREVIEW}/`), previewEnv());
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Ski Club Piste&amp;Prosecco/);
  });

  it('S5: Carla schickt die Anmeldung ab und sieht „Das hat nicht geklappt …“; keine Mail geht raus', async () => {
    const response = await worker().fetch(
      new Request(`${PREVIEW}/anmeldung`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '203.0.113.5' },
        body: new URLSearchParams({ website: '', ...anna, email: 'carla@example.org' }).toString(),
      }),
      previewEnv(),
    );
    assert.equal(response.headers.get('location'), `${PREVIEW}/anmeldung/fehler`);
    assert.match(RESULTS.fehler, /^Das hat nicht geklappt\./);
    assert.deepEqual(outgoing, []);
  });

  it('S6: „Anmelden“ in /redaktion führt zu „noch nicht eingerichtet“, nicht zu GitHub', async () => {
    const response = await worker().fetch(new Request(`${PREVIEW}/redaktion/anmelden?state=abc`), previewEnv());
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), `${PREVIEW}/redaktion?fehler=einrichtung`);
  });

  it('S6: eine Speicher-Anfrage direkt an das Programm ergibt 503 „Das Speichern ist noch nicht eingerichtet.“; nichts geht an GitHub', async () => {
    const response = await worker().fetch(
      new Request(`${PREVIEW}/redaktion/speichern`, {
        method: 'POST',
        headers: { origin: PREVIEW, authorization: 'Bearer zugang-beispiel', 'content-type': 'application/json' },
        body: JSON.stringify({ base: 'abc', files: [] }),
      }),
      previewEnv(),
    );
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Das Speichern ist noch nicht eingerichtet.' });
    assert.deepEqual(outgoing, []);
  });
});
