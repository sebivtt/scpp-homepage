// www leitet auf die Hauptadresse um (NFA-01, Issue #2); alles andere liefern die Dateien der Seite aus.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../../src/worker.ts';

/** Ersatz für die Dateien der Seite bei Cloudflare: merkt sich, welche Adresse angefragt wurde. */
function fakeAssets() {
  const requested: string[] = [];
  return {
    requested,
    env: {
      ASSETS: {
        fetch: async (request: Request) => {
          requested.push(request.url);
          return new Response('Seite', { status: 200 });
        },
      },
    },
  };
}

describe('Weiterleitung von www', () => {
  it('www leitet dauerhaft auf die Hauptadresse um und behält Pfad und Anhang', async () => {
    const { env, requested } = fakeAssets();
    const response = await worker.fetch(new Request('https://www.scpisteundprosecco.de/impressum?x=1'), env);
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), 'https://scpisteundprosecco.de/impressum?x=1');
    assert.deepEqual(requested, []);
  });

  it('www ohne Verschlüsselung (http) leitet auf die verschlüsselte Hauptadresse (https) um', async () => {
    const { env } = fakeAssets();
    const response = await worker.fetch(new Request('http://www.scpisteundprosecco.de/'), env);
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), 'https://scpisteundprosecco.de/');
  });

  it('die Hauptadresse zeigt die Seite ohne Umleitung', async () => {
    const { env, requested } = fakeAssets();
    const response = await worker.fetch(new Request('https://scpisteundprosecco.de/'), env);
    assert.equal(response.status, 200);
    assert.deepEqual(requested, ['https://scpisteundprosecco.de/']);
  });

  it('Vorschau-Adressen zeigen die Seite ohne Umleitung', async () => {
    const { env, requested } = fakeAssets();
    const url = 'https://pr-7-scpp-homepage.scpisteundprosecco.workers.dev/';
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 200);
    assert.deepEqual(requested, [url]);
  });
});
