// Zwei Personen speichern in /redaktion fast gleichzeitig zum ersten Mal (Issue #80). Szenarien S1–S7 im Kommentar
// „Szenarien (21.12.2026)“, gegen das nachgebaute GitHub (tests/support/fake-github.ts). Anna, Ben und Erika sind
// erfunden; Erika steht für Carla aus S5, weil Carla im nachgebauten GitHub nicht schreiben darf.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { planChanges, sectionsFromFiles } from '../../src/lib/redaktion/editor.ts';
import { createApi, saveChanges, type EditorState, type GitHubApi } from '../../src/lib/redaktion/github.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { loadAs } from '../support/load-state.ts';
import { testSectionFiles } from '../support/site-copy.ts';

const WILLKOMMEN = 'src/content/sections/willkommen.md';
const TESTFAHRT = 'src/content/sections/testfahrt.md';
/** Stellen dieser Abschnitte in der Liste des Bearbeitungsbereichs. */
const [AT_WILLKOMMEN, AT_TESTFAHRT] = [0, 1];

const CREATE_BRANCH = /^POST .*\/git\/refs$/;
const CREATE_PULL = /^POST .*\/pulls$/;
const LIST_PULLS = /^GET .*\/pulls$/;
const CLOSE_PULL = /^PATCH .*\/pulls\/\d+$/;

const repoFiles = () => Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content]));
const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));

/** Ändert im geladenen Stand den Abschnitt an Stelle `index` und speichert, `seconds` nach dem letzten Speichern. */
function save(github: GitHubApi, state: EditorState, index: number, text: string, seconds = 5) {
  const list = sectionsFromFiles(state.files);
  list[index].body = text;
  mock.timers.tick(seconds * 1000);
  return saveChanges(github, state.base, planChanges(list, state.files), state.login);
}

/** Führt `action` einmal aus, unmittelbar bevor GitHub die erste Anfrage beantwortet, die auf `pattern` passt. */
function once(fake: FakeGitHub, pattern: RegExp, action: () => void | Promise<unknown>) {
  fake.setBeforeRequest(async (request) => {
    if (!pattern.test(request)) return;
    fake.setBeforeRequest(undefined);
    await action();
  });
}

/** Anna und Ben haben /redaktion auf demselben Stand geladen, kein Vorschlag ist offen. */
async function annaAndBen() {
  const fake = createFakeGitHub(repoFiles());
  const [anna, ben] = [api(fake, 'token-anna'), api(fake, 'token-ben')];
  return { fake, anna, ben, annaState: await loadAs(anna), benState: await loadAs(ben) };
}

/**
 * Ben speichert; nachdem er „kein Vorschlag offen“ gehört hat und bevor sein Zweig entsteht, speichert Anna. Ihr
 * Vorschlag ist also der erste. `at` ist der Abschnitt, den Ben ändert; Anna ändert immer „Willkommen“.
 */
async function bothSave(at: number, prepare?: (fake: FakeGitHub) => void, seconds = 5) {
  const setup = await annaAndBen();
  const { fake, anna, ben, annaState, benState } = setup;
  prepare?.(fake);
  let annaResult: Awaited<ReturnType<typeof saveChanges>> | undefined;
  once(fake, CREATE_BRANCH, async () => {
    annaResult = await save(anna, annaState, AT_WILLKOMMEN, 'Annas Text.', seconds);
  });
  const benSaves = save(ben, benState, at, 'Bens Text.', seconds);
  return { ...setup, benSaves, annaResult: () => annaResult };
}

/** Nur Annas Vorschlag ist offen, Bens ist geschlossen, kommentiert und sein Zweig weg; von Ben ging nichts hinein. */
function assertOnlyAnnasProposal(fake: FakeGitHub) {
  const [annas, bens, ...others] = fake.allPulls();
  assert.deepEqual(others, []);
  assert.deepEqual(fake.openPulls().map((pull) => pull.number), [annas.number]);
  assert.equal(bens.merged, false);
  assert.deepEqual(bens.comments, [
    `Automatisch geschlossen: Gleichzeitig wurde #${annas.number} aus dem Bearbeitungsbereich angelegt. Diese Änderung ist nicht übernommen; Hinweis in \`/redaktion\` (#80).`,
  ]);
  assert.deepEqual(annas.comments, []);
  assert.deepEqual(fake.branches(), ['main', annas.head]);
  const files = fake.filesOn(annas.head);
  assert.match(files[WILLKOMMEN], /Annas Text\./);
  assert.ok(Object.values(files).every((text) => !text.includes('Bens Text.')));
}

describe('Zwei Personen speichern fast gleichzeitig zum ersten Mal (#80)', () => {
  // Neue Zweige heißen nach der Uhrzeit auf die Sekunde; die Zeit läuft hier nur, wenn `save` sie weiterstellt.
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-10T10:00:00Z') }));
  afterEach(() => mock.timers.reset());

  for (const [name, at] of [['derselbe Abschnitt (S1)', AT_WILLKOMMEN], ['verschiedene Abschnitte (S2)', AT_TESTFAHRT]] as const) {
    it(`${name}: Annas Vorschlag bleibt, Ben bekommt den Hinweis, sein Vorschlag ist geschlossen`, async () => {
      const { fake, benSaves, annaResult } = await bothSave(at);
      assert.deepEqual(await benSaves, { status: 'conflict' });
      assert.equal(annaResult()?.status, 'saved');
      assertOnlyAnnasProposal(fake);
    });
  }

  it('sind beide Vorschläge schon angelegt, bevor Anna nachsieht, bleibt trotzdem genau ihrer (S1)', async () => {
    const { fake, anna, ben, annaState, benState } = await annaAndBen();
    let benResult: unknown;
    // Ben kommt bis vor das Anlegen seines Vorschlags; dann speichert Anna, und erst vor ihrem Nachsehen geht es bei Ben weiter.
    let continueBen = () => {};
    let benSaves: Promise<unknown> = Promise.resolve();
    const benWaits = new Promise<void>((reached) => {
      fake.setBeforeRequest(async (request) => {
        if (!CREATE_BRANCH.test(request)) return;
        fake.setBeforeRequest(undefined);
        await new Promise<void>((resolve) => {
          continueBen = resolve;
          reached();
        });
      });
      benSaves = save(ben, benState, AT_WILLKOMMEN, 'Bens Text.');
    });
    await benWaits;
    let created = false;
    fake.setBeforeRequest(async (request) => {
      if (CREATE_PULL.test(request)) created = true;
      if (!created || !LIST_PULLS.test(request)) return;
      fake.setBeforeRequest(undefined);
      continueBen();
      benResult = await benSaves;
    });
    const annaResult = await save(anna, annaState, AT_WILLKOMMEN, 'Annas Text.');
    assert.equal(annaResult.status, 'saved');
    assert.deepEqual(benResult, { status: 'conflict' });
    assertOnlyAnnasProposal(fake);
  });

  it('danach lädt Ben neu, sieht Annas Änderung und speichert seine in ihren Vorschlag (S3)', async () => {
    const { fake, ben, benSaves } = await bothSave(AT_TESTFAHRT);
    assert.deepEqual(await benSaves, { status: 'conflict' });
    const state = await loadAs(ben);
    const [annas] = fake.openPulls();
    assert.equal(state.pullRequest?.number, annas.number);
    assert.equal(sectionsFromFiles(state.files)[AT_WILLKOMMEN].body, 'Annas Text.');
    const result = await save(ben, state, AT_TESTFAHRT, 'Bens Text.');
    assert.equal(result.status === 'saved' && result.pullRequest.number, annas.number);
    assert.equal(fake.openPulls().length, 1);
    const files = fake.filesOn(annas.head.ref);
    assert.match(files[WILLKOMMEN], /Annas Text\./);
    assert.match(files[TESTFAHRT], /Bens Text\./);
  });

  it('in derselben Sekunde bekommt Ben den Hinweis, und es entsteht gar kein zweiter Vorschlag (S4)', async () => {
    const { fake, benSaves, annaResult } = await bothSave(AT_WILLKOMMEN, undefined, 0);
    assert.deepEqual(await benSaves, { status: 'conflict' });
    assert.equal(annaResult()?.status, 'saved');
    assert.equal(fake.allPulls().length, 1);
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)[WILLKOMMEN], /Annas Text\./);
  });

  it('lädt Erika, kurz bevor Bens Vorschlag geschlossen wird, bekommt sie beim Speichern den Hinweis und danach Annas Vorschlag (S5)', async () => {
    const { fake, anna, ben, annaState, benState } = await annaAndBen();
    const erika = api(fake, 'token-erika');
    let erikaState: EditorState | undefined;
    once(fake, CREATE_BRANCH, async () => {
      await save(anna, annaState, AT_WILLKOMMEN, 'Annas Text.');
      once(fake, CLOSE_PULL, async () => {
        erikaState = await loadAs(erika);
      });
    });
    assert.deepEqual(await save(ben, benState, AT_WILLKOMMEN, 'Bens Text.'), { status: 'conflict' });
    const [annas, bens] = fake.allPulls();
    assert.ok(erikaState);
    assert.equal(erikaState.pullRequest?.number, bens.number);
    assert.deepEqual(await save(erika, erikaState, AT_TESTFAHRT, 'Erikas Text.'), { status: 'conflict' });
    assert.equal((await loadAs(erika)).pullRequest?.number, annas.number);
    assertOnlyAnnasProposal(fake);
  });

  // 422 ist sonst das Zeichen für „jemand war schneller“; beim Schließen darf daraus kein Hinweis werden.
  for (const status of [500, 422]) {
    it(`lehnt GitHub das Schließen mit ${status} ab, scheitert Bens Speichern mit einer Fehlermeldung, beide Vorschläge bleiben offen (S6)`, async () => {
      const { fake, benSaves } = await bothSave(AT_WILLKOMMEN, (github) => github.refuse(CLOSE_PULL, status));
      await assert.rejects(benSaves, new RegExp(`GitHub antwortet ${status}`));
      const pulls = fake.allPulls();
      assert.deepEqual(pulls.map((pull) => pull.state), ['open', 'open']);
      assert.deepEqual(pulls.map((pull) => pull.comments), [[], []]);
      assert.ok(fake.branches().includes(pulls[1].head));
    });
  }

  for (const [name, pattern] of [['der Kommentar', /\/comments$/], ['das Löschen des Zweigs', /^DELETE /]] as const) {
    it(`scheitert nur ${name}, ist Bens Vorschlag trotzdem zu, und er bekommt den Hinweis (S1)`, async () => {
      const { fake, benSaves } = await bothSave(AT_WILLKOMMEN, (github) => github.refuse(pattern, 500));
      assert.deepEqual(await benSaves, { status: 'conflict' });
      assert.deepEqual(fake.allPulls().map((pull) => pull.state), ['open', 'closed']);
    });
  }

  it('wird der alte Vorschlag mitten in Bens Speichern übernommen und legt Anna gleichzeitig einen neuen an, bleibt nur Annas (S7)', async () => {
    const { fake, anna, ben, annaState } = await annaAndBen();
    await save(anna, annaState, AT_TESTFAHRT, 'Erste Änderung.');
    const [first] = fake.openPulls();
    const [annaAgain, benState] = [await loadAs(anna), await loadAs(ben)];
    let annaResult: Awaited<ReturnType<typeof saveChanges>> | undefined;
    once(fake, /^PATCH .*\/git\/refs\//, () => {
      fake.mergePull(first.number, { deleteBranch: true });
      once(fake, CREATE_BRANCH, async () => {
        annaResult = await save(anna, annaAgain, AT_WILLKOMMEN, 'Annas Text.');
      });
    });
    assert.deepEqual(await save(ben, benState, AT_WILLKOMMEN, 'Bens Text.'), { status: 'conflict' });
    assert.equal(annaResult?.status, 'saved');
    const [, annas, bens] = fake.allPulls();
    assert.deepEqual(fake.openPulls().map((pull) => pull.number), [annas.number]);
    assert.equal(bens.state, 'closed');
    assert.deepEqual(fake.branches(), ['main', annas.head]);
    assert.match(fake.filesOn(annas.head)[WILLKOMMEN], /Annas Text\./);
  });

  for (const [name, times] of [['einmal', 1], ['dauerhaft', Infinity]] as const) {
    it(`antwortet GitHub nach dem Anlegen ${name} nicht auf das Nachsehen, bleibt es für Anna allein bei „Gespeichert“ (Prüfung, Befund 1)`, async () => {
      const { fake, anna, annaState } = await annaAndBen();
      once(fake, CREATE_PULL, () => fake.refuse(LIST_PULLS, 502, times));
      const result = await save(anna, annaState, AT_WILLKOMMEN, 'Annas Text.');
      assert.equal(result.status === 'saved' && result.pullRequest.number, fake.openPulls()[0].number);
      assert.equal(fake.allPulls().length, 1);
    });
  }

  it('scheitert Bens Nachsehen nur einmal, bleibt trotzdem nur Annas Vorschlag (Prüfung, Befund 1)', async () => {
    const { fake, anna, ben, annaState, benState } = await annaAndBen();
    once(fake, CREATE_BRANCH, async () => {
      await save(anna, annaState, AT_WILLKOMMEN, 'Annas Text.');
      once(fake, CREATE_PULL, () => fake.refuse(LIST_PULLS, 502, 1));
    });
    assert.deepEqual(await save(ben, benState, AT_WILLKOMMEN, 'Bens Text.'), { status: 'conflict' });
    assertOnlyAnnasProposal(fake);
  });

  it('speichert Anna allein, bleibt ihr Vorschlag offen, ohne Kommentar', async () => {
    const { fake, anna, annaState } = await annaAndBen();
    const result = await save(anna, annaState, AT_WILLKOMMEN, 'Annas Text.');
    const [annas] = fake.allPulls();
    assert.equal(result.status === 'saved' && result.pullRequest.number, annas.number);
    assert.deepEqual({ state: annas.state, comments: annas.comments }, { state: 'open', comments: [] });
    assert.equal(annas.head, 'redaktion/20270110100005');
  });
});
