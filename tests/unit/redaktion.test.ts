// Bearbeitungsbereich /redaktion (SPT-02 Teil B, Issue #23). Szenarien aus #9, Kommentar „Szenarien (05.12.2026)“.
// Geprüft werden die Regeln hinter den Knöpfen und das Speichern über einen Pull Request, gegen ein nachgebautes
// GitHub (tests/support/fake-github.ts). Wie die Seite das zeigt, prüfen die Rauchtests in tests/e2e/redaktion.spec.ts.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import {
  addSection,
  canMove,
  findMissing,
  moveSection,
  newSectionId,
  planChanges,
  removeSection,
  sectionsFromFiles,
  type EditorSection,
} from '../../src/lib/redaktion/editor.ts';
import { createApi, loadState, saveChanges, type GitHubApi, type LoadedState } from '../../src/lib/redaktion/github.ts';
import { parseSectionFile, writeSectionFile } from '../../src/lib/redaktion/section-file.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';

const sectionsDir = join(import.meta.dirname, '..', '..', 'src', 'content', 'sections');
const realFiles = readdirSync(sectionsDir)
  .filter((name) => name.endsWith('.md'))
  .map((name) => ({ id: name.replace(/\.md$/, ''), text: readFileSync(join(sectionsDir, name), 'utf8') }));
const repoFiles = (): Record<string, string> => ({
  ...Object.fromEntries(realFiles.map(({ id, text }) => [`src/content/sections/${id}.md`, text])),
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});

const titles = (list: EditorSection[]) => list.map((section) => section.title);
const keyOf = (list: EditorSection[], title: string) => list.find((section) => section.title === title)?.key ?? '';
const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));

describe('Abschnitts-Dateien lesen und schreiben', () => {
  it('liest Überschrift, Position und Text einer echten Datei', () => {
    const section = parseSectionFile(readFileSync(join(sectionsDir, 'ueber-uns.md'), 'utf8'));
    assert.equal(section.title, 'Über uns');
    assert.equal(section.position, 10);
    assert.match(section.body, /^Wir sind eine Freundesgruppe/);
    assert.match(section.body, /eingeladen wird\.$/);
  });

  it('liest Überschriften in einfachen und doppelten Anführungszeichen', () => {
    assert.equal(parseSectionFile("---\ntitle: 'Fahrt: 2028 – Anna''s Tipp'\nposition: 5\n---\n\nText").title, "Fahrt: 2028 – Anna's Tipp");
    assert.equal(parseSectionFile('---\ntitle: "Sag \\"Hallo\\""\nposition: 5\n---\n\nText').title, 'Sag "Hallo"');
  });

  it('behält beim Schreiben die Erklärungen im Kopf der Datei und ändert nur Überschrift, Position und Text', () => {
    const original = readFileSync(join(sectionsDir, 'bingo.md'), 'utf8');
    const written = writeSectionFile({ title: 'Pisten-Bingo 2028', position: 1000, body: 'Neuer Text.' }, original);
    assert.match(written, /^---\n# Wortlaut aus Issue #7\./);
    assert.deepEqual(parseSectionFile(written), { title: 'Pisten-Bingo 2028', position: 1000, body: 'Neuer Text.' });
    assert.ok(written.endsWith('\n---\n\nNeuer Text.\n'));
  });

  it('schreibt Überschriften mit Doppelpunkt, Anführungszeichen und Raute so, dass sie gleich zurückkommen', () => {
    for (const title of ["Anna's Tipp: #1", 'Sag "Hallo"', '- Liste?', 'Über uns']) {
      assert.equal(parseSectionFile(writeSectionFile({ title, position: 3, body: 'Text' })).title, title);
    }
  });

  it('übernimmt Programmcode im Text unverändert als Text, ohne ihn zu deuten (S18)', () => {
    const body = 'Vorher <script>alert("x")</script> nachher';
    assert.equal(parseSectionFile(writeSectionFile({ title: 'Test', position: 1, body })).body, body);
  });
});

describe('Abschnitte bearbeiten', () => {
  const start = () => sectionsFromFiles(realFiles);

  it('zeigt alle Abschnitte in der Reihenfolge der Startseite, Pisten-Bingo zuletzt (S2)', () => {
    assert.deepEqual(titles(start()), ['Über uns', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo']);
    assert.ok(start().every((section) => section.body.trim().length > 0));
  });

  it('verschiebt „Gründungsfahrt“ vor „Über uns“ (S5)', () => {
    const list = start();
    const moved = moveSection(list, keyOf(list, 'Gründungsfahrt 2027: Zillertal'), -1);
    assert.deepEqual(titles(moved), ['Gründungsfahrt 2027: Zillertal', 'Über uns', 'Pisten-Bingo']);
  });

  it('Pisten-Bingo lässt sich nicht verschieben, und kein Abschnitt rutscht hinter Pisten-Bingo (S10)', () => {
    const list = start();
    const bingo = keyOf(list, 'Pisten-Bingo');
    assert.equal(canMove(list, bingo, -1), false);
    assert.equal(canMove(list, bingo, 1), false);
    assert.deepEqual(titles(moveSection(list, bingo, -1)), titles(list));
    const before = keyOf(list, 'Gründungsfahrt 2027: Zillertal');
    assert.equal(canMove(list, before, 1), false);
    assert.deepEqual(titles(moveSection(list, before, 1)), titles(list));
    assert.equal(canMove(list, keyOf(list, 'Über uns'), -1), false);
  });

  it('löscht „Gründungsfahrt“ (S6), aber nie Pisten-Bingo (S10)', () => {
    const list = start();
    assert.deepEqual(titles(removeSection(list, keyOf(list, 'Gründungsfahrt 2027: Zillertal'))), ['Über uns', 'Pisten-Bingo']);
    assert.deepEqual(titles(removeSection(list, keyOf(list, 'Pisten-Bingo'))), titles(list));
  });

  it('alle Abschnitte bis auf Pisten-Bingo zu löschen ist erlaubt (S16)', () => {
    let list = start();
    for (const title of ['Über uns', 'Gründungsfahrt 2027: Zillertal']) list = removeSection(list, keyOf(list, title));
    assert.deepEqual(titles(list), ['Pisten-Bingo']);
    assert.deepEqual(findMissing(list), []);
  });

  it('ein neuer Abschnitt kommt vor Pisten-Bingo und lässt sich an die zweite Stelle setzen (S4)', () => {
    let list = addSection(start());
    const added = list[list.length - 2];
    assert.equal(added.id, undefined);
    assert.equal(list[list.length - 1].title, 'Pisten-Bingo');
    added.title = 'Nächste Fahrt 2028';
    added.body = '- **14.02.2028**';
    list = moveSection(list, added.key, -1);
    assert.deepEqual(titles(list), ['Über uns', 'Nächste Fahrt 2028', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo']);
  });

  it('ohne Text oder ohne Überschrift fehlt eine Angabe, nur Leerzeichen zählen nicht (S13)', () => {
    const list = addSection(start());
    const added = list[list.length - 2];
    added.title = 'Nur Überschrift';
    assert.deepEqual(findMissing(list), [{ key: added.key, field: 'body' }]);
    added.title = '   ';
    added.body = 'Text';
    assert.deepEqual(findMissing(list), [{ key: added.key, field: 'title' }]);
  });
});

describe('Was beim Speichern in die Dateien kommt', () => {
  const start = () => sectionsFromFiles(realFiles);

  it('ohne Änderung wird nichts geschrieben', () => {
    assert.deepEqual(planChanges(start(), realFiles), { writes: [], deletes: [] });
  });

  it('ein neuer Abschnitt an zweiter Stelle bekommt eine eigene Datei; die Positionen folgen der Reihenfolge (S4)', () => {
    let list = addSection(start());
    const added = list[list.length - 2];
    added.title = 'Nächste Fahrt 2028';
    added.body = 'Termin: **14.02.2028**\n\n- Bus\n- [Infos](https://example.org)';
    list = moveSection(list, added.key, -1);
    const plan = planChanges(list, realFiles);
    assert.deepEqual(plan.deletes, []);
    const written = Object.fromEntries(plan.writes.map(({ path, content }) => [path, parseSectionFile(content)]));
    assert.deepEqual(Object.keys(written).sort(), [
      'src/content/sections/gruendungsfahrt.md',
      'src/content/sections/naechste-fahrt-2028.md',
    ]);
    assert.equal(written['src/content/sections/naechste-fahrt-2028.md'].position, 20);
    assert.equal(written['src/content/sections/naechste-fahrt-2028.md'].body, added.body);
    assert.equal(written['src/content/sections/gruendungsfahrt.md'].position, 30);
  });

  it('ein gelöschter Abschnitt verschwindet als Datei (S6)', () => {
    const list = start();
    const plan = planChanges(removeSection(list, keyOf(list, 'Gründungsfahrt 2027: Zillertal')), realFiles);
    assert.deepEqual(plan, { writes: [], deletes: ['src/content/sections/gruendungsfahrt.md'] });
  });

  it('ein geänderter Text von Pisten-Bingo ändert nur dessen Datei, Pisten-Bingo bleibt zuletzt (S7)', () => {
    const list = start();
    list[list.length - 1].body = 'Neuer Bingo-Text.';
    const plan = planChanges(list, realFiles);
    assert.equal(plan.writes.length, 1);
    assert.equal(plan.writes[0].path, 'src/content/sections/bingo.md');
    assert.equal(parseSectionFile(plan.writes[0].content).position, 1000);
  });

  it('Dateinamen neuer Abschnitte sind lesbar und eindeutig', () => {
    assert.equal(newSectionId('Nächste Fahrt 2028!', []), 'naechste-fahrt-2028');
    assert.equal(newSectionId('Über uns', ['ueber-uns']), 'ueber-uns-2');
    assert.equal(newSectionId('Bingo', []), 'bingo-2');
    assert.equal(newSectionId('???', []), 'abschnitt');
    assert.equal(newSectionId('Straße & Größe', []), 'strasse-groesse');
  });
});

describe('Anmelden und Speichern über GitHub', () => {
  it('Anna sieht nach der Anmeldung alle Abschnitte des aktuellen Stands (S2)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const state = await loadState(api(fake, 'token-anna'));
    assert.ok(state.access);
    assert.equal(state.login, 'anna-beispiel');
    assert.deepEqual(titles(sectionsFromFiles(state.files)), ['Über uns', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo']);
    assert.equal(state.pullRequest, undefined);
  });

  it('Carla ohne Schreibrecht bekommt keinen Zugriff und sieht keine Texte (S9)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const state = await loadState(api(fake, 'token-carla'));
    assert.deepEqual(state, { access: false, login: 'carla-beispiel' });
  });

  it('Carla kann auch auf Umwegen nichts speichern (S9)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = await loadState(api(fake, 'token-anna'));
    assert.ok(anna.access);
    const plan = { writes: [{ path: 'src/content/sections/ueber-uns.md', content: 'x' }], deletes: [] };
    await assert.rejects(saveChanges(api(fake, 'token-carla'), anna.base, plan, 'carla-beispiel'));
    assert.deepEqual(fake.openPulls(), []);
    assert.deepEqual(fake.branches(), ['main']);
  });

  it('Speichern legt einen Pull Request an; die echte Seite (main) bleibt unverändert (Beispiel aus #23)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    const state = await loadState(github);
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    list[0].body = 'Neuer Text über uns.';
    const result = await saveChanges(github, state.base, planChanges(list, state.files), state.login);
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    const [pull] = fake.openPulls();
    assert.match(pull.head.ref, /^redaktion\//);
    assert.equal(result.status === 'saved' && result.pullRequest.number, pull.number);
    assert.equal(fake.filesOn('main')['src/content/sections/ueber-uns.md'], repoFiles()['src/content/sections/ueber-uns.md']);
    assert.match(fake.filesOn(pull.head.ref)['src/content/sections/ueber-uns.md'], /Neuer Text über uns\.\n$/);
    assert.match(fake.pullBody(pull.number), /anna-beispiel/);
  });

  it('ändert nur Abschnitts-Dateien, nie Impressum, Datenschutz oder Code (S11)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    const state = await loadState(github);
    assert.ok(state.access);
    assert.ok(state.files.every(({ id }) => !/impressum|datenschutz/.test(id)));
    const plan = { writes: [{ path: 'src/pages/impressum.astro', content: 'gefälscht' }], deletes: [] };
    await assert.rejects(saveChanges(github, state.base, plan, state.login), /Abschnitt/);
    assert.deepEqual(fake.openPulls(), []);
  });

  it('weitere Änderungen kommen in denselben offenen Pull Request und bauen auf ihm auf', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    let state = await loadState(github);
    assert.ok(state.access);
    let list = sectionsFromFiles(state.files);
    list[0].body = 'Erste Änderung.';
    await saveChanges(github, state.base, planChanges(list, state.files), state.login);
    state = await loadState(github);
    assert.ok(state.access);
    assert.equal(state.pullRequest?.number, fake.openPulls()[0].number);
    list = sectionsFromFiles(state.files);
    assert.equal(list[0].body, 'Erste Änderung.');
    list = removeSection(list, keyOf(list, 'Gründungsfahrt 2027: Zillertal'));
    const result = await saveChanges(github, state.base, planChanges(list, state.files), state.login);
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    const files = fake.filesOn(fake.openPulls()[0].head.ref);
    assert.equal(files['src/content/sections/gruendungsfahrt.md'], undefined);
    assert.match(files['src/content/sections/ueber-uns.md'], /Erste Änderung\./);
  });

  it('speichert Dirk nach Anna auf dem alten Stand, bekommt er einen Hinweis, Annas Änderung bleibt (S15)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const dirk = api(fake, 'token-dirk');
    const annaState = await loadState(anna);
    const dirkState = await loadState(dirk);
    assert.ok(annaState.access && dirkState.access);
    const annaList = sectionsFromFiles(annaState.files);
    annaList[0].body = 'Annas Text.';
    assert.equal((await saveChanges(anna, annaState.base, planChanges(annaList, annaState.files), 'anna-beispiel')).status, 'saved');
    const dirkList = sectionsFromFiles(dirkState.files);
    dirkList[0].body = 'Dirks Text.';
    const result = await saveChanges(dirk, dirkState.base, planChanges(dirkList, dirkState.files), 'dirk-beispiel');
    assert.deepEqual(result, { status: 'conflict' });
    assert.equal(fake.openPulls().length, 1);
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/ueber-uns.md'], /Annas Text\./);
  });

  it('S15 gilt auch, wenn beide den offenen Pull Request bearbeiten', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const dirk = api(fake, 'token-dirk');
    const first = await loadState(anna);
    assert.ok(first.access);
    const list = sectionsFromFiles(first.files);
    list[0].body = 'Erste Änderung.';
    await saveChanges(anna, first.base, planChanges(list, first.files), 'anna-beispiel');
    const annaState = await loadState(anna);
    const dirkState = await loadState(dirk);
    assert.ok(annaState.access && dirkState.access);
    const annaList = sectionsFromFiles(annaState.files);
    annaList[1].body = 'Annas zweite Änderung.';
    assert.equal((await saveChanges(anna, annaState.base, planChanges(annaList, annaState.files), 'anna-beispiel')).status, 'saved');
    const dirkList = sectionsFromFiles(dirkState.files);
    dirkList[1].body = 'Dirks Änderung.';
    assert.deepEqual(await saveChanges(dirk, dirkState.base, planChanges(dirkList, dirkState.files), 'dirk-beispiel'), { status: 'conflict' });
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/gruendungsfahrt.md'], /Annas zweite Änderung\./);
  });

  it('ändert sich auf main ein Abschnitt, gibt es den Hinweis; Änderungen an anderen Dateien stören nicht (S15)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const state = await loadState(anna);
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    list[0].body = 'Annas Text.';
    fake.changeMain('src/pages/impressum.astro', '<h1>Impressum neu</h1>');
    assert.equal((await saveChanges(anna, state.base, planChanges(list, state.files), 'anna-beispiel')).status, 'saved');
    const fresh = createFakeGitHub(repoFiles());
    const github = api(fresh, 'token-anna');
    const freshState = await loadState(github);
    assert.ok(freshState.access);
    fresh.changeMain('src/content/sections/ueber-uns.md', '---\ntitle: Über uns\nposition: 10\n---\n\nSebastians Text.\n');
    const freshList = sectionsFromFiles(freshState.files);
    freshList[0].body = 'Annas Text.';
    assert.deepEqual(await saveChanges(github, freshState.base, planChanges(freshList, freshState.files), 'anna-beispiel'), { status: 'conflict' });
    assert.deepEqual(fresh.openPulls(), []);
  });

  it('wer zweimal hintereinander speichert, bekommt keinen falschen Hinweis, auch wenn GitHub kurz den alten Stand meldet (Prüfung, Befund 5)', async () => {
    const fake = createFakeGitHub(repoFiles(), { lagPullHeads: true });
    const github = api(fake, 'token-anna');
    for (const text of ['Erste Änderung.', 'Zweite Änderung.', 'Dritte Änderung.']) {
      const state = await loadState(github);
      assert.ok(state.access);
      const list = sectionsFromFiles(state.files);
      assert.notEqual(list[0].body, text);
      list[0].body = text;
      assert.equal((await saveChanges(github, state.base, planChanges(list, state.files), state.login)).status, 'saved');
    }
    const state = await loadState(github);
    assert.ok(state.access);
    assert.equal(sectionsFromFiles(state.files)[0].body, 'Dritte Änderung.');
    assert.equal(fake.openPulls().length, 1);
  });

  it('auch Dateien mit anderen Namen, z. B. mit Unterstrich, lassen sich beim Umsortieren speichern (Prüfung, Befund 4)', async () => {
    const files = repoFiles();
    files['src/content/sections/ueber_uns.md'] = files['src/content/sections/ueber-uns.md'];
    delete files['src/content/sections/ueber-uns.md'];
    const fake = createFakeGitHub(files);
    const github = api(fake, 'token-anna');
    const state = await loadState(github);
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    const moved = moveSection(list, keyOf(list, 'Gründungsfahrt 2027: Zillertal'), -1);
    assert.equal((await saveChanges(github, state.base, planChanges(moved, state.files), state.login)).status, 'saved');
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/ueber_uns.md'], /position: 20/);
  });

  it('Pfade außerhalb des Ordners der Abschnitte werden auch mit Tricks abgelehnt (S11)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    const state = await loadState(github);
    assert.ok(state.access);
    for (const path of ['src/content/sections/../../pages/impressum.md', 'src/content/sections/a/b.md', 'src/content/sections/..md']) {
      await assert.rejects(saveChanges(github, state.base, { writes: [{ path, content: 'x' }], deletes: [] }, state.login), /Abschnitt/);
    }
    assert.deepEqual(fake.openPulls(), []);
  });
});

// Issue #29, Szenarien im Kommentar „Szenarien (05.12.2026)“: Speichern, nachdem oder während der vorige Vorschlag
// automatisch übernommen wurde (#24). Anna und Dirk sind erfunden.
describe('Speichern nach der automatischen Übernahme (#29)', () => {
  const sectionFile = (text: string) => `---\ntitle: Über uns\nposition: 10\n---\n\n${text}\n`;
  const UEBER_UNS = 'src/content/sections/ueber-uns.md';
  const GRUENDUNG = 'src/content/sections/gruendungsfahrt.md';

  // Neue Zweige heißen nach der Uhrzeit auf die Sekunde; zwischen zwei Speichern vergehen hier wie im Leben Sekunden.
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-10T10:00:00Z') }));
  afterEach(() => mock.timers.reset());

  /** Lädt, ändert den Abschnitt an Stelle `index` und speichert; gibt den Stand vor dem Speichern und das Ergebnis. */
  async function edit(github: GitHubApi, index: number, text: string, state?: LoadedState) {
    const loaded = state ?? (await loadState(github));
    assert.ok(loaded.access);
    const list = sectionsFromFiles(loaded.files);
    list[index].body = text;
    mock.timers.tick(5000);
    return saveChanges(github, loaded.base, planChanges(list, loaded.files), loaded.login);
  }

  /** Anna speichert einmal; der Vorschlag ist offen, Anna hat danach wie in der Oberfläche neu geladen. */
  async function annaWithOpenPull(fake: FakeGitHub) {
    const anna = api(fake, 'token-anna');
    assert.equal((await edit(anna, 0, 'Erste Änderung.')).status, 'saved');
    const state = await loadState(anna);
    assert.ok(state.access && state.pullRequest);
    return { anna, state, first: state.pullRequest.number };
  }

  it('Annas Vorschlag ist online, sie speichert noch einmal: neuer Vorschlag, kein Hinweis, beides geht online (S1)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.mergePull(first);
    const result = await edit(anna, 1, 'Zweite Änderung.', state);
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    const [second] = fake.openPulls();
    assert.notEqual(second.number, first);
    assert.equal(result.status === 'saved' && result.pullRequest.number, second.number);
    fake.mergePull(second.number);
    assert.match(fake.filesOn('main')[UEBER_UNS], /Erste Änderung\./);
    assert.match(fake.filesOn('main')[GRUENDUNG], /Zweite Änderung\./);
  });

  it('S1 gilt auch, wenn GitHub den Zweig des übernommenen Vorschlags gelöscht hat', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.mergePull(first, { deleteBranch: true });
    assert.equal((await edit(anna, 1, 'Zweite Änderung.', state)).status, 'saved');
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)[GRUENDUNG], /Zweite Änderung\./);
  });

  for (const deleteBranch of [false, true]) {
    it(`Annas Vorschlag geht genau beim zweiten Speichern online: die Änderung landet im neuen Vorschlag (S2${deleteBranch ? ', Zweig gelöscht' : ''})`, async () => {
      const fake = createFakeGitHub(repoFiles());
      const { anna, state, first } = await annaWithOpenPull(fake);
      // Übernommen in dem Moment, in dem der Bearbeitungsbereich den Zweig weiterschieben will.
      fake.setBeforeRequest((request) => {
        if (request.startsWith('PATCH ') && fake.openPulls().length === 1) fake.mergePull(first, { deleteBranch });
      });
      const result = await edit(anna, 1, 'Zweite Änderung.', state);
      fake.setBeforeRequest(undefined);
      assert.equal(result.status, 'saved');
      assert.equal(fake.openPulls().length, 1);
      const [second] = fake.openPulls();
      assert.notEqual(second.number, first);
      assert.equal(result.status === 'saved' && result.pullRequest.number, second.number);
      fake.mergePull(second.number);
      assert.match(fake.filesOn('main')[UEBER_UNS], /Erste Änderung\./);
      assert.match(fake.filesOn('main')[GRUENDUNG], /Zweite Änderung\./);
    });
  }

  it('wird der Vorschlag übernommen und sein Zweig gelöscht, während das Speichern ihn noch liest, landet die Änderung im neuen Vorschlag (S2, Prüfung, Befund 1)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.setBeforeRequest((request) => {
      if (request.includes('/git/ref/heads/redaktion/') && fake.openPulls().length === 1) fake.mergePull(first, { deleteBranch: true });
    });
    const result = await edit(anna, 1, 'Zweite Änderung.', state);
    fake.setBeforeRequest(undefined);
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)[GRUENDUNG], /Zweite Änderung\./);
  });

  it('wird der Vorschlag direkt nach dem Speichern mit Annas Änderung übernommen, bleibt es bei der Meldung (S2)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    let pushed = false;
    fake.setBeforeRequest((request) => {
      if (request.startsWith('PATCH ')) pushed = true;
      else if (pushed && fake.openPulls().length === 1) fake.mergePull(first);
    });
    const result = await edit(anna, 1, 'Zweite Änderung.', state);
    fake.setBeforeRequest(undefined);
    // Fragt der Bearbeitungsbereich nach dem Weiterschieben nicht mehr nach, wird jetzt übernommen.
    if (fake.openPulls().length === 1) fake.mergePull(first);
    assert.deepEqual(result.status === 'saved' && result.pullRequest.number, first);
    assert.match(fake.filesOn('main')[GRUENDUNG], /Zweite Änderung\./);
    assert.deepEqual(fake.openPulls(), []);
  });

  it('Dirk lädt bei offenem Vorschlag, Annas Vorschlag geht online, Dirk speichert: kein Hinweis, Annas Änderung bleibt (S3)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { first } = await annaWithOpenPull(fake);
    const dirk = api(fake, 'token-dirk');
    const dirkState = await loadState(dirk);
    fake.mergePull(first);
    assert.equal((await edit(dirk, 1, 'Dirks Änderung.', dirkState)).status, 'saved');
    const files = fake.filesOn(fake.openPulls()[0].head.ref);
    assert.match(files[UEBER_UNS], /Erste Änderung\./);
    assert.match(files[GRUENDUNG], /Dirks Änderung\./);
  });

  it('ändert Sebastian nach der Übernahme einen Abschnitt, bekommt Anna den Hinweis; nichts wird überschrieben (S4)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.mergePull(first);
    fake.changeMain(UEBER_UNS, sectionFile('Sebastians Text.'));
    assert.deepEqual(await edit(anna, 0, 'Annas Text.', state), { status: 'conflict' });
    assert.deepEqual(fake.openPulls(), []);
    assert.match(fake.filesOn('main')[UEBER_UNS], /Sebastians Text\./);
  });

  it('Änderungen an anderen Dateien nach der Übernahme stören nicht (S1)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.mergePull(first);
    fake.changeMain('src/pages/impressum.astro', '<h1>Impressum neu</h1>');
    assert.equal((await edit(anna, 1, 'Zweite Änderung.', state)).status, 'saved');
  });

  it('hat Dirk nach Annas Laden in den Vorschlag gespeichert und ist er dann online, bekommt Anna den Hinweis (S5)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    assert.equal((await edit(api(fake, 'token-dirk'), 1, 'Dirks Änderung.')).status, 'saved');
    fake.mergePull(first);
    assert.deepEqual(await edit(anna, 0, 'Annas Text.', state), { status: 'conflict' });
    assert.deepEqual(fake.openPulls(), []);
  });

  it('hat nach der Übernahme schon jemand einen neuen Vorschlag gespeichert, bekommt Anna den Hinweis; nur einer bleibt offen', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.mergePull(first);
    assert.equal((await edit(api(fake, 'token-dirk'), 1, 'Dirks Änderung.')).status, 'saved');
    assert.deepEqual(await edit(anna, 0, 'Annas Text.', state), { status: 'conflict' });
    assert.equal(fake.openPulls().length, 1);
    assert.doesNotMatch(fake.filesOn(fake.openPulls()[0].head.ref)[UEBER_UNS], /Annas Text\./);
  });

  it('schließt Sebastian Annas Vorschlag ohne Übernahme, bekommt sie den Hinweis; nichts kommt still zurück (S6)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { anna, state, first } = await annaWithOpenPull(fake);
    fake.closePull(first);
    assert.deepEqual(await edit(anna, 1, 'Zweite Änderung.', state), { status: 'conflict' });
    assert.deepEqual(fake.openPulls(), []);
    assert.equal(fake.filesOn('main')[UEBER_UNS], repoFiles()[UEBER_UNS]);
  });
});
