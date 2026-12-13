// Mitpflegende ohne Schreibrecht im Repo (#43): /redaktion lädt und speichert über das Programm bei Cloudflare
// (src/worker.ts) mit dem Zugang der GitHub App. Wer pflegen darf, steht in der Liste REDAKTION_EDITORS; Sebastian
// darf immer. Szenarien S1–S7 aus #43, Kommentar „Szenarien (07.12.2026)“. Geprüft wird über das Programm selbst,
// gegen das nachgebaute GitHub (tests/support/fake-github.ts); wie die Seite das zeigt, prüft
// tests/e2e/redaktion-ohne-schreibrecht.spec.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { planChanges, sectionsFromFiles, type ChangePlan } from '../../src/lib/redaktion/editor.ts';
import type { Base } from '../../src/lib/redaktion/github.ts';
import { createWorker } from '../../src/worker.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { testSectionFiles } from '../support/site-copy.ts';
import { TEST_APP_CLIENT_ID, TEST_APP_CLIENT_SECRET, TEST_APP_PRIVATE_KEY, TEST_APP_PRIVATE_KEY_PKCS8 } from '../support/test-app-key.ts';

const ORIGIN = 'https://scpisteundprosecco.de';
const APP_WRITER = 'scpp-redaktion[bot]';

const repoFiles = (): Record<string, string> => ({
  ...Object.fromEntries(
    Object.entries(testSectionFiles())
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([name, content]) => [`src/content/sections/${name}`, content]),
  ),
  'src/content/registration.json': '{\n  "open": false\n}\n',
  'src/pages/datenschutz.astro': '<h1>Datenschutz</h1>',
});

/** Einstellungen bei Cloudflare: Schlüssel der App und, falls angegeben, die Liste der Mitpflegenden. */
function settings(editors?: string, privateKey = TEST_APP_PRIVATE_KEY) {
  return {
    ASSETS: { fetch: async () => new Response('Seite') },
    GITHUB_CLIENT_ID: TEST_APP_CLIENT_ID,
    GITHUB_CLIENT_SECRET: TEST_APP_CLIENT_SECRET,
    GITHUB_APP_PRIVATE_KEY: privateKey,
    ...(editors === undefined ? {} : { REDAKTION_EDITORS: editors }),
  };
}

type Settings = ReturnType<typeof settings>;
interface Loaded {
  login: string;
  base: Base;
  files: { id: string; text: string }[];
}

/** Das Programm bei Cloudflare, das GitHub nur über das nachgebaute GitHub erreicht. */
function program(fake: FakeGitHub) {
  const worker = createWorker({ editorFetch: (input, init) => fake.handle(new Request(input, init)) });
  const call = (path: string, token: string, env: Settings, body: unknown = {}, origin = ORIGIN) =>
    worker.fetch(
      new Request(`${ORIGIN}${path}`, {
        method: 'POST',
        headers: { origin, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env as Parameters<typeof worker.fetch>[1],
    );
  return {
    load: (token: string, env: Settings) => call('/redaktion/laden', token, env),
    save: (token: string, env: Settings, base: Base, plan: ChangePlan) => call('/redaktion/speichern', token, env, { base, plan }),
    call,
  };
}

/** Plan, der den ersten Abschnitt im Text ändert, wie „Über uns“ in S1. */
function changeFirstText(state: Loaded): ChangePlan {
  const list = sectionsFromFiles(state.files);
  list[0] = { ...list[0], body: `${list[0].body}\n\nNeu von Hand ergänzt.` };
  return planChanges(list, state.files);
}

async function loaded(response: Response): Promise<Loaded> {
  assert.equal(response.status, 200);
  return (await response.json()) as Loaded;
}

const changedSections = (fake: FakeGitHub) => {
  const branch = fake.openPulls()[0]?.head.ref ?? '';
  const now = fake.filesOn(branch);
  const before = fake.filesOn('main');
  return Object.keys(now).filter((path) => now[path] !== before[path]);
};

describe('Speichern ohne Schreibrecht über das Programm bei Cloudflare (#43)', () => {
  it('S1: Wer auf der Liste steht, kann ohne Schreibrecht im Repo speichern; geschrieben hat nur die App', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('anna-beispiel, carla-beispiel');
    const state = await loaded(await load('token-carla', env));
    assert.equal(state.login, 'carla-beispiel');
    const response = await save('token-carla', env, state.base, changeFirstText(state));
    assert.equal(response.status, 200);
    assert.equal(((await response.json()) as { status: string }).status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    assert.match(fake.openPulls()[0].head.ref, /^redaktion\//);
    assert.equal(changedSections(fake).length, 1);
    assert.match(changedSections(fake)[0], /^src\/content\/sections\/[^/]+\.md$/);
    assert.ok(fake.writes.length > 0);
    assert.deepEqual(fake.writes.filter((entry) => !entry.startsWith(`${APP_WRITER} `)), []);
    // Der Zugang der App gilt nur für dieses Repo und nur für Inhalte und Pull Requests.
    assert.deepEqual(fake.appTokenRequests[0], { repositories: ['scpp-homepage'], permissions: { contents: 'write', pull_requests: 'write' } });
  });

  it('jede Anfrage an GitHub schickt einen User-Agent mit, sonst lehnt GitHub sie ab (#62)', async () => {
    const fake = createFakeGitHub(repoFiles());
    // Das nachgebaute GitHub verhält sich wie das echte: ohne User-Agent 403.
    const bare = await fake.handle(new Request('https://api.github.com/repos/sebivtt/scpp-homepage/installation'));
    assert.equal(bare.status, 403);
    assert.match(await bare.text(), /User-Agent/);
    // Laden und Speichern holen dabei den Zugang der App, lesen und schreiben; alles geht durch.
    const { load, save } = program(fake);
    const env = settings('carla-beispiel');
    const state = await loaded(await load('token-carla', env));
    const response = await save('token-carla', env, state.base, changeFirstText(state));
    assert.equal(response.status, 200);
    assert.ok(fake.requests.some((request) => request.endsWith('/installation')));
    assert.ok(fake.writes.length > 0);
  });

  it('S1: Der Schlüssel der App geht in beiden Formen, wie GitHub ihn ausgibt und umgewandelt', async () => {
    const fake = createFakeGitHub(repoFiles());
    const state = await loaded(await program(fake).load('token-carla', settings('carla-beispiel', TEST_APP_PRIVATE_KEY_PKCS8)));
    assert.equal(state.login, 'carla-beispiel');
    // Bei Cloudflare eingefügt, gehen Zeilenumbrüche manchmal verloren.
    const oneLine = TEST_APP_PRIVATE_KEY.replace(/\n/g, ' ');
    assert.equal((await program(createFakeGitHub(repoFiles())).load('token-carla', settings('carla-beispiel', oneLine))).status, 200);
  });

  it('S2: Wer nicht auf der Liste steht, bekommt nichts zum Bearbeiten und kann nichts speichern', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('anna-beispiel');
    const refused = await load('token-ben', env);
    assert.equal(refused.status, 403);
    const answer = (await refused.json()) as { login?: string; files?: unknown };
    assert.equal(answer.login, 'ben-beispiel');
    assert.equal(answer.files, undefined);
    const anna = await loaded(await load('token-anna', env));
    assert.equal((await save('token-ben', env, anna.base, changeFirstText(anna))).status, 403);
    assert.deepEqual(fake.writes, []);
    assert.deepEqual(fake.branches(), ['main']);
  });

  it('S3: Mitpflegende brauchen keine Rechte im Repo; ihr Zugang dient nur dazu, sie zu erkennen', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('carla-beispiel');
    const state = await loaded(await load('token-carla', env));
    await save('token-carla', env, state.base, changeFirstText(state));
    assert.deepEqual(fake.writes.filter((entry) => entry.startsWith('carla-beispiel ')), []);
    // Übernehmen kann das Programm nicht: Es fragt GitHub nie danach.
    assert.deepEqual(fake.requests.filter((request) => /\/merge$/.test(request)), []);
  });

  it('S3: Die Anleitung schaltet Mitpflegende über die Liste frei, nicht mit Schreibrecht im Repo', () => {
    const guide = readFileSync('docs/betrieb.md', 'utf8');
    const unlock = guide.slice(guide.indexOf('**Eine Person freischalten**'), guide.indexOf('## Wenn etwas schiefgeht'));
    assert.ok(unlock.length > 0);
    assert.match(unlock, /REDAKTION_EDITORS/);
    assert.doesNotMatch(unlock, /„Write“|Collaborators/);
  });

  it('S4: Eine manipulierte Anfrage für eine Datei außerhalb der Abschnitte wird abgelehnt, nichts wird geschrieben', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('anna-beispiel');
    const state = await loaded(await load('token-anna', env));
    const attempts: ChangePlan[] = [
      { writes: [{ path: 'src/pages/datenschutz.astro', content: '<h1>Geändert</h1>' }], deletes: [] },
      { writes: [{ path: 'src/content/sections/../../pages/datenschutz.astro', content: 'x' }], deletes: [] },
      { writes: [{ path: 'src/content/sections/bilder/x.jpg', content: 'eA==', encoding: 'base64' }], deletes: ['src/pages/datenschutz.astro'] },
    ];
    for (const plan of attempts) {
      const response = await save('token-anna', env, state.base, plan);
      assert.equal(response.status, 400, JSON.stringify(plan));
    }
    const nonsense = await program(fake).call('/redaktion/speichern', 'token-anna', env, { base: state.base, plan: { writes: [{ path: 42 }] } });
    assert.equal(nonsense.status, 400);
    assert.deepEqual(fake.writes, []);
    assert.equal(fake.filesOn('main')['src/pages/datenschutz.astro'], '<h1>Datenschutz</h1>');
  });

  it('S4: Ein manipulierter Zweig im Stand schreibt nur auf den Zweig des offenen Vorschlags, nie auf main', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('anna-beispiel');
    const first = await loaded(await load('token-anna', env));
    await save('token-anna', env, first.base, changeFirstText(first));
    const mainBefore = fake.filesOn('main');
    const state = await loaded(await load('token-anna', env));
    assert.ok(state.base.pullRequest);
    const forged: Base = { ...state.base, pullRequest: { ...state.base.pullRequest, branch: 'main' } };
    await save('token-anna', env, forged, changeFirstText(state));
    assert.deepEqual(fake.filesOn('main'), mainBefore);
    assert.deepEqual(fake.writes.filter((entry) => entry.endsWith('/git/refs/heads/main')), []);
  });

  it('S4: Anfragen von fremden Seiten lehnt das Programm ab', async () => {
    const fake = createFakeGitHub(repoFiles());
    const response = await program(fake).call('/redaktion/laden', 'token-anna', settings('anna-beispiel'), {}, 'https://boese.example.org');
    assert.equal(response.status, 403);
    assert.deepEqual(fake.requests, []);
  });

  it('S5: Wer von der Liste genommen wird, kann ab dem nächsten Veröffentlichen nichts mehr speichern', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const state = await loaded(await load('token-anna', settings('anna-beispiel, dirk-beispiel')));
    const response = await save('token-anna', settings('dirk-beispiel'), state.base, changeFirstText(state));
    assert.equal(response.status, 403);
    assert.equal(((await response.json()) as { login?: string }).login, 'anna-beispiel');
    assert.deepEqual(fake.writes, []);
  });

  it('S6: Sebastian bearbeitet und speichert, ohne auf der Liste zu stehen, auch ganz ohne Liste', async () => {
    for (const env of [settings(), settings('anna-beispiel'), settings('')]) {
      const fake = createFakeGitHub(repoFiles());
      const { load, save } = program(fake);
      const state = await loaded(await load('token-sebastian', env));
      assert.equal(state.login, 'sebivtt');
      assert.equal(((await (await save('token-sebastian', env, state.base, changeFirstText(state))).json()) as { status: string }).status, 'saved');
    }
  });

  it('ohne Liste sehen alle außer Sebastian die Meldung statt einer kaputten Seite', async () => {
    const response = await program(createFakeGitHub(repoFiles())).load('token-anna', settings());
    assert.equal(response.status, 403);
    assert.equal(((await response.json()) as { login?: string }).login, 'anna-beispiel');
  });

  it('die Liste erkennt GitHub-Namen unabhängig von Groß- und Kleinschreibung, getrennt durch Komma oder Zeilen', async () => {
    const env = settings('Dirk-Beispiel\n ANNA-beispiel ,erika-beispiel');
    for (const token of ['token-anna', 'token-dirk', 'token-erika']) {
      assert.equal((await program(createFakeGitHub(repoFiles())).load(token, env)).status, 200, token);
    }
    assert.equal((await program(createFakeGitHub(repoFiles())).load('token-ben', env)).status, 403);
  });

  it('S7: Im Vorschlag und im Verlauf steht der GitHub-Name dessen, der gespeichert hat', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('carla-beispiel');
    const state = await loaded(await load('token-carla', env));
    await save('token-carla', env, state.base, changeFirstText(state));
    const pull = fake.openPulls()[0];
    assert.match(fake.pullBody(pull.number), /carla-beispiel/);
    assert.match(fake.lastMessage(pull.head.ref), /carla-beispiel/);
  });

  it('nach 8 Stunden abgelaufener Zugang: Das Programm meldet das, statt zu speichern', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('anna-beispiel');
    const state = await loaded(await load('token-anna', env));
    fake.expireToken('token-anna');
    assert.equal((await save('token-anna', env, state.base, changeFirstText(state))).status, 401);
    assert.deepEqual(fake.writes, []);
  });

  it('S4: Ein Zugang, der nicht aus der Anmeldung bei /redaktion stammt, speichert nichts, auch wenn er zu Anna gehört (Prüfung, Befund 1)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { load, save } = program(fake);
    const env = settings('anna-beispiel');
    const anna = await loaded(await load('token-anna', env));
    assert.equal((await load('token-anna-fremd', env)).status, 401);
    assert.equal((await save('token-anna-fremd', env, anna.base, changeFirstText(anna))).status, 401);
    assert.deepEqual(fake.writes, []);
  });

  it('fehlt der Schlüssel der App bei Cloudflare, meldet das Programm „nicht eingerichtet“ statt zu scheitern', async () => {
    const response = await program(createFakeGitHub(repoFiles())).load('token-sebastian', settings(undefined, ''));
    assert.equal(response.status, 503);
  });
});
