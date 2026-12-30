// Bilder einfügen und entfernen im Bearbeitungsbereich /redaktion (Issue #33, Teil B von #25). Szenarien aus #25,
// Kommentar „Szenarien (05.12.2026)“: S1–S8, S12, S14, S15. Geprüft werden die Regeln ohne Browser und das Speichern
// gegen ein nachgebautes GitHub (tests/support/fake-github.ts); das Verkleinern im Browser und die Knöpfe prüfen die
// Rauchtests in tests/e2e/redaktion-bilder.spec.ts. Alle Bilder sind selbst erzeugte Farbflächen, keine Fotos.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import {
  isSectionPath,
  planChanges,
  removeSection,
  sectionsFromFiles,
  sectionsOverImageLimit,
  sectionsWithMissingImages,
  type SectionFileEntry,
} from '../../src/lib/redaktion/editor.ts';
import { createApi, isSectionImagePath, saveChanges } from '../../src/lib/redaktion/github.ts';
import { loadAs } from '../support/load-state.ts';
import { insertImage, newImageName, scaledSize, UPLOAD_ACCEPT, uploadKind } from '../../src/lib/redaktion/images.ts';
import { sectionImageNames } from '../../src/lib/section-images.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { buildCopy, sectionFile, testPng } from '../support/site-copy.ts';

const MB = 1024 * 1024;
const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));
const dir = 'src/content/sections';
const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');

const tour = sectionFile(
  'Bergtour',
  10,
  'Erster Absatz.\n\n![Gipfel](bilder/gipfel.png)\n\nZweiter Absatz.\n\n![](bilder/huette.png)',
);
const bingo = sectionFile('Pisten-Bingo', 1000, 'Zum Bingo.');
const files: SectionFileEntry[] = [
  { id: 'bergtour', text: tour },
  { id: 'bingo', text: bingo },
];
const existing = ['gipfel.png', 'huette.png'];

describe('Welche Dateien sich hochladen lassen (S3, S8)', () => {
  it('JPEG, PNG und HEIC bis 20 MB sind erlaubt, erkannt an der Art oder an der Endung', () => {
    assert.equal(uploadKind({ name: 'berg.jpg', type: 'image/jpeg', size: 6 * MB }), 'jpeg');
    assert.equal(uploadKind({ name: 'BERG.JPEG', type: '', size: 1000 }), 'jpeg');
    assert.equal(uploadKind({ name: 'skizze.png', type: 'image/png', size: 1000 }), 'png');
    assert.equal(uploadKind({ name: 'IMG_0001.HEIC', type: 'image/heic', size: 3 * MB }), 'heic');
    assert.equal(uploadKind({ name: 'IMG_0002.heif', type: '', size: 3 * MB }), 'heic');
    assert.equal(uploadKind({ name: 'genau.jpg', type: 'image/jpeg', size: 20 * MB }), 'jpeg');
  });

  it('die Dateiauswahl bietet genau diese Arten und Endungen an (#84, Punkt 5)', () => {
    assert.equal(UPLOAD_ACCEPT, 'image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif');
  });

  it('Videos, PDF, andere Bildarten und Fotos über 20 MB sind nicht erlaubt (S8)', () => {
    assert.equal(uploadKind({ name: 'clip.mp4', type: 'video/mp4', size: MB }), undefined);
    assert.equal(uploadKind({ name: 'plan.pdf', type: 'application/pdf', size: MB }), undefined);
    assert.equal(uploadKind({ name: 'bild.gif', type: 'image/gif', size: MB }), undefined);
    assert.equal(uploadKind({ name: 'bild.jpg', type: 'video/mp4', size: MB }), undefined);
    assert.equal(uploadKind({ name: 'riesig.jpg', type: 'image/jpeg', size: 20 * MB + 1 }), undefined);
    assert.equal(uploadKind({ name: 'leer.jpg', type: 'image/jpeg', size: 0 }), undefined);
  });
});

describe('Verkleinern auf höchstens 1600 Pixel Breite (S1, S12)', () => {
  it('breitere Fotos werden auf 1600 Pixel verkleinert, mit gleichen Proportionen', () => {
    assert.deepEqual(scaledSize(3000, 2000), { width: 1600, height: 1067 });
    assert.deepEqual(scaledSize(4032, 3024), { width: 1600, height: 1200 });
    assert.deepEqual(scaledSize(3024, 4032), { width: 1600, height: 2133 });
  });

  it('ein kleines Bild (800 Pixel breit) wird nicht vergrößert (S12)', () => {
    assert.deepEqual(scaledSize(800, 600), { width: 800, height: 600 });
    assert.deepEqual(scaledSize(1600, 900), { width: 1600, height: 900 });
  });
});

describe('Bild an der Stelle des Cursors einfügen (S1, S2)', () => {
  const text = 'Erster Absatz.\n\nZweiter Absatz.';

  it('hinter dem ersten Absatz steht das Bild als eigener Absatz', () => {
    const at = 'Erster Absatz.'.length;
    const result = insertImage({ text, start: at, end: at }, 'bild-1.jpg', 'Bergpanorama');
    assert.equal(result.text, 'Erster Absatz.\n\n![Bergpanorama](bilder/bild-1.jpg)\n\nZweiter Absatz.');
    assert.equal(result.start, result.text.indexOf('Zweiter'));
  });

  it('am Anfang und am Ende des Textes', () => {
    assert.equal(insertImage({ text, start: 0, end: 0 }, 'a.jpg', '').text, '![](bilder/a.jpg)\n\nErster Absatz.\n\nZweiter Absatz.');
    assert.equal(insertImage({ text, start: text.length, end: text.length }, 'a.jpg', '').text, `${text}\n\n![](bilder/a.jpg)`);
    assert.equal(insertImage({ text: '', start: 0, end: 0 }, 'a.jpg', 'Berg').text, '![Berg](bilder/a.jpg)');
  });

  it('markierter Text bleibt stehen; das Bild kommt dahinter', () => {
    const result = insertImage({ text, start: 0, end: 'Erster Absatz.'.length }, 'a.jpg', '');
    assert.equal(result.text, 'Erster Absatz.\n\n![](bilder/a.jpg)\n\nZweiter Absatz.');
  });

  it('ohne Beschreibung entsteht ein Bild mit leerer Beschreibung (S2)', () => {
    assert.match(insertImage({ text: '', start: 0, end: 0 }, 'a.jpg', '   ').text, /^!\[\]\(bilder\/a\.jpg\)$/);
  });

  it('Klammern und Zeichen der Gestaltung in der Beschreibung zerstören das Bild nicht', () => {
    const { text: result } = insertImage({ text: '', start: 0, end: 0 }, 'a.jpg', 'Gipfel [Nord] *mit*\nSchnee & <Sonne>');
    assert.deepEqual(sectionImageNames(result), ['a.jpg']);
  });

  it('neue Dateinamen sind erlaubte, eindeutige Namen im Bilder-Ordner', () => {
    const now = new Date('2026-12-06T10:20:30Z');
    const first = newImageName('jpg', [], now);
    assert.match(first, /^bild-20261206-102030-[a-z0-9]{4}\.jpg$/);
    assert.ok(isSectionImagePath(`${dir}/bilder/${first}`));
    const names = new Set<string>();
    for (let index = 0; index < 50; index += 1) names.add(newImageName('png', names, now));
    assert.equal(names.size, 50);
  });
});

describe('Bilder im Text finden und zählen (S7)', () => {
  it('zählt nur Bilder aus dem Bilder-Ordner', () => {
    const text = '![a](bilder/a.jpg) ![b](https://example.org/b.jpg) ![c](bilder/c.png "Titel") ![d\\]](bilder/d.webp) ![e](andere/e.jpg)';
    assert.deepEqual(sectionImageNames(text), ['a.jpg', 'c.png', 'd.webp']);
  });

  it('eckige Klammern in der Beschreibung stören nicht (Prüfung, Befund 2)', () => {
    assert.deepEqual(sectionImageNames('![Gipfel [2027]](bilder/berg.jpg)'), ['berg.jpg']);
  });

  it('ein Abschnitt mit vier Bildern ist zu viel, mit drei nicht (S7)', () => {
    const list = sectionsFromFiles(files);
    assert.deepEqual(sectionsOverImageLimit(list), []);
    list[0].body += '\n\n![](bilder/drei.jpg)';
    assert.deepEqual(sectionsOverImageLimit(list), []);
    list[0].body += '\n\n![](bilder/vier.jpg)';
    assert.deepEqual(sectionsOverImageLimit(list), [list[0].key]);
  });
});

describe('Bilder ohne Datei halten das Speichern auf (Prüfung, Befund 1)', () => {
  it('ein Bild, dessen Datei weder vorhanden noch eingefügt ist, zählt als fehlend', () => {
    const list = sectionsFromFiles(files);
    assert.deepEqual(sectionsWithMissingImages(list, { existing, pending: new Map() }), []);
    list[1].body += '\n\n![](bilder/bild-20261206-102030-k3x9.jpg)';
    assert.deepEqual(sectionsWithMissingImages(list, { existing, pending: new Map() }), [list[1].key]);
    const pending = new Map([['bild-20261206-102030-k3x9.jpg', 'QUJD']]);
    assert.deepEqual(sectionsWithMissingImages(list, { existing, pending }), []);
  });
});

describe('Was beim Speichern mit Bildern in die Dateien kommt', () => {
  it('ein neues Bild im Text wird als Datei im Bilder-Ordner geschrieben (S1)', () => {
    const list = sectionsFromFiles(files);
    list[0].body = insertImage({ text: list[0].body, start: 0, end: 0 }, 'neu.jpg', 'Neu').text;
    const plan = planChanges(list, files, { existing, pending: new Map([['neu.jpg', 'QUJD']]) });
    assert.deepEqual(plan.deletes, []);
    assert.deepEqual(plan.writes.find(({ path }) => path === `${dir}/bilder/neu.jpg`), { path: `${dir}/bilder/neu.jpg`, content: 'QUJD', encoding: 'base64' });
    assert.ok(plan.writes.some(({ path }) => path === `${dir}/bergtour.md`));
  });

  it('ein eingefügtes und vor dem Speichern wieder entferntes Bild wird nicht hochgeladen', () => {
    const list = sectionsFromFiles(files);
    const plan = planChanges(list, files, { existing, pending: new Map([['weg.jpg', 'QUJD']]) });
    assert.deepEqual(plan, { writes: [], deletes: [] });
  });

  it('ein aus dem Text genommenes Bild wird mit gelöscht (S4)', () => {
    const list = sectionsFromFiles(files);
    list[0].body = list[0].body.replace('![Gipfel](bilder/gipfel.png)\n\n', '');
    const plan = planChanges(list, files, { existing, pending: new Map() });
    assert.deepEqual(plan.deletes, [`${dir}/bilder/gipfel.png`]);
  });

  it('ein gelöschter Abschnitt nimmt seine beiden Bilder mit (S5)', () => {
    const list = sectionsFromFiles(files);
    const plan = planChanges(removeSection(list, list[0].key), files, { existing, pending: new Map() });
    assert.deepEqual(plan.deletes.sort(), [`${dir}/bergtour.md`, `${dir}/bilder/gipfel.png`, `${dir}/bilder/huette.png`]);
  });

  it('ein Bild, das noch in einem anderen Abschnitt steht, bleibt; eine fehlende Datei wird nicht gelöscht', () => {
    const list = sectionsFromFiles(files);
    list[1].body += '\n\n![](bilder/gipfel.png)';
    const plan = planChanges(removeSection(list, list[0].key), files, { existing: ['gipfel.png'], pending: new Map() });
    assert.deepEqual(plan.deletes, [`${dir}/bergtour.md`]);
  });
});

describe('Speichern mit Bildern über GitHub', () => {
  const png = testPng(40, 30);
  const repo = () => ({
    [`${dir}/bergtour.md`]: tour,
    [`${dir}/bingo.md`]: bingo,
    [`${dir}/bilder/gipfel.png`]: png,
    [`${dir}/bilder/huette.png`]: png,
    'src/pages/impressum.astro': '<h1>Impressum</h1>',
  });

  it('nach dem Laden kennt der Bearbeitungsbereich die vorhandenen Bilder', async () => {
    const state = await loadAs(api(createFakeGitHub(repo()), 'token-anna'));
    assert.deepEqual([...state.images].sort(), existing);
    assert.deepEqual(state.files.map(({ id }) => id).sort(), ['bergtour', 'bingo']);
  });

  it('Text und Bild kommen zusammen in einen einzigen Schritt (Commit) des Vorschlags (S1, S15)', async () => {
    const fake = createFakeGitHub(repo());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const list = sectionsFromFiles(state.files);
    list[0].body += '\n\n![Neu](bilder/neu.png)';
    const plan = planChanges(list, state.files, { existing: state.images, pending: new Map([['neu.png', base64(png)]]) });
    assert.equal((await saveChanges(github, state.base, plan, state.login)).status, 'saved');
    const branch = fake.openPulls()[0].head.ref;
    assert.deepEqual(fake.imageOn(branch, `${dir}/bilder/neu.png`), png);
    assert.match(fake.filesOn(branch)[`${dir}/bergtour.md`], /bilder\/neu\.png/);
    assert.equal(fake.requests.filter((request) => request.endsWith('/git/commits') && request.startsWith('POST')).length, 1);
    assert.equal(fake.imageOn('main', `${dir}/bilder/neu.png`), undefined);
  });

  it('bricht das Hochladen des Bildes ab, ist nichts gespeichert: kein Vorschlag, kein Zweig (S15)', async () => {
    const fake = createFakeGitHub(repo());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const list = sectionsFromFiles(state.files);
    list[0].body += '\n\n![Neu](bilder/neu.png)';
    const plan = planChanges(list, state.files, { existing: state.images, pending: new Map([['neu.png', base64(png)]]) });
    fake.setBeforeRequest((request) => {
      if (request.endsWith('/git/blobs')) throw new TypeError('Netz weg');
    });
    await assert.rejects(saveChanges(github, state.base, plan, state.login));
    fake.setBeforeRequest(undefined);
    assert.deepEqual(fake.openPulls(), []);
    assert.deepEqual(fake.branches(), ['main']);
    assert.equal((await saveChanges(github, state.base, plan, state.login)).status, 'saved');
  });

  it('ein entferntes Bild und ein gelöschter Abschnitt löschen ihre Dateien im Vorschlag (S4, S5)', async () => {
    const fake = createFakeGitHub(repo());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const list = sectionsFromFiles(state.files);
    const plan = planChanges(removeSection(list, list[0].key), state.files, { existing: state.images, pending: new Map() });
    assert.equal((await saveChanges(github, state.base, plan, state.login)).status, 'saved');
    const branch = fake.openPulls()[0].head.ref;
    assert.equal(fake.imageOn(branch, `${dir}/bilder/gipfel.png`), undefined);
    assert.equal(fake.imageOn(branch, `${dir}/bilder/huette.png`), undefined);
    assert.ok(fake.imageOn('main', `${dir}/bilder/gipfel.png`));
  });

  it('der Vorschlag mit Texten und Bildern erfüllt die Regel der automatischen Übernahme (S14)', async () => {
    const fake = createFakeGitHub(repo());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const list = sectionsFromFiles(state.files);
    list[0].body = `${list[0].body.replace('![](bilder/huette.png)', '')}\n\n![Neu](bilder/${newImageName('jpg', state.images)})`;
    const name = sectionImageNames(list[0].body).at(-1) ?? '';
    const plan = planChanges(list, state.files, { existing: state.images, pending: new Map([[name, base64(png)]]) });
    const paths = [...plan.writes.map(({ path }) => path), ...plan.deletes];
    assert.equal(paths.length, 3);
    assert.ok(paths.every((path) => isSectionPath(path) || isSectionImagePath(path)), paths.join(', '));
    assert.equal((await saveChanges(github, state.base, plan, state.login)).status, 'saved');
    assert.match(fake.pullBody(fake.openPulls()[0].number), /Texte und Bilder/);
  });

  it('Bilddateien gehen nur in den Bilder-Ordner, Texte nur in Abschnitts-Dateien', async () => {
    const fake = createFakeGitHub(repo());
    const github = api(fake, 'token-anna');
    const state = await loadAs(github);
    const wrong = [
      { path: `${dir}/bilder/x.svg`, content: 'QUJD', encoding: 'base64' as const },
      { path: `${dir}/bilder/../../pages/x.png`, content: 'QUJD', encoding: 'base64' as const },
      { path: `${dir}/ueber-uns.md`, content: 'QUJD', encoding: 'base64' as const },
      { path: `${dir}/bilder/x.png`, content: 'kein Bild' },
    ];
    for (const write of wrong) {
      await assert.rejects(saveChanges(github, state.base, { writes: [write], deletes: [] }, state.login), /Abschnitt/);
    }
    await assert.rejects(saveChanges(github, state.base, { writes: [], deletes: ['src/pages/impressum.astro'] }, state.login), /Abschnitt/);
    assert.deepEqual(fake.openPulls(), []);
  });
});

describe('Die Beschreibung kommt unverändert auf der Startseite an (S1)', () => {
  const description = 'Gipfel [Nord] *mit* Schnee & <Sonne> \\ _klar_';
  const { text } = insertImage({ text: 'Vorher.', start: 7, end: 7 }, 'gipfel.png', description);
  const build = buildCopy({ 'bergtour.md': sectionFile('Bergtour', 30, text), 'bilder/gipfel.png': testPng(320, 200) });
  after(build.remove);

  it('das Bild steht mit genau dieser Beschreibung auf der Seite', () => {
    assert.equal(build.status, 0, build.output);
    const escaped = description.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    assert.ok(build.html.includes(`alt="${escaped}"`), build.html.match(/<img[^>]*>/)?.[0]);
  });
});
