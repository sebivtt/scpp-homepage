// Abschnitte der Startseite als eigene Textdateien (SPT-02 Teil A, Issue #22, Szenarien S18 und Bau-Regeln aus den
// Akzeptanzkriterien). Jeder Test baut eine Kopie der Seite mit den erfundenen Abschnitten und einer veränderten
// Abschnitts-Datei, weil genau der Bau entscheidet, was online geht. Die echten Inhalte kommen nicht vor (#41).
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { writeSectionFile } from '../../src/lib/redaktion/section-file.ts';
import { buildCopy, sectionFile, testPng, testTitles } from '../support/site-copy.ts';

const copies: (() => void)[] = [];

/** Baut eine Kopie der Seite mit den angegebenen Abschnitts-Dateien (`tests/support/site-copy.ts`). */
function buildWith(files: Record<string, string | Uint8Array>) {
  const build = buildCopy(files);
  copies.push(build.remove);
  return build;
}

/** Überschriften der zweiten Ebene in der Reihenfolge, in der sie im fertigen HTML stehen. */
function headings(html: string) {
  return [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1]);
}

after(() => {
  for (const remove of copies) remove();
});

describe('Abschnitte der Startseite aus Textdateien', () => {
  it('fehlt die Überschrift, bricht der Bau ab und nennt die Datei', () => {
    const { status, output } = buildWith({ 'ohne-ueberschrift.md': '---\nposition: 5\n---\n\nNur Text.\n' });
    assert.notEqual(status, 0, 'Der Bau hätte abbrechen müssen.');
    assert.match(output, /ohne-ueberschrift\.md/);
  });

  it('fehlt der Text, bricht der Bau ab und nennt die Datei', () => {
    const { status, output } = buildWith({ 'ohne-text.md': '---\ntitle: Nur Überschrift\nposition: 5\n---\n\n  \n' });
    assert.notEqual(status, 0, 'Der Bau hätte abbrechen müssen.');
    assert.match(output, /ohne-text\.md/);
  });

  it('„Pisten-Bingo“ bleibt der letzte Abschnitt, auch wenn andere eine größere Position haben', () => {
    const { status, output, html } = buildWith({
      'spaeter.md': '---\ntitle: Nächste Fahrt 2028\nposition: 1000\n---\n\nKommt noch.\n',
      'vorne.md': '---\ntitle: Ganz vorne\nposition: -5\n---\n\nAls Erstes.\n',
    });
    assert.equal(status, 0, output);
    const list = headings(html);
    assert.equal(list.at(-1), testTitles.at(-1));
    assert.equal(list[0], 'Ganz vorne');
    assert.equal(list.at(-2), 'Nächste Fahrt 2028');
  });

  it('eine versteckte Datei „.entwurf.md“ erscheint nicht auf der Startseite (#84, V1)', () => {
    const { status, output, html } = buildWith({ '.entwurf.md': '---\ntitle: Entwurf\nposition: 5\n---\n\nNoch nicht fertig.\n' });
    assert.equal(status, 0, output);
    assert.deepEqual(headings(html), testTitles);
  });

  it('Absätze, Links, fett, kursiv und Aufzählungen wirken; HTML und Skripte im Text nicht (S18)', () => {
    const text = [
      'Erster Absatz mit **fettem Datum** und *kursivem Wort*.',
      '',
      'Zweiter Absatz mit [Link](https://example.org/fahrt).',
      '',
      '- Punkt eins',
      '- Punkt zwei',
      '',
      '<script>window.angriff = 1</script>',
      '',
      'Bild <img src="https://example.org/x.png" onerror="alert(1)"> und [Falle](javascript:alert(1)).',
      '',
      '![Foto](https://example.org/foto.jpg)',
    ].join('\n');
    const { status, output, html } = buildWith({
      'gestaltung.md': `---\ntitle: Gestaltung\nposition: 50\n---\n\n${text}\n`,
    });
    assert.equal(status, 0, output);
    const section = html.slice(html.indexOf('>Gestaltung</h2>'), html.indexOf(`>${testTitles.at(-1)}</h2>`));
    assert.match(section, /<p>Erster Absatz mit <strong>fettem Datum<\/strong> und <em>kursivem Wort<\/em>\.<\/p>/);
    assert.match(section, /<a href="https:\/\/example\.org\/fahrt">Link<\/a>/);
    assert.match(section, /<ul>\s*<li>Punkt eins<\/li>\s*<li>Punkt zwei<\/li>\s*<\/ul>/);
    // Höchstens als Text: kein echtes Element, kein Ereignis-Attribut, kein javascript:-Link, kein Bild von fremdem Server.
    assert.doesNotMatch(section, /<script|<img|<iframe/i);
    assert.doesNotMatch(section, /href="javascript:/i);
    // Das Bild erscheint nur als sein Beschreibungstext; als Text sichtbares „src=…“ lädt nichts.
    assert.match(section, /<p>Foto<\/p>/);
    assert.match(section, /&lt;script&gt;/);
  });

  it('andere Markdown-Gestaltung erscheint als einfacher Text, Bingo bleibt zuletzt (unabhängige Prüfung, Befund 1)', () => {
    const extras = [
      '## Zwischentitel',
      '',
      '```',
      '<b>Code</b>',
      '```',
      '',
      '| a | b |',
      '|---|---|',
      '| 1 | 2 |',
      '',
      '- [x] erledigt',
      '',
      '~~weg~~ und `klein`',
      '',
      '> Zitat',
      '',
      '---',
      '',
      'Fuß[^1] und www.example.org',
      '',
      '[^1]: Notiz',
    ].join('\n');
    const { status, output, html } = buildWith({
      'extras.md': `---\ntitle: Extras\nposition: 60\n---\n\n${extras}\n`,
      'bingo.md': '---\ntitle: Spiel\nposition: 1000\n---\n\nText[^2]\n\n[^2]: Fußnote\n',
    });
    assert.equal(status, 0, output);
    assert.deepEqual(headings(html), [testTitles[0], testTitles[1], 'Extras', 'Spiel']);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    assert.doesNotMatch(main, /<h[3-6]|<pre|<code|<table|<input|<del|<blockquote|<hr|data-footnote|Footnotes/);
    assert.match(main, /<strong>Zwischentitel<\/strong>/);
    assert.match(main, /&lt;b&gt;Code&lt;\/b&gt;/);
    // Adressen ohne Klammern werden weiter automatisch zu Links.
    assert.match(main, /<a href="http:\/\/www\.example\.org">www\.example\.org<\/a>/);
  });

  // #45, Punkt 1: Die Regel für Link-Verweise in src/lib/plain-markdown.ts hatte keinen Test.
  it('ein Link-Verweis wie „[Text][1]“ mit „[1]: javascript:…“ wird kein gefährlicher Link; sichere Verweise wirken', () => {
    const text = ['Erst [Falle][1], dann [Ziel][2].', '', '[1]: javascript:alert(1)', '[2]: https://example.org/ziel'].join('\n');
    const { status, output, html } = buildWith({ 'verweise.md': `---\ntitle: Verweise\nposition: 50\n---\n\n${text}\n` });
    assert.equal(status, 0, output);
    const section = html.slice(html.indexOf('>Verweise</h2>'), html.indexOf(`>${testTitles.at(-1)}</h2>`));
    assert.doesNotMatch(section, /javascript:/i);
    assert.match(section, /<a href="https:\/\/example\.org\/ziel">Ziel<\/a>/);
    assert.match(section, /Falle/);
  });

  // #45, Punkt 2: Der Bearbeitungsbereich setzt Wörter, die YAML als „leer“ oder Ja/Nein liest, in Anführungszeichen.
  it('Überschriften wie „Null“, „True“ oder „no“ aus dem Bearbeitungsbereich erscheinen als Text', () => {
    const titles = ['Null', 'True', 'no'];
    const files = Object.fromEntries(
      titles.map((title, index) => [`wort-${index}.md`, writeSectionFile({ title, position: 50 + index, body: 'Ein Satz.' })]),
    );
    const { status, output, html } = buildWith(files);
    assert.equal(status, 0, output);
    assert.deepEqual(headings(html).slice(2, 5), titles);
  });
});

// #129, Szenarien vom 30.12.2026: Den Knopf setzt die Seite selbst, deshalb kann ihn in /redaktion niemand löschen.
describe('Knopf „Zum Pisten-Bingo“ (#129)', () => {
  const bingoButton = '<a class="button" href="https://bingo.scpisteundprosecco.de">Zum Pisten-Bingo</a>';
  /** Baut die Startseite mit einem Text für Pisten-Bingo, gespeichert wie aus /redaktion, und liefert dessen Abschnitt. */
  const bingoSection = (body: string, files: Record<string, string> = {}) => {
    const { status, output, html } = buildWith({ ...files, 'bingo.md': writeSectionFile({ title: 'Spiel', position: 1000, body }) });
    assert.equal(status, 0, output);
    const start = html.indexOf('id="bingo"');
    return { html, section: html.slice(start, html.indexOf('</section>', start)) };
  };

  it('S2, S4: Der Knopf steht unter dem geänderten Text, auch wenn nur ein Satz übrig ist, und nur einmal auf der Seite', () => {
    const { html, section } = bingoSection('Nur noch ein Satz.');
    assert.ok(section.includes(bingoButton), section);
    assert.ok(section.indexOf(bingoButton) > section.indexOf('Nur noch ein Satz.'), 'unter dem Text');
    assert.equal(html.split('class="button"').length - 1, 1);
  });

  it('S5: Ein Link allein in einer Zeile bleibt in jedem Abschnitt ein Textlink', () => {
    const link = '[Mehr dazu](https://example.org/mehr)';
    const { html, section } = bingoSection(`Ein Satz.\n\n${link}`, { 'eigener.md': sectionFile('Eigener', 50, `Ein Satz.\n\n${link}`) });
    assert.equal(html.split('<p><a href="https://example.org/mehr">Mehr dazu</a></p>').length - 1, 2);
    assert.ok(section.indexOf(bingoButton) > section.indexOf('Mehr dazu'), 'Knopf unter dem eigenen Link');
    assert.equal(html.split('class="button"').length - 1, 1);
  });
});

// #92, Szenarien vom 21.12.2026: „Leer“ heißt, dass nach dem Bau weder Text noch Bild zu sehen wäre.
describe('Ein Abschnitt, auf dem nichts zu sehen wäre, geht nicht online (#92)', () => {
  const rejected = (text: string) => {
    const { status, output } = buildWith({ 'test.md': sectionFile('Nur Überschrift', 5, text) });
    assert.notEqual(status, 0, 'Der Bau hätte abbrechen müssen.');
    assert.match(output, /Der Text fehlt im Abschnitt \S*test\.md\. Bitte unter der Überschrift Text ergänzen\./);
  };
  /** Der Abschnitt „Test“ aus dem fertigen HTML, der als erster auf der Seite steht. */
  const built = (files: Record<string, string | Uint8Array>) => {
    const { status, output, html } = buildWith(files);
    assert.equal(status, 0, output);
    return html.slice(html.indexOf('>Test</h2>'), html.indexOf(`>${testTitles[0]}</h2>`));
  };

  for (const line of ['***', '---', '___']) {
    it(`S1: nur die Trennlinie „${line}“ als Text: Der Bau bricht ab und nennt die Datei`, () => rejected(line));
  }

  it('S2: nur ein Bild von einem fremden Server ohne Beschreibung: Der Bau bricht mit derselben Meldung ab', () => {
    rejected('![](https://example.org/x.jpg)');
  });

  it('S2: nur Links ohne Linktext, mit sicherer und mit unsicherer Adresse: Der Bau bricht mit derselben Meldung ab', () => {
    rejected('[](https://example.org/x.jpg)\n\n[](javascript:alert(1))');
  });

  it('S3: Trennlinie und darunter Text: Der Bau klappt und zeigt den Text ohne Trennlinie', () => {
    const section = built({ 'test.md': sectionFile('Test', 5, '***\n\nHallo zusammen') });
    assert.match(section, /<p>Hallo zusammen<\/p>/);
    assert.doesNotMatch(section, /<hr/);
  });

  it('S4: nur ein Bild aus dem Bilder-Ordner: Der Bau klappt und zeigt das Bild', () => {
    const section = built({ 'test.md': sectionFile('Test', 5, '![](bilder/lift.png)'), 'bilder/lift.png': testPng(160, 90) });
    assert.match(section, /<img [^>]*src="\/_astro\//);
  });
});
