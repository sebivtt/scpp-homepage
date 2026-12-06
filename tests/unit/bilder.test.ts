// Bilder in Abschnitten der Startseite: was der Bau daraus macht (Issue #32, Teil A von #25). Szenarien aus #25,
// Kommentar „Szenarien (05.12.2026)“: S1 (Anzeige), S9, S10; dazu die Akzeptanzkriterien zu Beschreibung und
// „höchstens 3 Bilder“. Wie die Bilder im Browser aussehen (S1, S11, S13), prüft tests/e2e/bilder.spec.ts.
// Alle Bilder sind selbst erzeugte Farbflächen, keine Fotos.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { buildCopy, sectionFile, testPng } from '../support/site-copy.ts';

const copies: (() => void)[] = [];

function buildWith(files: Record<string, string | Uint8Array>) {
  const build = buildCopy(files);
  copies.push(build.remove);
  return build;
}

after(() => {
  for (const remove of copies) remove();
});

/** Der Teil der Startseite von der Überschrift `title` bis zur nächsten Überschrift. */
function sectionHtml(html: string, title: string) {
  const start = html.indexOf(`>${title}</h2>`);
  assert.ok(start >= 0, `Abschnitt „${title}“ fehlt`);
  const end = html.indexOf('<h2', start);
  return html.slice(start, end < 0 ? undefined : end);
}

/** Alle `<img …>` mit ihren Attributen. */
function images(html: string) {
  return [...html.matchAll(/<img\b([^>]*)>/g)].map((match) =>
    Object.fromEntries([...match[1].matchAll(/([a-z-]+)="([^"]*)"/g)].map((attr) => [attr[1], attr[2]])),
  );
}

describe('Bilder aus dem Bilder-Ordner der Abschnitte erscheinen auf der Startseite (S1)', () => {
  const text = [
    'Erster Absatz vor dem Bild.',
    '',
    '![Bergpanorama mit verschneiten Gipfeln](bilder/panorama.png)',
    '',
    'Zweiter Absatz zwischen den Bildern.',
    '',
    '![](bilder/hochformat.png)',
    '',
    '![Kleine Skizze](bilder/klein.png)',
  ].join('\n');
  const build = buildWith({
    'bergtour.md': sectionFile('Bergtour', 30, text),
    'bilder/panorama.png': testPng(1600, 900),
    'bilder/hochformat.png': testPng(900, 1600, [200, 160, 120]),
    'bilder/klein.png': testPng(300, 200, [160, 200, 120]),
  });

  it('der Bau gelingt mit drei Bildern in einem Abschnitt', () => {
    assert.equal(build.status, 0, build.output);
  });

  it('S1: das Bild steht an seiner Stelle im Text, nach dem ersten Absatz', () => {
    const section = sectionHtml(build.html, 'Bergtour');
    const first = section.indexOf('Erster Absatz vor dem Bild.');
    const image = section.indexOf('<img');
    const second = section.indexOf('Zweiter Absatz zwischen den Bildern.');
    assert.ok(first >= 0 && first < image && image < second, section);
    assert.equal(images(section).length, 3);
  });

  it('S10: die Bilder kommen mit der Seite, mit Breite und Höhe für die richtigen Proportionen', () => {
    for (const image of images(sectionHtml(build.html, 'Bergtour'))) {
      assert.match(image.src, /^\/_astro\/[^/]+$/, 'Bild liegt im Bau der Seite');
      assert.ok(existsSync(join(build.dist, image.src)), `Datei ${image.src} fehlt im Bau`);
      assert.match(image.width, /^\d+$/);
      assert.match(image.height, /^\d+$/);
    }
    const [panorama, portrait] = images(sectionHtml(build.html, 'Bergtour'));
    assert.equal(Number(panorama.width) / Number(panorama.height), 1600 / 900);
    assert.equal(Number(portrait.width) / Number(portrait.height), 900 / 1600);
  });

  it('die Beschreibung ist der Text für Vorlese-Programme und nicht sichtbar; ohne Beschreibung wird das Bild übersprungen', () => {
    const section = sectionHtml(build.html, 'Bergtour');
    const [panorama, portrait, small] = images(section);
    assert.equal(panorama.alt, 'Bergpanorama mit verschneiten Gipfeln');
    assert.equal(portrait.alt, '');
    assert.equal(small.alt, 'Kleine Skizze');
    const visibleText = section.replace(/<[^>]*>/g, ' ');
    assert.doesNotMatch(visibleText, /Bergpanorama|Kleine Skizze/);
  });
});

describe('Ein Titel am Bild bleibt unsichtbar (unabhängige Prüfung, Befund 1)', () => {
  it('ein von Hand geschriebener Titel erscheint nicht als Hinweis am Bild', () => {
    const build = buildWith({
      'titel.md': sectionFile('Mit Titel', 30, '![Berg](bilder/berg.png "Sichtbarer Titel")'),
      'bilder/berg.png': testPng(40, 30),
    });
    assert.equal(build.status, 0, build.output);
    const [image] = images(sectionHtml(build.html, 'Mit Titel'));
    assert.equal(image.alt, 'Berg');
    assert.equal(image.title, undefined);
    assert.doesNotMatch(build.html, /Sichtbarer Titel/);
  });
});

describe('Bilder von anderswo erscheinen nur als Beschreibungstext (S9)', () => {
  const text = [
    'Vorher.',
    '',
    '![Fremdes Foto](https://example.org/foto.jpg)',
    '',
    '![Fremd ohne Schema](//example.org/foto.jpg)',
    '',
    '![Anderer Ordner](andere/berg.png)',
    '',
    '![Ausbruch](bilder/../andere/berg.png)',
    '',
    '![Kodiert](bilder/%2E%2E/andere/berg.png)',
    '',
    '![Unterordner](bilder/unter/berg.png)',
    '',
    '![Andere Dateiart](bilder/animation.gif)',
    '',
    '![Ab Wurzel](/favicon.svg)',
    '',
    '![Mit Verweis][bild]',
    '',
    '[bild]: bilder/berg.png',
  ].join('\n');
  const build = buildWith({
    'fremd.md': sectionFile('Fremde Bilder', 30, text),
    'andere/berg.png': testPng(40, 30),
    'bilder/unter/berg.png': testPng(40, 30),
    'bilder/animation.gif': testPng(40, 30),
    'bilder/berg.png': testPng(40, 30),
  });

  it('S9: kein einziges Bild, nur die Beschreibungen als Text', () => {
    assert.equal(build.status, 0, build.output);
    const section = sectionHtml(build.html, 'Fremde Bilder');
    assert.deepEqual(images(section), []);
    for (const alt of ['Fremdes Foto', 'Fremd ohne Schema', 'Anderer Ordner', 'Ausbruch', 'Kodiert', 'Unterordner', 'Andere Dateiart', 'Ab Wurzel', 'Mit Verweis']) {
      assert.ok(section.includes(alt), `„${alt}“ fehlt als Text`);
    }
  });

  it('S10: nirgends auf der Startseite steht eine fremde Adresse als Bild', () => {
    assert.doesNotMatch(build.html, /<img[^>]*src="(https?:)?\/\//);
  });
});

describe('Grenzen beim Bau', () => {
  it('ein Abschnitt mit vier Bildern bricht den Bau ab und nennt die Datei', () => {
    const text = ['1', '2', '3', '4'].map((n) => `![Bild ${n}](bilder/bild-${n}.png)`).join('\n\n');
    const files: Record<string, string | Uint8Array> = { 'vier-bilder.md': sectionFile('Vier Bilder', 30, text) };
    for (const n of ['1', '2', '3', '4']) files[`bilder/bild-${n}.png`] = testPng(40, 30);
    const { status, output } = buildWith(files);
    assert.notEqual(status, 0, 'Der Bau hätte abbrechen müssen.');
    assert.match(output, /vier-bilder\.md/);
    assert.match(output, /Höchstens 3 Bilder/);
  });

  it('fehlt die Bilddatei, bricht der Bau ab und nennt das Bild, statt ein kaputtes Bild zu zeigen', () => {
    const { status, output } = buildWith({ 'ohne-datei.md': sectionFile('Ohne Datei', 30, '![Weg](bilder/gibt-es-nicht.png)') });
    assert.notEqual(status, 0, 'Der Bau hätte abbrechen müssen.');
    assert.match(output, /gibt-es-nicht\.png/);
  });
});
