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
    const url = 'https://pr-7-scpp-homepage-vorschau.scpisteundprosecco.workers.dev/';
    const response = await worker.fetch(new Request(url), env);
    assert.equal(response.status, 200);
    assert.deepEqual(requested, [url]);
  });
});

// Anmeldung im Bearbeitungsbereich über GitHub (SPT-02 Teil B, Issue #23). Der geheime Schlüssel der Anmeldung liegt
// nur bei Cloudflare; das Programm tauscht damit den Code von GitHub gegen einen Zugang für den Browser.
describe('Anmeldung für /redaktion', () => {
  const configured = () => ({ ...fakeAssets().env, GITHUB_CLIENT_ID: 'Iv1.beispiel', GITHUB_CLIENT_SECRET: 'geheim-beispiel' });

  /** Ersetzt für einen Test die Anfragen des Programms an fremde Server und merkt sich, was gesendet wurde. */
  async function withGitHub(answer: Record<string, unknown>, run: (sent: { url: string; body: string }[]) => Promise<void>) {
    const original = globalThis.fetch;
    const sent: { url: string; body: string }[] = [];
    globalThis.fetch = async (input, init) => {
      sent.push({ url: String(input), body: String(init?.body ?? '') });
      // Wie das echte GitHub: ohne User-Agent 403 (#62, unabhängige Prüfung, Befund 1).
      if (!new Headers(init?.headers).get('user-agent')) return new Response('Please make sure your request has a User-Agent header', { status: 403 });
      return new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    try {
      await run(sent);
    } finally {
      globalThis.fetch = original;
    }
  }

  const exchange = (env: object, origin = 'https://scpisteundprosecco.de') =>
    worker.fetch(
      new Request('https://scpisteundprosecco.de/redaktion/token', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ code: 'code-beispiel' }),
      }),
      env as Parameters<typeof worker.fetch>[1],
    );

  it('„Anmelden mit GitHub“ führt zu GitHub und von dort zurück nach /redaktion', async () => {
    const response = await worker.fetch(new Request('https://scpisteundprosecco.de/redaktion/anmelden?state=abc123'), configured());
    assert.equal(response.status, 302);
    const target = new URL(response.headers.get('location') ?? '');
    assert.equal(target.origin + target.pathname, 'https://github.com/login/oauth/authorize');
    assert.equal(target.searchParams.get('client_id'), 'Iv1.beispiel');
    assert.equal(target.searchParams.get('state'), 'abc123');
    assert.equal(target.searchParams.get('redirect_uri'), 'https://scpisteundprosecco.de/redaktion');
    assert.ok(!response.headers.get('location')?.includes('geheim'));
  });

  it('ist die Anmeldung noch nicht eingerichtet, sagt /redaktion das, statt kaputt zu sein', async () => {
    const response = await worker.fetch(new Request('https://scpisteundprosecco.de/redaktion/anmelden?state=abc'), fakeAssets().env);
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), 'https://scpisteundprosecco.de/redaktion?fehler=einrichtung');
    assert.equal((await exchange(fakeAssets().env)).status, 503);
  });

  it('tauscht den Code von GitHub gegen einen Zugang; der geheime Schlüssel geht nur an GitHub', async () => {
    await withGitHub({ access_token: 'zugang-beispiel', token_type: 'bearer' }, async (sent) => {
      const response = await exchange(configured());
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { token: 'zugang-beispiel' });
      assert.equal(sent.length, 1);
      assert.equal(sent[0].url, 'https://github.com/login/oauth/access_token');
      assert.match(sent[0].body, /geheim-beispiel/);
      assert.match(sent[0].body, /code-beispiel/);
    });
  });

  it('lehnt GitHub den Code ab, kommt eine Fehlermeldung statt eines Zugangs', async () => {
    await withGitHub({ error: 'bad_verification_code' }, async () => {
      const response = await exchange(configured());
      assert.equal(response.status, 400);
      assert.equal(((await response.json()) as { token?: string }).token, undefined);
    });
  });

  it('fremde Seiten können keinen Zugang anfordern', async () => {
    await withGitHub({ access_token: 'zugang-beispiel' }, async (sent) => {
      const response = await exchange(configured(), 'https://boese.example.org');
      assert.equal(response.status, 403);
      assert.equal(sent.length, 0);
    });
  });

  it('/redaktion selbst liefert die Seite aus den Dateien aus', async () => {
    const { env, requested } = fakeAssets();
    const response = await worker.fetch(new Request('https://scpisteundprosecco.de/redaktion'), env);
    assert.equal(response.status, 200);
    assert.deepEqual(requested, ['https://scpisteundprosecco.de/redaktion']);
  });
});
