// Bearbeitungsbereich /redaktion (SPT-02 Teil B, Issue #23). Szenarien aus #9, Kommentar „Szenarien (05.12.2026)“.
// Geprüft werden die Regeln hinter den Knöpfen und das Speichern über einen Pull Request, gegen ein nachgebautes
// GitHub (tests/support/fake-github.ts). Wie die Seite das zeigt, prüfen die Rauchtests in tests/e2e/redaktion.spec.ts.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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
import { createApi, saveChanges, type GitHubApi, type EditorState } from '../../src/lib/redaktion/github.ts';
import { loadAs } from '../support/load-state.ts';
import { parseSectionFile, writeSectionFile } from '../../src/lib/redaktion/section-file.ts';
import { lastSectionId } from '../../src/lib/sections.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { testSectionFiles } from '../support/site-copy.ts';

// Erfundene Abschnitte statt der echten (#41): Was unter /redaktion geändert werden darf, darf keinen Test rot machen.
const texts = Object.entries(testSectionFiles()).filter((entry): entry is [string, string] => entry[0].endsWith('.md'));
const testFiles = texts.map(([name, text]) => ({ id: name.replace(/\.md$/, ''), text }));
const testFile = (name: string) => texts.find(([file]) => file === name)?.[1] ?? '';
const repoFiles = (): Record<string, string | Uint8Array> => ({
  ...Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content])),
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});

const titles = (list: EditorSection[]) => list.map((section) => section.title);
const keyOf = (list: EditorSection[], title: string) => list.find((section) => section.title === title)?.key ?? '';
const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));

describe('Abschnitts-Dateien lesen und schreiben', () => {
  it('liest Überschrift, Position und Text einer Datei', () => {
    const section = parseSectionFile(testFile('willkommen.md'));
    assert.equal(section.title, 'Willkommen');
    assert.equal(section.position, 10);
    assert.match(section.body, /^Wir sind ein erfundener Club/);
    assert.match(section.body, /eingeladen wird\.$/);
  });

  it('liest Überschriften in einfachen und doppelten Anführungszeichen', () => {
    assert.equal(parseSectionFile("---\ntitle: 'Fahrt: 2028 – Anna''s Tipp'\nposition: 5\n---\n\nText").title, "Fahrt: 2028 – Anna's Tipp");
    assert.equal(parseSectionFile('---\ntitle: "Sag \\"Hallo\\""\nposition: 5\n---\n\nText').title, 'Sag "Hallo"');
  });

  it('behält beim Schreiben die Erklärungen im Kopf der Datei und ändert nur Überschrift, Position und Text', () => {
    const original = testFile('bingo.md');
    const written = writeSectionFile({ title: 'Pisten-Bingo 2028', position: 1000, body: 'Neuer Text.' }, original);
    assert.match(written, /^---\n# Erfundene Erklärung im Kopf der Datei\./);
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
  const start = () => sectionsFromFiles(testFiles);

  it('zeigt alle Abschnitte in der Reihenfolge der Startseite, Pisten-Bingo zuletzt (S2)', () => {
    assert.deepEqual(titles(start()), ['Willkommen', 'Testfahrt 2099', 'Testspiel']);
    assert.ok(start().every((section) => section.body.trim().length > 0));
  });

  it('verschiebt „Testfahrt“ vor „Willkommen“ (S5)', () => {
    const list = start();
    const moved = moveSection(list, keyOf(list, 'Testfahrt 2099'), -1);
    assert.deepEqual(titles(moved), ['Testfahrt 2099', 'Willkommen', 'Testspiel']);
  });

  it('Pisten-Bingo lässt sich nicht verschieben, und kein Abschnitt rutscht hinter Pisten-Bingo (S10)', () => {
    const list = start();
    const bingo = keyOf(list, 'Testspiel');
    assert.equal(canMove(list, bingo, -1), false);
    assert.equal(canMove(list, bingo, 1), false);
    assert.deepEqual(titles(moveSection(list, bingo, -1)), titles(list));
    const before = keyOf(list, 'Testfahrt 2099');
    assert.equal(canMove(list, before, 1), false);
    assert.deepEqual(titles(moveSection(list, before, 1)), titles(list));
    assert.equal(canMove(list, keyOf(list, 'Willkommen'), -1), false);
  });

  it('löscht „Testfahrt“ (S6), aber nie Pisten-Bingo (S10)', () => {
    const list = start();
    assert.deepEqual(titles(removeSection(list, keyOf(list, 'Testfahrt 2099'))), ['Willkommen', 'Testspiel']);
    assert.deepEqual(titles(removeSection(list, keyOf(list, 'Testspiel'))), titles(list));
  });

  it('alle Abschnitte bis auf Pisten-Bingo zu löschen ist erlaubt (S16)', () => {
    let list = start();
    for (const title of ['Willkommen', 'Testfahrt 2099']) list = removeSection(list, keyOf(list, title));
    assert.deepEqual(titles(list), ['Testspiel']);
    assert.deepEqual(findMissing(list), []);
  });

  it('ein neuer Abschnitt kommt vor Pisten-Bingo und lässt sich an die zweite Stelle setzen (S4)', () => {
    let list = addSection(start());
    const added = list[list.length - 2];
    assert.equal(added.id, undefined);
    assert.equal(list[list.length - 1].title, 'Testspiel');
    added.title = 'Nächste Fahrt 2028';
    added.body = '- **14.02.2028**';
    list = moveSection(list, added.key, -1);
    assert.deepEqual(titles(list), ['Willkommen', 'Nächste Fahrt 2028', 'Testfahrt 2099', 'Testspiel']);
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

  it('nur Trennlinien als Text zählen wie ein leerer Text (#92, S5)', () => {
    const list = start();
    for (const body of ['---', '***', '___', ' - - - \n\n*****\n']) {
      list[0].body = body;
      assert.deepEqual(findMissing(list), [{ key: list[0].key, field: 'body' }], body);
    }
  });

  it('Text mit einer Trennlinie darunter ist ausgefüllt (#92, S6)', () => {
    const list = start();
    for (const body of ['Treffpunkt am Lift\n\n***', '--', '**', '- Punkt\n---']) {
      list[0].body = body;
      assert.deepEqual(findMissing(list), [], body);
    }
  });
});

describe('Was beim Speichern in die Dateien kommt', () => {
  const start = () => sectionsFromFiles(testFiles);

  it('ohne Änderung wird nichts geschrieben', () => {
    assert.deepEqual(planChanges(start(), testFiles), { writes: [], deletes: [] });
  });

  it('ein neuer Abschnitt an zweiter Stelle bekommt eine eigene Datei; die Positionen folgen der Reihenfolge (S4)', () => {
    let list = addSection(start());
    const added = list[list.length - 2];
    added.title = 'Nächste Fahrt 2028';
    added.body = 'Termin: **14.02.2028**\n\n- Bus\n- [Infos](https://example.org)';
    list = moveSection(list, added.key, -1);
    const plan = planChanges(list, testFiles);
    assert.deepEqual(plan.deletes, []);
    const written = Object.fromEntries(plan.writes.map(({ path, content }) => [path, parseSectionFile(content)]));
    assert.deepEqual(Object.keys(written).sort(), [
      'src/content/sections/naechste-fahrt-2028.md',
      'src/content/sections/testfahrt.md',
    ]);
    assert.equal(written['src/content/sections/naechste-fahrt-2028.md'].position, 20);
    assert.equal(written['src/content/sections/naechste-fahrt-2028.md'].body, added.body);
    assert.equal(written['src/content/sections/testfahrt.md'].position, 30);
  });

  it('ein gelöschter Abschnitt verschwindet als Datei (S6)', () => {
    const list = start();
    const plan = planChanges(removeSection(list, keyOf(list, 'Testfahrt 2099')), testFiles);
    assert.deepEqual(plan, { writes: [], deletes: ['src/content/sections/testfahrt.md'] });
  });

  it('ein geänderter Text von Pisten-Bingo ändert nur dessen Datei, Pisten-Bingo bleibt zuletzt (S7)', () => {
    const list = start();
    list[list.length - 1].body = 'Neuer Bingo-Text.';
    const plan = planChanges(list, testFiles);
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
    // Akzente fallen weg, Umlaute werden ausgeschrieben (#49, Punkt 3: gleiche Wirkung wie vorher).
    assert.equal(newSectionId('Café Crème à la Mode', []), 'cafe-creme-a-la-mode');
  });

  // #49, Punkt 2: Die Kennung von Pisten-Bingo steht nur an einem Ort (`lastSectionId`). Stünde sie anderswo noch einmal
  // als Text, verhielte sich diese Stelle nach einer Umbenennung anders als die übrigen (z. B. Knöpfe bei Pisten-Bingo).
  // Ein Programm kann `lastSectionId` im Test nicht austauschen (Node ersetzt Module nur mit Zusatzschalter, und
  // `app.ts` braucht einen Browser); deshalb sucht der Test die Kennung als Text in allen Programmdateien.
  it('die Kennung von Pisten-Bingo steht nur in src/lib/sections.ts, alle anderen Stellen nutzen lastSectionId', () => {
    const root = new URL('../../', import.meta.url);
    const literal = new RegExp(`(['"])${lastSectionId}\\1`);
    const files = ['src', 'scripts'].flatMap((dir) =>
      readdirSync(new URL(dir, root), { recursive: true, encoding: 'utf8' })
        .filter((name) => /\.(ts|astro|mjs|js)$/.test(name))
        .map((name) => `${dir}/${name}`),
    );
    assert.ok(files.includes('src/lib/redaktion/app.ts'));
    const offenders = files.filter((file) => file !== 'src/lib/sections.ts' && literal.test(readFileSync(new URL(file, root), 'utf8')));
    assert.deepEqual(offenders, []);
  });
});

// #92, Szenarien vom 21.12.2026.
describe('Kommentar hinter Überschrift oder Position (#92)', () => {
  const headFile = (title: string, position = '10') => `---\n# Erklärung\ntitle: ${title}\nposition: ${position}\n---\n\nAlter Text.\n`;
  const files = (text: string) => [{ id: 'ski', text }, ...testFiles.filter(({ id }) => id !== 'willkommen')];
  /** Ändert den Abschnitt aus `text` wie in /redaktion und gibt, was danach in seiner Datei steht. */
  const saved = (text: string, next: Partial<EditorSection>) => {
    const list = sectionsFromFiles(files(text)).map((section) => (section.id === 'ski' ? { ...section, ...next } : section));
    return planChanges(list, files(text)).writes.find(({ path }) => path.endsWith('/ski.md'))?.content;
  };

  it('S7: die Überschrift steht ohne Hochkommas im Bearbeitungsbereich', () => {
    assert.equal(sectionsFromFiles(files(headFile("'Ski: Club' # Info")))[0].title, 'Ski: Club');
    assert.equal(parseSectionFile(headFile("'Anna''s #1' # Annas 'Info'")).title, "Anna's #1");
  });

  it('S8: nur der Text geändert: Die Zeile der Überschrift bleibt Zeichen für Zeichen', () => {
    const text = headFile("'Ski: Club' # Info");
    assert.equal(saved(text, { body: 'Neuer Text.' }), text.replace('Alter', 'Neuer'));
  });

  it('S9: dasselbe mit doppelten Anführungszeichen', () => {
    const text = headFile('"Ski: Club" # Info');
    assert.equal(sectionsFromFiles(files(text))[0].title, 'Ski: Club');
    assert.equal(saved(text, { body: 'Neuer Text.' }), text.replace('Alter', 'Neuer'));
    assert.equal(parseSectionFile(headFile('"Sag \\"Hallo\\" #1" # Annas "Info"')).title, 'Sag "Hallo" #1');
  });

  it('S10: Überschrift geändert: Der Kommentar bleibt hinter der neuen', () => {
    assert.equal(saved(headFile("'Ski: Club' # Info"), { title: 'Ski und Club' }), headFile('Ski und Club # Info'));
    assert.equal(saved(headFile('Ski # Info'), { title: 'Ski: Rot' }), headFile("'Ski: Rot' # Info"));
  });

  it('S11: Position mit Kommentar: ohne Verschieben unverändert, nach dem Verschieben mit Kommentar dahinter', () => {
    const text = headFile('Ski', '10 # vorne');
    assert.equal(saved(text, { body: 'Neuer Text.' }), text.replace('Alter', 'Neuer'));
    const list = sectionsFromFiles(files(text));
    const moved = planChanges(moveSection(list, keyOf(list, 'Ski'), 1), files(text)).writes;
    assert.equal(moved.find(({ path }) => path.endsWith('/ski.md'))?.content, headFile('Ski', '20 # vorne'));
  });

  it('seltene Schreibweisen in doppelten Anführungszeichen halten das Laden nicht auf; die Zeile bleibt (Prüfung zu #92, Befund 1)', () => {
    for (const title of ['"Ski\\x20Club" # Info', '"Ski\\x20Club"']) {
      const text = headFile(title);
      assert.equal(sectionsFromFiles(files(text)).length, 3);
      assert.equal(saved(text, { body: 'Neuer Text.' }), text.replace('Alter', 'Neuer'));
      assert.equal(saved(text, { title: 'Ski' }), headFile(title.endsWith('Info') ? 'Ski # Info' : 'Ski'));
    }
  });

  it('nach einem geschützten Leerzeichen gehört „#“ wie bei Astro zur Überschrift (Prüfung zu #92)', () => {
    const text = headFile('Ski\u00a0#1');
    assert.equal(sectionsFromFiles(files(text))[0].title, 'Ski\u00a0#1');
    assert.equal(saved(text, { title: 'Ski' }), headFile('Ski'));
  });
});

describe('Anmelden und Speichern über GitHub', () => {
  it('Anna sieht nach der Anmeldung alle Abschnitte des aktuellen Stands (S2)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const state = await loadAs(api(fake, 'token-anna'));
    assert.equal(state.login, 'anna-beispiel');
    assert.deepEqual(titles(sectionsFromFiles(state.files)), ['Willkommen', 'Testfahrt 2099', 'Testspiel']);
    assert.equal(state.pullRequest, undefined);
  });

  it('eine versteckte Datei „.entwurf.md“ im Ordner der Abschnitte erscheint nicht als Abschnitt (#84, V1)', async () => {
    const section = (title: string) => writeSectionFile({ title, position: 10, body: 'Erfundener Text.' });
    const fake = createFakeGitHub({ 'src/content/sections/anreise.md': section('Anreise'), 'src/content/sections/.entwurf.md': section('Entwurf') });
    const state = await loadAs(api(fake, 'token-anna'));
    assert.deepEqual(state.files.map(({ id }) => id), ['anreise']);
    assert.deepEqual(titles(sectionsFromFiles(state.files)), ['Anreise']);
  });

  it('Carla kann auch auf Umwegen nichts speichern (S9)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = await loadAs(api(fake, 'token-anna'));
    const plan = { writes: [{ path: 'src/content/sections/willkommen.md', content: 'x' }], deletes: [] };
    await assert.rejects(saveChanges(api(fake, 'token-carla'), anna.base, plan, 'carla-beispiel'));
    assert.deepEqual(fake.openPulls(), []);
    assert.deepEqual(fake.branches(), ['main']);
  });

  it('Speichern legt einen Pull Request an; die echte Seite (main) bleibt unverändert (Beispiel aus #23)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const list = sectionsFromFiles(state.files);
    list[0].body = 'Neuer Text über uns.';
    const result = await saveChanges(github, state.base, planChanges(list, state.files), state.login);
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    const [pull] = fake.openPulls();
    assert.match(pull.head.ref, /^redaktion\//);
    assert.equal(result.status === 'saved' && result.pullRequest.number, pull.number);
    assert.equal(fake.filesOn('main')['src/content/sections/willkommen.md'], repoFiles()['src/content/sections/willkommen.md']);
    assert.match(fake.filesOn(pull.head.ref)['src/content/sections/willkommen.md'], /Neuer Text über uns\.\n$/);
    assert.match(fake.pullBody(pull.number), /anna-beispiel/);
  });

  it('ändert nur Abschnitts-Dateien, nie Impressum, Datenschutz oder Code (S11)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    assert.ok(state.files.every(({ id }) => !/impressum|datenschutz/.test(id)));
    const plan = { writes: [{ path: 'src/pages/impressum.astro', content: 'gefälscht' }], deletes: [] };
    await assert.rejects(saveChanges(github, state.base, plan, state.login), /Abschnitt/);
    assert.deepEqual(fake.openPulls(), []);
  });

  it('weitere Änderungen kommen in denselben offenen Pull Request und bauen auf ihm auf', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    let state = await loadAs(github);
    let list = sectionsFromFiles(state.files);
    list[0].body = 'Erste Änderung.';
    await saveChanges(github, state.base, planChanges(list, state.files), state.login);
    state = await loadAs(github);
    assert.equal(state.pullRequest?.number, fake.openPulls()[0].number);
    list = sectionsFromFiles(state.files);
    assert.equal(list[0].body, 'Erste Änderung.');
    list = removeSection(list, keyOf(list, 'Testfahrt 2099'));
    const result = await saveChanges(github, state.base, planChanges(list, state.files), state.login);
    assert.equal(result.status, 'saved');
    assert.equal(fake.openPulls().length, 1);
    const files = fake.filesOn(fake.openPulls()[0].head.ref);
    assert.equal(files['src/content/sections/testfahrt.md'], undefined);
    assert.match(files['src/content/sections/willkommen.md'], /Erste Änderung\./);
  });

  it('speichert Dirk nach Anna auf dem alten Stand, bekommt er einen Hinweis, Annas Änderung bleibt (S15)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const dirk = api(fake, 'token-dirk');
    const annaState = await loadAs(anna);
    const dirkState = await loadAs(dirk);
    const annaList = sectionsFromFiles(annaState.files);
    annaList[0].body = 'Annas Text.';
    assert.equal((await saveChanges(anna, annaState.base, planChanges(annaList, annaState.files), 'anna-beispiel')).status, 'saved');
    const dirkList = sectionsFromFiles(dirkState.files);
    dirkList[0].body = 'Dirks Text.';
    const result = await saveChanges(dirk, dirkState.base, planChanges(dirkList, dirkState.files), 'dirk-beispiel');
    assert.deepEqual(result, { status: 'conflict' });
    assert.equal(fake.openPulls().length, 1);
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/willkommen.md'], /Annas Text\./);
  });

  it('S15 gilt auch, wenn beide den offenen Pull Request bearbeiten', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const dirk = api(fake, 'token-dirk');
    const first = await loadAs(anna);
    const list = sectionsFromFiles(first.files);
    list[0].body = 'Erste Änderung.';
    await saveChanges(anna, first.base, planChanges(list, first.files), 'anna-beispiel');
    const annaState = await loadAs(anna);
    const dirkState = await loadAs(dirk);
    const annaList = sectionsFromFiles(annaState.files);
    annaList[1].body = 'Annas zweite Änderung.';
    assert.equal((await saveChanges(anna, annaState.base, planChanges(annaList, annaState.files), 'anna-beispiel')).status, 'saved');
    const dirkList = sectionsFromFiles(dirkState.files);
    dirkList[1].body = 'Dirks Änderung.';
    assert.deepEqual(await saveChanges(dirk, dirkState.base, planChanges(dirkList, dirkState.files), 'dirk-beispiel'), { status: 'conflict' });
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/testfahrt.md'], /Annas zweite Änderung\./);
  });

  it('ändert sich auf main ein Abschnitt, gibt es den Hinweis; Änderungen an anderen Dateien stören nicht (S15)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const state = await loadAs(anna);
    const list = sectionsFromFiles(state.files);
    list[0].body = 'Annas Text.';
    fake.changeMain('src/pages/impressum.astro', '<h1>Impressum neu</h1>');
    assert.equal((await saveChanges(anna, state.base, planChanges(list, state.files), 'anna-beispiel')).status, 'saved');
    const fresh = createFakeGitHub(repoFiles());
    const github = api(fresh, 'token-anna');
    const freshState = await loadAs(github);
    fresh.changeMain('src/content/sections/willkommen.md', '---\ntitle: Willkommen\nposition: 10\n---\n\nSebastians Text.\n');
    const freshList = sectionsFromFiles(freshState.files);
    freshList[0].body = 'Annas Text.';
    assert.deepEqual(await saveChanges(github, freshState.base, planChanges(freshList, freshState.files), 'anna-beispiel'), { status: 'conflict' });
    assert.deepEqual(fresh.openPulls(), []);
  });

  it('wer zweimal hintereinander speichert, bekommt keinen falschen Hinweis, auch wenn GitHub kurz den alten Stand meldet (Prüfung, Befund 5)', async () => {
    const fake = createFakeGitHub(repoFiles(), { lagPullHeads: true });
    const github = api(fake, 'token-anna');
    for (const text of ['Erste Änderung.', 'Zweite Änderung.', 'Dritte Änderung.']) {
      const state = await loadAs(github);
      const list = sectionsFromFiles(state.files);
      assert.notEqual(list[0].body, text);
      list[0].body = text;
      assert.equal((await saveChanges(github, state.base, planChanges(list, state.files), state.login)).status, 'saved');
    }
    const state = await loadAs(github);
    assert.equal(sectionsFromFiles(state.files)[0].body, 'Dritte Änderung.');
    assert.equal(fake.openPulls().length, 1);
  });

  it('auch Dateien mit anderen Namen, z. B. mit Unterstrich, lassen sich beim Umsortieren speichern (Prüfung, Befund 4)', async () => {
    const files = repoFiles();
    files['src/content/sections/ueber_uns.md'] = files['src/content/sections/willkommen.md'];
    delete files['src/content/sections/willkommen.md'];
    const fake = createFakeGitHub(files);
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const list = sectionsFromFiles(state.files);
    const moved = moveSection(list, keyOf(list, 'Testfahrt 2099'), -1);
    assert.equal((await saveChanges(github, state.base, planChanges(moved, state.files), state.login)).status, 'saved');
    assert.match(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/ueber_uns.md'], /position: 20/);
  });

  it('Pfade außerhalb des Ordners der Abschnitte werden auch mit Tricks abgelehnt (S11)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    for (const path of ['src/content/sections/../../pages/impressum.md', 'src/content/sections/a/b.md', 'src/content/sections/..md']) {
      await assert.rejects(saveChanges(github, state.base, { writes: [{ path, content: 'x' }], deletes: [] }, state.login), /Abschnitt/);
    }
    assert.deepEqual(fake.openPulls(), []);
  });
});

// Issue #29, Szenarien im Kommentar „Szenarien (05.12.2026)“: Speichern, nachdem oder während der vorige Vorschlag
// automatisch übernommen wurde (#24). Anna und Dirk sind erfunden.
describe('Speichern nach der automatischen Übernahme (#29)', () => {
  const sectionFile = (text: string) => `---\ntitle: Willkommen\nposition: 10\n---\n\n${text}\n`;
  const UEBER_UNS = 'src/content/sections/willkommen.md';
  const GRUENDUNG = 'src/content/sections/testfahrt.md';

  // Neue Zweige heißen nach der Uhrzeit auf die Sekunde; zwischen zwei Speichern vergehen hier wie im Leben Sekunden.
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-10T10:00:00Z') }));
  afterEach(() => mock.timers.reset());

  /** Lädt, ändert den Abschnitt an Stelle `index` und speichert; gibt den Stand vor dem Speichern und das Ergebnis. */
  async function edit(github: GitHubApi, index: number, text: string, state?: EditorState) {
    const loaded = state ?? (await loadAs(github));
    const list = sectionsFromFiles(loaded.files);
    list[index].body = text;
    mock.timers.tick(5000);
    return saveChanges(github, loaded.base, planChanges(list, loaded.files), loaded.login);
  }

  /** Anna speichert einmal; der Vorschlag ist offen, Anna hat danach wie in der Oberfläche neu geladen. */
  async function annaWithOpenPull(fake: FakeGitHub) {
    const anna = api(fake, 'token-anna');
    assert.equal((await edit(anna, 0, 'Erste Änderung.')).status, 'saved');
    const state = await loadAs(anna);
    assert.ok(state.pullRequest);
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
    const dirkState = await loadAs(dirk);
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
