// Hinweis in /redaktion, wenn der offene Vorschlag wegen einer roten Prüfung nicht online geht (Issue #60). Szenarien
// S1–S10 aus #60, Kommentar „Szenarien (13.12.2026)“. Geprüft wird, was das Programm bei Cloudflare beim Laden meldet
// (`checksFailed`), gegen das nachgebaute GitHub; wie die Seite das zeigt, prüft tests/e2e/redaktion-pruefung-rot.spec.ts.
// Anna, Ben, Carla und alle Texte sind erfunden (#41).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { planChanges, sectionsFromFiles, type ChangePlan } from '../../src/lib/redaktion/editor.ts';
import type { Base } from '../../src/lib/redaktion/github.ts';
import { createWorker } from '../../src/worker.ts';
import { createFakeGitHub, type CheckRun, type FakeGitHub } from '../support/fake-github.ts';
import { testSectionFiles, sectionFile } from '../support/site-copy.ts';
import { TEST_APP_CLIENT_ID, TEST_APP_CLIENT_SECRET, TEST_APP_PRIVATE_KEY } from '../support/test-app-key.ts';

const ORIGIN = 'https://scpisteundprosecco.de';
const WILLKOMMEN = 'src/content/sections/willkommen.md';

const repoFiles = (): Record<string, string | Uint8Array> => ({
  ...Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content])),
  'src/content/registration.json': '{\n  "open": false\n}\n',
});

const env = {
  ASSETS: { fetch: async () => new Response('Seite') },
  GITHUB_CLIENT_ID: TEST_APP_CLIENT_ID,
  GITHUB_CLIENT_SECRET: TEST_APP_CLIENT_SECRET,
  GITHUB_APP_PRIVATE_KEY: TEST_APP_PRIVATE_KEY,
  REDAKTION_EDITORS: 'anna-beispiel, ben-beispiel',
};

interface Loaded {
  base: Base;
  files: { id: string; text: string }[];
  checksFailed?: unknown;
}

/** Das Programm bei Cloudflare vor dem nachgebauten GitHub; `fetcher` ersetzt bei Bedarf den Weg zu GitHub. */
function program(fake: FakeGitHub, fetcher: typeof fetch = (input, init) => fake.handle(new Request(input, init))) {
  const worker = createWorker({ editorFetch: fetcher });
  const call = (path: string, token: string, body: unknown = {}) =>
    worker.fetch(
      new Request(`${ORIGIN}${path}`, {
        method: 'POST',
        headers: { origin: ORIGIN, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env as unknown as Parameters<typeof worker.fetch>[1],
    );
  const load = async (token: string) => {
    const response = await call('/redaktion/laden', token);
    assert.equal(response.status, 200);
    return (await response.json()) as Loaded;
  };
  /** Lädt als `token`, ändert den Text des ersten Abschnitts und speichert. */
  const saveChange = async (token: string, text: string) => {
    const state = await load(token);
    const list = sectionsFromFiles(state.files);
    list[0] = { ...list[0], body: text };
    const plan: ChangePlan = planChanges(list, state.files);
    const response = await call('/redaktion/speichern', token, { base: state.base, plan });
    assert.equal(((await response.json()) as { status: string }).status, 'saved');
  };
  return { call, load, saveChange };
}

const branch = (fake: FakeGitHub) => fake.openPulls()[0].head.ref;
const run = (name: string, status: CheckRun['status'], conclusion?: CheckRun['conclusion']): CheckRun => ({ name, status, conclusion });

/** Anna hat gespeichert; ihr Vorschlag ist offen und hat die angegebenen Prüfergebnisse. */
async function proposalWith(runs: CheckRun[], options: Parameters<typeof createFakeGitHub>[1] = {}) {
  const fake = createFakeGitHub(repoFiles(), options);
  const app = program(fake);
  await app.saveChange('token-anna', 'Annas Text.');
  for (const entry of runs) fake.addCheckRun(branch(fake), entry);
  return { fake, app };
}

describe('Hinweis bei roter Prüfung des offenen Vorschlags (#60)', () => {
  it('S1: Eine Prüfung ist rot und keine läuft mehr: Ben bekommt beim Öffnen den Hinweis', async () => {
    const { app } = await proposalWith([run('pruefen', 'completed', 'failure'), run('inhalte-frei', 'completed', 'success')]);
    assert.equal((await app.load('token-ben')).checksFailed, true);
  });

  it('S1: auch abgebrochene oder zu lange Prüfungen zählen als rot, übersprungene und neutrale nicht', async () => {
    for (const conclusion of ['timed_out', 'cancelled', 'action_required', 'startup_failure'] as const) {
      const { app } = await proposalWith([run('pruefen', 'completed', conclusion)]);
      assert.equal((await app.load('token-ben')).checksFailed, true, conclusion);
    }
    for (const conclusion of ['skipped', 'neutral'] as const) {
      const { app } = await proposalWith([run('pruefen', 'completed', 'success'), run('inhalte-frei', 'completed', conclusion)]);
      assert.equal((await app.load('token-ben')).checksFailed, false, conclusion);
    }
  });

  it('S2: Nach erfolgreichem Speichern ist der Hinweis weg; wird die neue Prüfung wieder rot, ist er beim nächsten Öffnen wieder da', async () => {
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    assert.equal((await app.load('token-ben')).checksFailed, true);
    await app.saveChange('token-ben', 'Bens Korrektur.');
    assert.equal((await app.load('token-ben')).checksFailed, false);
    fake.addCheckRun(branch(fake), run('pruefen', 'completed', 'failure'));
    assert.equal((await app.load('token-anna')).checksFailed, true);
  });

  it('S3: Laufen noch Prüfungen, kommt kein Hinweis, auch wenn eine schon rot ist', async () => {
    const { app } = await proposalWith([run('pruefen', 'completed', 'failure'), run('inhalte-frei', 'in_progress')]);
    assert.equal((await app.load('token-ben')).checksFailed, false);
    const queued = await proposalWith([run('pruefen', 'queued')]);
    assert.equal((await queued.app.load('token-ben')).checksFailed, false);
  });

  it('S4: Sind alle Prüfungen grün, kommt kein Hinweis, auch wenn der Vorschlag auf Sebastian wartet', async () => {
    const { app } = await proposalWith([run('pruefen', 'completed', 'success'), run('inhalte-frei', 'completed', 'success')]);
    assert.equal((await app.load('token-ben')).checksFailed, false);
  });

  it('S5: Ohne offenen Vorschlag kein Hinweis, und GitHub wird nicht nach Prüfergebnissen gefragt', async () => {
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    fake.mergePull(fake.openPulls()[0].number);
    const before = fake.requests.length;
    assert.equal((await app.load('token-ben')).checksFailed, false);
    assert.deepEqual(fake.requests.slice(before).filter((request) => request.includes('check-runs')), []);
  });

  it('S5: Ohne Prüfergebnisse (noch nichts gestartet) kein Hinweis', async () => {
    const { app } = await proposalWith([]);
    assert.equal((await app.load('token-ben')).checksFailed, false);
  });

  it('S6: Es zählt nur der neueste Lauf: früher rot, nach erneutem Starten grün, ergibt keinen Hinweis', async () => {
    const { app } = await proposalWith([run('pruefen', 'completed', 'failure'), run('pruefen', 'completed', 'success')]);
    assert.equal((await app.load('token-ben')).checksFailed, false);
  });

  it('S6: Es zählt nur der neueste Stand: Rot an einem älteren Stand des Vorschlags gibt keinen Hinweis', async () => {
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    fake.changeBranch(branch(fake), WILLKOMMEN, sectionFile('Willkommen', 10, 'Neuerer Stand.'));
    assert.equal((await app.load('token-ben')).checksFailed, false);
  });

  it('S7: Hat die App das Recht nicht, kommt kein Hinweis; Laden und Speichern gehen normal', async () => {
    const withoutChecks = { contents: 'write', pull_requests: 'write', metadata: 'read' } as const;
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')], { appPermissions: withoutChecks });
    const state = await app.load('token-ben');
    assert.equal(state.checksFailed, false);
    assert.ok(state.files.length > 0);
    await app.saveChange('token-ben', 'Bens Korrektur.');
    assert.match(fake.filesOn(branch(fake))[WILLKOMMEN] ?? '', /Bens Korrektur\./);
  });

  it('S7: Antwortet GitHub auf die Frage nach Prüfergebnissen mit einem Fehler, kommt kein Hinweis; Laden geht normal', async () => {
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    fake.setCheckRunsDown(true);
    const state = await app.load('token-ben');
    assert.equal(state.checksFailed, false);
    assert.ok(state.files.length > 0);
  });

  it('S7: Bricht die Verbindung bei der Frage nach Prüfergebnissen ab, kommt kein Hinweis; Laden geht normal', async () => {
    const { fake } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    const broken: typeof fetch = async (input, init) => {
      const request = new Request(input, init);
      if (request.url.includes('check-runs')) throw new TypeError('fetch failed');
      return fake.handle(request);
    };
    const state = await program(fake, broken).load('token-ben');
    assert.equal(state.checksFailed, false);
    assert.ok(state.files.length > 0);
  });

  it('S8: Wer nicht angemeldet oder nicht freigeschaltet ist, bekommt nie eine Angabe zu den Prüfungen', async () => {
    const { app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    const carla = await app.call('/redaktion/laden', 'token-carla');
    assert.equal(carla.status, 403);
    assert.equal('checksFailed' in ((await carla.json()) as object), false);
    const nobody = await app.call('/redaktion/laden', 'token-unbekannt');
    assert.equal(nobody.status, 401);
    assert.equal('checksFailed' in ((await nobody.json()) as object), false);
  });

  it('S9: Holt das Öffnen den neuen Stand der Seite in den Vorschlag, ist der Hinweis wie nach dem Speichern weg', async () => {
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von der Seite.'));
    assert.equal((await app.load('token-ben')).checksFailed, false);
  });

  it('Recht der App: Prüfergebnisse liest ein eigener Zugang nur mit „Checks: Read“; der Zugang zum Speichern bleibt wie bisher', async () => {
    const { fake, app } = await proposalWith([run('pruefen', 'completed', 'failure')]);
    const before = fake.appTokenRequests.length;
    await app.load('token-ben');
    const asked = fake.appTokenRequests.slice(before);
    assert.deepEqual(asked, [
      { repositories: ['scpp-homepage'], permissions: { contents: 'write', pull_requests: 'write' } },
      { repositories: ['scpp-homepage'], permissions: { checks: 'read' } },
    ]);
  });
});
