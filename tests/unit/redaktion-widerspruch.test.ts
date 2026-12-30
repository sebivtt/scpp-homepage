// Haben der offene Vorschlag und die Seite denselben Abschnitt geändert, wird nur ersetzt, was sich widerspricht
// (Issue #89, ergänzt #42). Szenarien S1–S9 aus #89, Kommentar „Szenarien (21.12.2026)“; statt „Über uns“ und „Termine“
// stehen die erfundenen Abschnitte „Willkommen“ und „Termine“ (#41). S6, S8 und der Rest von „Was bleibt unverändert?“
// stehen in redaktion-vorschlag.test.ts, das Aussehen in tests/e2e/redaktion-widerspruch.spec.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { moveSection, planChanges, sectionsFromFiles, type EditorSection } from '../../src/lib/redaktion/editor.ts';
import { createApi, saveChanges } from '../../src/lib/redaktion/github.ts';
import { mergeContent, type ProposalNotice } from '../../src/lib/redaktion/proposal-merge.ts';
import { noticeText } from '../../src/lib/redaktion/proposal-notices.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { loadAs } from '../support/load-state.ts';
import { sectionFile } from '../support/site-copy.ts';

const PATH = (id: string) => `src/content/sections/${id}.md`;
const files = () => ({
  [PATH('willkommen')]: sectionFile('Willkommen', 10, 'Alter Text.'),
  [PATH('termine')]: sectionFile('Termine', 20, 'Alte Termine.'),
  [PATH('testfahrt')]: sectionFile('Testfahrt 2099', 30, 'Alte Fahrt.'),
  [PATH('bingo')]: sectionFile('Testspiel', 1000, 'Ein Spiel.'),
});
const api = (fake: FakeGitHub) => createApi('token-anna', (input, init) => fake.handle(new Request(input, init)));

/** Anna speichert `anna` als Vorschlag, danach ändert Ben auf der Seite `ben`; gibt, was Anna beim Öffnen sieht. */
async function openAfter(anna: (list: EditorSection[]) => EditorSection[], ben: { id: string; content: string }) {
  const fake = createFakeGitHub(files());
  const before = await loadAs(api(fake));
  const list = anna(sectionsFromFiles(before.files));
  assert.equal((await saveChanges(api(fake), before.base, planChanges(list, before.files), before.login)).status, 'saved');
  fake.changeMain(PATH(ben.id), ben.content);
  const state = await loadAs(api(fake));
  return { fake, sections: sectionsFromFiles(state.files), notices: state.notices, saved: fake.filesOn(fake.openPulls()[0].head.ref) };
}

const change = (list: EditorSection[], title: string, next: Partial<EditorSection>) =>
  list.map((section) => (section.title === title ? { ...section, ...next } : section));
const keyOf = (list: EditorSection[], title: string) => list.find((section) => section.title === title)?.key ?? '';
const titles = (list: EditorSection[]) => list.map((section) => section.title);
const bodyOf = (list: EditorSection[], title: string) => list.find((section) => section.title === title)?.body;

describe('Nur ersetzen, was sich widerspricht (#89)', () => {
  it('S1: Anna hat Text und Reihenfolge geändert, Ben nur den Text: Bens Text, der Abschnitt bleibt unten', async () => {
    const { sections, notices, saved } = await openAfter(
      (list) => moveSection(change(list, 'Willkommen', { body: 'Annas Text.' }), keyOf(list, 'Willkommen'), 1),
      { id: 'willkommen', content: sectionFile('Willkommen', 10, 'Bens Text.') },
    );
    assert.deepEqual(titles(sections), ['Termine', 'Willkommen', 'Testfahrt 2099', 'Testspiel']);
    assert.equal(bodyOf(sections, 'Willkommen'), 'Bens Text.');
    assert.equal(saved[PATH('willkommen')], sectionFile('Willkommen', 20, 'Bens Text.'));
    assert.equal(notices.length, 1);
    assert.equal(notices[0].copy, 'Annas Text.');
    assert.equal(
      noticeText(notices[0]),
      '„Willkommen“ wurde inzwischen auf der Seite geändert. Der Text aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt der Text von der Seite. Deine übrigen Änderungen an diesem Abschnitt sind geblieben. Den Text aus dem Vorschlag kannst du unten kopieren.',
    );
  });

  it('S2: Nur die Reihenfolge widerspricht: Bens Reihenfolge, Annas Text, nichts zum Kopieren', async () => {
    const { sections, notices } = await openAfter(
      (list) => moveSection(change(list, 'Termine', { body: 'Annas Termine.' }), keyOf(list, 'Termine'), -1),
      { id: 'termine', content: sectionFile('Termine', 40, 'Alte Termine.') },
    );
    assert.deepEqual(titles(sections), ['Willkommen', 'Testfahrt 2099', 'Termine', 'Testspiel']);
    assert.equal(bodyOf(sections, 'Termine'), 'Annas Termine.');
    assert.equal(notices.length, 1);
    assert.equal(notices[0].copy, undefined);
    assert.equal(
      noticeText(notices[0]),
      '„Termine“ wurde inzwischen auf der Seite geändert. Die Reihenfolge aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Reihenfolge von der Seite. Deine übrigen Änderungen an diesem Abschnitt sind geblieben.',
    );
  });

  it('S3: Nur die Überschrift widerspricht: Bens Überschrift mit Annas Text', async () => {
    const { sections, notices } = await openAfter(
      (list) => change(list, 'Willkommen', { title: 'Wer wir sind', body: 'Annas Text.' }),
      { id: 'willkommen', content: sectionFile('Unser Verein', 10, 'Alter Text.') },
    );
    assert.equal(bodyOf(sections, 'Unser Verein'), 'Annas Text.');
    assert.equal(notices.length, 1);
    assert.equal(notices[0].copy, 'Wer wir sind');
    assert.equal(
      noticeText(notices[0]),
      '„Unser Verein“ wurde inzwischen auf der Seite geändert. Die Überschrift aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Überschrift von der Seite. Deine übrigen Änderungen an diesem Abschnitt sind geblieben. Die Überschrift aus dem Vorschlag kannst du unten kopieren.',
    );
  });

  it('S4: Alles, was Anna geändert hat, widerspricht: Alles von der Seite, ohne „Deine übrigen Änderungen …“', async () => {
    const online = sectionFile('Unser Verein', 10, 'Bens Text.');
    const { notices, saved } = await openAfter(
      (list) => change(list, 'Willkommen', { title: 'Wer wir sind', body: 'Annas Text.' }),
      { id: 'willkommen', content: online },
    );
    assert.equal(saved[PATH('willkommen')], online);
    assert.equal(notices.length, 1);
    assert.equal(notices[0].copy, 'Wer wir sind\n\nAnnas Text.');
    assert.equal(
      noticeText(notices[0]),
      '„Unser Verein“ wurde inzwischen auf der Seite geändert. Die Überschrift und der Text aus dem offenen Vorschlag passen nicht mehr dazu; hier stehen jetzt Überschrift und Text von der Seite. Überschrift und Text aus dem Vorschlag kannst du unten kopieren.',
    );
  });

  it('S5: Beide haben nur den Text geändert: Ergebnis wie bisher, Hinweis im neuen Wortlaut', async () => {
    const online = sectionFile('Willkommen', 10, 'Bens Text.');
    const { notices, saved } = await openAfter((list) => change(list, 'Willkommen', { body: 'Annas Text.' }), { id: 'willkommen', content: online });
    assert.equal(saved[PATH('willkommen')], online);
    assert.equal(notices.length, 1);
    assert.equal(notices[0].copy, 'Annas Text.');
    assert.equal(
      noticeText(notices[0]),
      '„Willkommen“ wurde inzwischen auf der Seite geändert. Der Text aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt der Text von der Seite. Den Text aus dem Vorschlag kannst du unten kopieren.',
    );
  });

  it('S7: Kein Widerspruch: Anna hat verschoben, Ben den Text geändert: Beides bleibt, kein Hinweis', async () => {
    const { sections, notices } = await openAfter((list) => moveSection(list, keyOf(list, 'Willkommen'), 1), {
      id: 'willkommen',
      content: sectionFile('Willkommen', 10, 'Bens Text.'),
    });
    assert.deepEqual(titles(sections), ['Termine', 'Willkommen', 'Testfahrt 2099', 'Testspiel']);
    assert.equal(bodyOf(sections, 'Willkommen'), 'Bens Text.');
    assert.deepEqual(notices, []);
  });

  it('S9: Der Hinweis ist beim nächsten Laden weg, das Zusammengeführte bleibt', async () => {
    const { fake } = await openAfter((list) => change(list, 'Willkommen', { title: 'Wer wir sind', body: 'Annas Text.' }), {
      id: 'willkommen',
      content: sectionFile('Unser Verein', 10, 'Alter Text.'),
    });
    const again = await loadAs(api(fake));
    assert.deepEqual(again.notices, []);
    assert.equal(bodyOf(sectionsFromFiles(again.files), 'Unser Verein'), 'Annas Text.');
  });

  it('im Hinweis steht die Überschrift, die danach dasteht: auch Annas neue, wenn nur der Text widerspricht', async () => {
    const { sections, notices } = await openAfter((list) => change(list, 'Willkommen', { title: 'Wer wir sind', body: 'Annas Text.' }), {
      id: 'willkommen',
      content: sectionFile('Willkommen', 10, 'Bens Text.'),
    });
    assert.equal(bodyOf(sections, 'Wer wir sind'), 'Bens Text.');
    assert.equal(notices[0].title, 'Wer wir sind');
    assert.equal(notices[0].copy, 'Annas Text.');
  });
});

// #92, Akzeptanzkriterium 4 („Gilt auch beim Zusammenführen von Vorschlägen“).
describe('Kommentar hinter der Überschrift beim Zusammenführen (#92)', () => {
  it('Anna hat nur den Text geändert, Ben die Position: Die Zeile der Überschrift von der Seite bleibt Zeichen für Zeichen', async () => {
    const { saved, notices } = await openAfter((list) => change(list, 'Willkommen', { body: 'Annas Text.' }), {
      id: 'willkommen',
      content: sectionFile("'Willkommen' # Info", 15, 'Alter Text.'),
    });
    assert.equal(saved[PATH('willkommen')], sectionFile("'Willkommen' # Info", 15, 'Annas Text.'));
    assert.equal(notices.length, 0);
  });
});

describe('Wortlaut, wenn mehrere Angaben ersetzt wurden (#89, Nr. 3)', () => {
  const start = '„Termine“ wurde inzwischen auf der Seite geändert.';
  const notice = (replaced: ProposalNotice['replaced'], copy?: string): ProposalNotice => ({ kind: 'section', id: 'termine', title: 'Termine', replaced, copy });

  it('Überschrift und Reihenfolge: zum Kopieren steht nur die Überschrift da', () => {
    assert.equal(
      noticeText(notice(['title', 'position'], 'Annas Termine')),
      `${start} Die Überschrift und die Reihenfolge aus dem offenen Vorschlag passen nicht mehr dazu; hier stehen jetzt Überschrift und Reihenfolge von der Seite. Die Überschrift aus dem Vorschlag kannst du unten kopieren.`,
    );
  });

  it('Reihenfolge und Text: zum Kopieren steht nur der Text da', () => {
    assert.equal(
      noticeText(notice(['position', 'body'], 'Annas Text.')),
      `${start} Die Reihenfolge und der Text aus dem offenen Vorschlag passen nicht mehr dazu; hier stehen jetzt Reihenfolge und Text von der Seite. Den Text aus dem Vorschlag kannst du unten kopieren.`,
    );
  });

  it('alle drei', () => {
    assert.equal(
      noticeText(notice(['title', 'position', 'body'], 'Annas Termine\n\nAnnas Text.')),
      `${start} Die Überschrift, die Reihenfolge und der Text aus dem offenen Vorschlag passen nicht mehr dazu; hier stehen jetzt Überschrift, Reihenfolge und Text von der Seite. Überschrift und Text aus dem Vorschlag kannst du unten kopieren.`,
    );
  });
});

describe('Lässt sich nichts einzeln vergleichen, gilt wie bisher die ganze Fassung von der Seite (#42)', () => {
  const merge = (base: string | undefined, ours: string, theirs: string) => {
    const side = (text: string | undefined) => new Map(text === undefined ? [] : [[PATH('neu'), text]]);
    // Die Kennung einer Datei ist hier einfach ihr Text.
    return mergeContent(side(base), side(ours), side(theirs), async (sha) => sha);
  };

  for (const [what, base, theirs] of [
    ['beide haben den Abschnitt neu angelegt', undefined, sectionFile('Neu', 20, 'Bens Text.')],
    ['auf der Seite fehlt die Position', '---\ntitle: Neu\n---\n\nAlt.\n', '---\ntitle: Neu\n---\n\nBens Text.\n'],
  ] as const) {
    it(what, async () => {
      const result = await merge(base, sectionFile('Neu', 20, 'Annas Text.'), theirs);
      assert.deepEqual(result.files.get(PATH('neu')), { sha: theirs });
      assert.deepEqual(result.notices, [{ kind: 'section', id: 'neu', title: 'Neu', copy: 'Annas Text.' }]);
      assert.match(noticeText(result.notices[0]), /Die Änderung aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Fassung von der Seite\./);
    });
  }
});
