// Offener Vorschlag aus /redaktion und Änderungen auf main (Issue #42). Szenarien S1–S4 aus #42, Kommentar
// „Szenarien (07.12.2026)“, dazu das unveränderte S15 aus #9 für den offenen Vorschlag. Geprüft gegen das
// nachgebaute GitHub (tests/support/fake-github.ts); den Hinweis auf der Seite prüft tests/e2e/redaktion-vorschlag.spec.ts,
// die Mail an Sebastian (S5) tests/unit/vorschlag-pruefen.test.ts. Anna, Dirk und alle Texte sind erfunden (#41).
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { moveSection, planChanges, removeSection, sectionsFromFiles, type EditorSection } from '../../src/lib/redaktion/editor.ts';
import { createApi, saveChanges, type GitHubApi } from '../../src/lib/redaktion/github.ts';
import { loadAs as loadWith } from '../support/load-state.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { sectionFile, testSectionFiles } from '../support/site-copy.ts';

const WILLKOMMEN = 'src/content/sections/willkommen.md';
const TESTFAHRT = 'src/content/sections/testfahrt.md';
const REGISTRATION = 'src/content/registration.json';

const repoFiles = (): Record<string, string | Uint8Array> => ({
  ...Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content])),
  [REGISTRATION]: '{\n  "open": false\n}\n',
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});

const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));
const keyOf = (list: EditorSection[], title: string) => list.find((section) => section.title === title)?.key ?? '';
const bodies = (files: { id: string; text: string }[]) => Object.fromEntries(sectionsFromFiles(files).map((section) => [section.title, section.body]));
const titles = (files: { id: string; text: string }[]) => sectionsFromFiles(files).map((section) => section.title);
const openBranch = (fake: FakeGitHub) => fake.openPulls()[0]?.head.ref ?? 'kein-vorschlag';
const writes = (fake: FakeGitHub, from = 0) => fake.requests.slice(from).filter((request) => !request.startsWith('GET'));

/** Lädt als `token`, ändert die Liste mit `change` und speichert; gibt das Ergebnis zurück. */
async function editAndSave(github: GitHubApi, change: (list: EditorSection[]) => EditorSection[] | void, extra: { path: string; content: string }[] = []) {
  const state = await loadWith(github);
  let list = sectionsFromFiles(state.files);
  list = change(list) ?? list;
  const plan = planChanges(list, state.files);
  mock.timers.tick(5000);
  return saveChanges(github, state.base, { writes: [...plan.writes, ...extra], deletes: plan.deletes }, state.login);
}

/** Anna speichert einen Vorschlag; er bleibt offen. Gibt seine Nummer. */
async function annaProposal(fake: FakeGitHub, change: (list: EditorSection[]) => EditorSection[] | void, extra: { path: string; content: string }[] = []) {
  const result = await editAndSave(api(fake, 'token-anna'), change, extra);
  assert.equal(result.status, 'saved');
  return result.status === 'saved' ? result.pullRequest.number : 0;
}

async function loadAs(fake: FakeGitHub, token: string) {
  return loadWith(api(fake, token));
}

// Neue Zweige heißen nach der Uhrzeit auf die Sekunde; zwischen zwei Speichern vergehen hier wie im Leben Sekunden.
beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-10T10:00:00Z') }));
afterEach(() => mock.timers.reset());

describe('Offener Vorschlag und Änderungen auf main (#42)', () => {
  it('S1: Anna ändert „Willkommen“, auf main ändert sich „Testfahrt“: Dirk sieht beides, ohne Hinweis, und Annas Vorschlag geht online', async () => {
    const fake = createFakeGitHub(repoFiles());
    const number = await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
    });
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
    const dirk = await loadAs(fake, 'token-dirk');
    assert.equal(bodies(dirk.files).Willkommen, 'Annas Text.');
    assert.equal(bodies(dirk.files)['Testfahrt 2099'], 'Neuer Text von der Seite.');
    assert.deepEqual(dirk.notices, []);
    assert.deepEqual(fake.openPulls().map((pull) => pull.number), [number]);
    // Der neue Stand von main ist im Vorschlag, damit er ohne Widerspruch übernommen werden kann.
    assert.match(fake.filesOn(openBranch(fake))[TESTFAHRT], /Neuer Text von der Seite\./);
    fake.mergePull(number);
    assert.match(fake.filesOn('main')[WILLKOMMEN], /Annas Text\./);
    assert.match(fake.filesOn('main')[TESTFAHRT], /Neuer Text von der Seite\./);
  });

  it('S1: ändert sich auf main nur Code, schreibt das Öffnen nichts und zeigt keinen Hinweis', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
    });
    fake.changeMain('src/pages/impressum.astro', '<h1>Impressum neu</h1>');
    const before = fake.requests.length;
    const dirk = await loadAs(fake, 'token-dirk');
    assert.deepEqual(dirk.notices, []);
    assert.deepEqual(writes(fake, before), []);
    assert.equal(bodies(dirk.files).Willkommen, 'Annas Text.');
  });

  it('S1: Anna verschiebt „Testfahrt“ nach oben, auf main ändert sich der Text von „Willkommen“: beides bleibt, ohne Hinweis', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, (list) => moveSection(list, keyOf(list, 'Testfahrt 2099'), -1));
    fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von der Seite.'));
    const dirk = await loadAs(fake, 'token-dirk');
    assert.deepEqual(dirk.notices, []);
    assert.deepEqual(titles(dirk.files), ['Testfahrt 2099', 'Willkommen', 'Testspiel']);
    assert.equal(bodies(dirk.files).Willkommen, 'Text von der Seite.');
  });

  it('S2: derselbe Text wurde online geändert: Dirk sieht die Fassung von der Seite, den Hinweis und Annas Text; Annas übrige Änderung bleibt', async () => {
    const fake = createFakeGitHub(repoFiles());
    const number = await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
      list[1].body = 'Annas Fahrt.';
    });
    const online = sectionFile('Willkommen', 10, 'Text von der Seite.');
    fake.changeMain(WILLKOMMEN, online);
    const dirk = await loadAs(fake, 'token-dirk');
    assert.equal(bodies(dirk.files).Willkommen, 'Text von der Seite.');
    assert.equal(bodies(dirk.files)['Testfahrt 2099'], 'Annas Fahrt.');
    // Seit #89 nennt der Hinweis, was ersetzt wurde.
    assert.deepEqual(dirk.notices, [{ kind: 'section', id: 'willkommen', title: 'Willkommen', replaced: ['body'], othersKept: false, copy: 'Annas Text.' }]);
    // Gleich beim Öffnen gespeichert: Der Vorschlag passt wieder zu main und kann übernommen werden.
    const branch = openBranch(fake);
    assert.equal(fake.filesOn(branch)[WILLKOMMEN], online);
    assert.match(fake.filesOn(branch)[TESTFAHRT], /Annas Fahrt\./);
    const before = fake.requests.length;
    assert.deepEqual((await loadAs(fake, 'token-erika')).notices, []);
    assert.deepEqual(writes(fake, before), []);
    fake.mergePull(number);
    assert.equal(fake.filesOn('main')[WILLKOMMEN], online);
    assert.match(fake.filesOn('main')[TESTFAHRT], /Annas Fahrt\./);
  });

  it('S3: Dirk übernimmt Annas Text aus dem Hinweis, passt ihn an und speichert: Das kommt in den offenen Vorschlag', async () => {
    const fake = createFakeGitHub(repoFiles());
    const number = await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
    });
    fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von der Seite.'));
    const dirk = await loadAs(fake, 'token-dirk');
    const copied = dirk.notices?.[0]?.copy;
    assert.equal(copied, 'Annas Text.');
    const list = sectionsFromFiles(dirk.files);
    list[0].body = `${copied} Von Dirk angepasst.`;
    const result = await saveChanges(api(fake, 'token-dirk'), dirk.base, planChanges(list, dirk.files), dirk.login);
    assert.equal(result.status === 'saved' && result.pullRequest.number, number);
    assert.deepEqual(fake.openPulls().map((pull) => pull.number), [number]);
    assert.match(fake.filesOn(openBranch(fake))[WILLKOMMEN], /Annas Text\. Von Dirk angepasst\./);
  });

  it('S4: Anna hat „Testfahrt“ geändert, online wurde der Abschnitt gelöscht: Er bleibt gelöscht, der Hinweis zeigt Annas Text', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, (list) => {
      list[1].body = 'Annas Fahrt.';
    });
    fake.changeMain(TESTFAHRT, undefined);
    const dirk = await loadAs(fake, 'token-dirk');
    assert.deepEqual(titles(dirk.files), ['Willkommen', 'Testspiel']);
    assert.deepEqual(dirk.notices, [{ kind: 'section', id: 'testfahrt', title: 'Testfahrt 2099', copy: 'Annas Fahrt.' }]);
    assert.equal(fake.filesOn(openBranch(fake))[TESTFAHRT], undefined);
  });

  it('S4: Anna hat „Testfahrt“ gelöscht, online wurde er geändert: Er ist mit der neuen Fassung wieder da, mit Hinweis', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, (list) => removeSection(list, keyOf(list, 'Testfahrt 2099')));
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
    const dirk = await loadAs(fake, 'token-dirk');
    assert.equal(bodies(dirk.files)['Testfahrt 2099'], 'Neuer Text von der Seite.');
    assert.deepEqual(dirk.notices, [{ kind: 'section', id: 'testfahrt', title: 'Testfahrt 2099' }]);
    assert.match(fake.filesOn(openBranch(fake))[TESTFAHRT], /Neuer Text von der Seite\./);
  });

  it('S2 gilt auch für die Anmeldung: Ändern beide dieselbe Angabe, gilt die von der Seite, mit Hinweis und Annas Angaben', async () => {
    const fake = createFakeGitHub(repoFiles());
    const annas = '{\n  "open": true,\n  "trip": "Annas Fahrt",\n  "deadline": "2099-09-30",\n  "section": "testfahrt"\n}\n';
    await annaProposal(fake, () => undefined, [{ path: REGISTRATION, content: annas }]);
    const online = '{\n  "open": false,\n  "trip": "Fahrt von der Seite"\n}\n';
    fake.changeMain(REGISTRATION, online);
    const dirk = await loadAs(fake, 'token-dirk');
    assert.equal(dirk.registration, online);
    assert.deepEqual(dirk.notices, [
      {
        kind: 'registration',
        id: 'anmeldung',
        title: 'Anmeldung',
        copy: 'Anmeldung offen: ja\nName der Fahrt: Annas Fahrt\nAnmeldeschluss: 2099-09-30\nAbschnitt mit dem Knopf „Jetzt anmelden“: Testfahrt 2099',
      },
    ]);
    assert.equal(fake.filesOn(openBranch(fake))[REGISTRATION], online);
  });

  it('S1 gilt auch für die Anmeldung: Ändern beide verschiedene Angaben, bleiben beide', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, () => undefined, [{ path: REGISTRATION, content: '{\n  "open": false,\n  "trip": "Annas Fahrt"\n}\n' }]);
    fake.changeMain(REGISTRATION, '{\n  "open": false,\n  "deadline": "2099-09-30"\n}\n');
    const dirk = await loadAs(fake, 'token-dirk');
    assert.deepEqual(dirk.notices, []);
    assert.deepEqual(JSON.parse(dirk.registration ?? ''), { open: false, trip: 'Annas Fahrt', deadline: '2099-09-30' });
  });
});

describe('Unverändert: Ändert sich main, während jemand bearbeitet (S15 aus #9)', () => {
  it('ist ein Vorschlag offen und ändert sich danach ein Abschnitt auf main, wird nichts geschrieben und der bekannte Hinweis kommt', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
    });
    const dirk = api(fake, 'token-dirk');
    const state = await loadAs(fake, 'token-dirk');
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
    const branchBefore = fake.filesOn(openBranch(fake));
    const list = sectionsFromFiles(state.files);
    list[2].body = 'Dirks Spiel.';
    const before = fake.requests.length;
    assert.deepEqual(await saveChanges(dirk, state.base, planChanges(list, state.files), state.login), { status: 'conflict' });
    assert.deepEqual(writes(fake, before), []);
    assert.deepEqual(fake.filesOn(openBranch(fake)), branchBefore);
    // Nach dem Neuladen ist der Stand von main im Vorschlag, und Dirk kann speichern.
    const result = await editAndSave(dirk, (fresh) => {
      fresh[2].body = 'Dirks Spiel.';
    });
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
  });
});

describe('Unabhängige Prüfung zu #42', () => {
  it('Befund 1: Anna löscht „Testfahrt“ samt Bild, online wird der Text geändert: Der Abschnitt kommt mit seinem Bild zurück', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const state = await loadAs(fake, 'token-anna');
    const list = removeSection(sectionsFromFiles(state.files), keyOf(sectionsFromFiles(state.files), 'Testfahrt 2099'));
    const plan = planChanges(list, state.files, { existing: state.images, pending: new Map() });
    assert.ok(plan.deletes.includes('src/content/sections/bilder/testtal.png'));
    assert.equal((await saveChanges(anna, state.base, plan, state.login)).status, 'saved');
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text.\n\n![Blick ins Testtal](bilder/testtal.png)'));
    const dirk = await loadAs(fake, 'token-dirk');
    assert.match(bodies(dirk.files)['Testfahrt 2099'], /bilder\/testtal\.png/);
    assert.deepEqual(dirk.images, ['testtal.png']);
    assert.ok(fake.imageOn(openBranch(fake), 'src/content/sections/bilder/testtal.png'));
  });

  it('zweite Prüfung, Befund A: Speichert jemand genau beim Holen in den Vorschlag, wird mit seinem Stand neu zusammengeführt', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
    });
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
    const branch = openBranch(fake);
    let first = true;
    fake.setBeforeRequest((request) => {
      if (first && request === `PATCH /repos/sebivtt/scpp-homepage/git/refs/heads/${branch}`) {
        first = false;
        fake.changeBranch(branch, 'src/content/sections/bingo.md', sectionFile('Testspiel', 1000, 'Erikas Spiel.'));
      }
    });
    const dirk = await loadAs(fake, 'token-dirk');
    fake.setBeforeRequest(undefined);
    assert.equal(first, false);
    assert.equal(bodies(dirk.files)['Testfahrt 2099'], 'Neuer Text von der Seite.');
    assert.equal(bodies(dirk.files).Testspiel, 'Erikas Spiel.');
    assert.equal(bodies(dirk.files).Willkommen, 'Annas Text.');
  });

  it('Befund 3: Darf der Zugang keine Abläufe ändern und hat main einen geändert, lässt sich trotzdem bearbeiten und speichern', async () => {
    const fake = createFakeGitHub(repoFiles(), { refuseWorkflowUpdates: true });
    const number = await annaProposal(fake, (list) => {
      list[0].body = 'Annas Text.';
    });
    fake.changeMain('.github/workflows/neu.yml', 'name: Neu\n');
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
    const dirk = await loadAs(fake, 'token-dirk');
    assert.equal(bodies(dirk.files).Willkommen, 'Annas Text.');
    assert.deepEqual(dirk.notices, []);
    const result = await editAndSave(api(fake, 'token-dirk'), (list) => {
      list[2].body = 'Dirks Spiel.';
    });
    assert.equal(result.status === 'saved' && result.pullRequest.number, number);
  });
});
