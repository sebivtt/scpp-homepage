// Abschnitte der Startseite als eigene Textdateien (SPT-02 Teil A, Issue #22, Szenarien S18 und Bau-Regeln aus den
// Akzeptanzkriterien). Jeder Test baut eine Kopie der Seite mit einer veränderten Abschnitts-Datei, weil genau der
// Bau entscheidet, was online geht. Die echten Inhalte bleiben dabei unberührt.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

const root = join(import.meta.dirname, '..', '..');
const sectionsDir = join('src', 'content', 'sections');
const copies: string[] = [];

/** Kopiert die Seite in einen leeren Ordner, legt dort die angegebenen Abschnitts-Dateien ab und baut sie. */
function buildWith(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'scpp-abschnitte-'));
  copies.push(dir);
  for (const entry of ['src', 'public', 'astro.config.mjs', 'tsconfig.json', 'package.json']) {
    if (existsSync(join(root, entry))) cpSync(join(root, entry), join(dir, entry), { recursive: true });
  }
  // Pakete einzeln verlinken statt des ganzen Ordners: So legt Astro seinen Zwischenspeicher (node_modules/.astro)
  // in der Kopie an und nicht im echten Checkout (unabhängige Prüfung zu #22).
  mkdirSync(join(dir, 'node_modules'));
  for (const name of readdirSync(join(root, 'node_modules'))) {
    if (name !== '.astro') symlinkSync(join(root, 'node_modules', name), join(dir, 'node_modules', name));
  }
  mkdirSync(join(dir, sectionsDir), { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, sectionsDir, name), content);
  const result = spawnSync(process.execPath, [join(root, 'node_modules', 'astro', 'bin', 'astro.mjs'), 'build'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, IMPRINT_REQUIRED: '' },
  });
  const output = `${result.stdout}\n${result.stderr}`;
  const html = result.status === 0 ? readFileSync(join(dir, 'dist', 'index.html'), 'utf8') : '';
  return { status: result.status, output, html };
}

/** Überschriften der zweiten Ebene in der Reihenfolge, in der sie im fertigen HTML stehen. */
function headings(html: string) {
  return [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1]);
}

after(() => {
  for (const dir of copies) rmSync(dir, { recursive: true, force: true });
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
    assert.equal(list.at(-1), 'Pisten-Bingo');
    assert.equal(list[0], 'Ganz vorne');
    assert.equal(list.at(-2), 'Nächste Fahrt 2028');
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
    const section = html.slice(html.indexOf('>Gestaltung</h2>'), html.indexOf('>Pisten-Bingo</h2>'));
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
      'bingo.md': '---\ntitle: Pisten-Bingo\nposition: 1000\n---\n\nText[^2]\n\n[^2]: Fußnote\n',
    });
    assert.equal(status, 0, output);
    assert.deepEqual(headings(html), ['Über uns', 'Gründungsfahrt 2027: Zillertal', 'Extras', 'Pisten-Bingo']);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    assert.doesNotMatch(main, /<h[3-6]|<pre|<code|<table|<input|<del|<blockquote|<hr|data-footnote|Footnotes/);
    assert.match(main, /<strong>Zwischentitel<\/strong>/);
    assert.match(main, /&lt;b&gt;Code&lt;\/b&gt;/);
    // Adressen ohne Klammern werden weiter automatisch zu Links.
    assert.match(main, /<a href="http:\/\/www\.example\.org">www\.example\.org<\/a>/);
  });
});
