// Änderungen aus /redaktion lassen die Prüfungen grün (Issue #41, Kommentar „Szenarien (07.12.2026)“, S1–S7).
// S1–S5: Der Job „inhalte-frei“ in pruefungen.yml ändert die echten Abschnitte wie das jeweilige Szenario
// (tests/support/content-scenarios.ts) und lässt danach Bau, Tests und Rauchtests laufen; bleibt alles grün, schreibt
// kein Test den Inhalt fest. Hier wird geprüft, dass die Änderungen tun, was die Szenarien sagen, und dass der Job sie
// ausführt. S6, S7: Die Paketprüfung hält nur Pull Requests auf, die mehr als Abschnitte ändern; dazu täglich auf main.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { parseSectionFile } from '../../src/lib/redaktion/section-file.ts';
import { sectionImageNames } from '../../src/lib/section-images.ts';
import { orderSections } from '../../src/lib/sections.ts';
import { applyContentScenario, SCENARIOS } from '../support/content-scenarios.ts';
import { buildCopy, testSectionFiles, testTitles } from '../support/site-copy.ts';

const root = new URL('../../', import.meta.url);
/** Datei ohne reine Kommentarzeilen, damit Erklärungen nicht mitzählen. */
const workflow = (name: string) =>
  readFileSync(new URL(`.github/workflows/${name}`, root), 'utf8')
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');

const folders: string[] = [];
after(() => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
});

/** Ein Ordner mit den erfundenen Abschnitten, wie `src/content/sections`, daneben die Einstellungen der Anmeldung. */
function sectionsFolder(registration: object = { open: false }) {
  const content = mkdtempSync(join(tmpdir(), 'scpp-szenario-'));
  folders.push(content);
  const dir = join(content, 'sections');
  for (const [name, data] of Object.entries(testSectionFiles())) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), data);
  }
  writeFileSync(join(content, 'registration.json'), JSON.stringify(registration));
  return dir;
}

/** Die Abschnitte im Ordner in der Reihenfolge der Startseite. */
function sectionsIn(dir: string) {
  const entries = readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const section = parseSectionFile(readFileSync(join(dir, name), 'utf8'));
      return { id: name.slice(0, -3), body: section.body, data: section };
    });
  return orderSections(entries);
}

const titlesIn = (dir: string) => sectionsIn(dir).map((section) => section.data.title);
const imagesIn = (dir: string) => readdirSync(join(dir, 'bilder')).sort();

/** Alle Dateien des Ordners mit Inhalt, um zu sehen, was ein Szenario geändert hat. */
function snapshot(dir: string) {
  const files: Record<string, string> = {};
  for (const name of readdirSync(dir, { recursive: true }) as string[]) {
    if (name.includes('.')) files[name] = readFileSync(join(dir, name)).toString('base64');
  }
  return files;
}

describe('S1–S5: die Änderungen aus /redaktion, wie der Job „inhalte-frei“ sie macht', () => {
  it('S1: ändert ein einziges Wort im Text des ersten Abschnitts, sonst nichts', () => {
    const dir = sectionsFolder();
    const before = sectionsIn(dir);
    const files = snapshot(dir);
    applyContentScenario('S1', dir);
    const after = sectionsIn(dir);
    assert.deepEqual(titlesIn(dir), testTitles);
    const [wordsBefore, wordsAfter] = [before[0].body.split(/\s+/), after[0].body.split(/\s+/)];
    assert.equal(wordsAfter.length, wordsBefore.length);
    assert.equal(wordsAfter.filter((word, index) => word !== wordsBefore[index]).length, 1);
    const now = snapshot(dir);
    const changed = Object.keys(now).filter((name) => now[name] !== files[name]);
    assert.deepEqual(changed, ['willkommen.md']);
  });

  it('S2: legt „Nächste Fahrt 2028“ mit Termin, Kosten und Mail-Adresse vor Pisten-Bingo an', () => {
    const dir = sectionsFolder();
    applyContentScenario('S2', dir);
    assert.deepEqual(titlesIn(dir), [testTitles[0], testTitles[1], 'Nächste Fahrt 2028', testTitles[2]]);
    const added = sectionsIn(dir)[2].body;
    assert.match(added, /Januar 2028/);
    assert.match(added, /Euro/);
    assert.match(added, /mailto:anna@example\.org/);
  });

  // Auch Pisten-Bingo, damit kein Test dessen Überschrift festschreiben kann (Befund 1 der unabhängigen Prüfung).
  it('S3: benennt den ersten Abschnitt in „Wer wir sind“ um und Pisten-Bingo ebenfalls', () => {
    const dir = sectionsFolder();
    applyContentScenario('S3', dir);
    assert.deepEqual(titlesIn(dir), ['Wer wir sind', testTitles[1], 'Bingo auf der Piste']);
  });

  it('S4: schiebt einen Abschnitt nach oben und löscht einen anderen samt seinen Bildern', () => {
    const dir = sectionsFolder();
    applyContentScenario('S4', dir);
    assert.deepEqual(titlesIn(dir), [testTitles[1], testTitles[2]]);
    // Gelöscht wird nie der Abschnitt, an dem die offene Anmeldung hängt; sonst bräche der Bau ab (#34).
    const withRegistration = sectionsFolder({ open: true, trip: 'Testfahrt 2099', deadline: '2099-12-31', section: 'willkommen' });
    applyContentScenario('S4', withRegistration);
    assert.deepEqual(titlesIn(withRegistration), [testTitles[1], testTitles[0], testTitles[2]]);
  });

  it('S5: fügt ein Foto als Datei im Bilder-Ordner und als Zeile im Text ein', () => {
    const dir = sectionsFolder();
    const imagesBefore = imagesIn(dir);
    applyContentScenario('S5', dir);
    const added = imagesIn(dir).filter((name) => !imagesBefore.includes(name));
    assert.equal(added.length, 1);
    assert.ok(sectionsIn(dir).some((section) => sectionImageNames(section.body).includes(added[0])));
  });

  it('nach allen fünf Änderungen lässt sich die Seite bauen, mit dem neuen Foto', () => {
    const dir = sectionsFolder();
    for (const scenario of SCENARIOS) applyContentScenario(scenario, dir);
    const files = Object.fromEntries(
      (readdirSync(dir, { recursive: true }) as string[]).filter((name) => name.includes('.')).map((name) => [name, readFileSync(join(dir, name))]),
    );
    const build = buildCopy(files, {}, { onlyGiven: true });
    try {
      assert.equal(build.status, 0, build.output);
      assert.ok(build.html.includes('Nächste Fahrt 2028'));
      assert.match(build.html, /<img[^>]+alt="Blick vom Gipfel"/);
    } finally {
      build.remove();
    }
  });
});

describe('S1–S5: der Job „inhalte-frei“ in den Prüfungen', () => {
  const checks = () => workflow('pruefungen.yml');
  const job = () => checks().slice(checks().indexOf('  inhalte-frei:'));

  it('läuft je Szenario S1–S5 einmal und bricht bei einem roten nicht die anderen ab', () => {
    assert.ok(checks().includes('  inhalte-frei:'), 'Job „inhalte-frei“ fehlt');
    assert.match(job(), /szenario: \[S1, S2, S3, S4, S5\]/);
    assert.match(job(), /fail-fast: false/);
  });

  it('ändert die echten Abschnitte wie das Szenario und lässt danach Bau, Tests und Rauchtests laufen', () => {
    const steps = job();
    const order = [
      'node tests/support/content-scenarios.ts ${{ matrix.szenario }} src/content/sections',
      'npm run build',
      'npm test',
      'npm run test:e2e',
    ].map((step) => {
      const at = steps.indexOf(step);
      assert.ok(at >= 0, `Schritt „${step}“ fehlt`);
      return at;
    });
    assert.deepEqual([...order].sort((a, b) => a - b), order);
  });

  it('läuft nur bei Pull Requests, die mehr als Abschnitte ändern', () => {
    assert.match(job(), /if: github\.event_name == 'pull_request' && needs\.pruefen\.outputs\.only_sections != 'true'/);
  });

  it('die Prüfungen bauen die Seite auch mit den echten Inhalten, weil die Rauchtests die erfundenen nehmen', () => {
    const main = checks().slice(checks().indexOf('  pruefen:'), checks().indexOf('  inhalte-frei:'));
    assert.ok(main.includes('npm run build'), 'Bau mit den echten Inhalten fehlt');
    assert.ok(main.indexOf('npm run build') < main.indexOf('npm run test:e2e'));
  });
});

/** Ruft das Skript auf, das aus der Liste geänderter Dateien „nur Abschnitte: ja/nein“ macht. */
function onlySections(paths: string[]) {
  const result = spawnSync(process.execPath, [new URL('scripts/only-sections.ts', root).pathname], {
    input: paths.join('\n'),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

describe('S6, S7: Paketprüfung', () => {
  const checks = () => workflow('pruefungen.yml');

  it('S6: Annas Vorschlag ändert nur Abschnitte und Bilder: „nur Abschnitte“', () => {
    assert.equal(onlySections(['src/content/sections/willkommen.md', 'src/content/sections/bilder/bild-2027-01-10-ab12.jpg']), 'only_sections=true');
  });

  it('S6: auch die Anmeldung aus /redaktion zählt als „nur Abschnitte“ (#35)', () => {
    assert.equal(onlySections(['src/content/registration.json']), 'only_sections=true');
    assert.equal(onlySections(['src/content/registration.json', 'src/content/sections/willkommen.md']), 'only_sections=true');
    assert.equal(onlySections(['src/content/registration.json', 'src/lib/registration/settings.ts']), 'only_sections=false');
  });

  it('S7: ein Pull Request mit Texten und Code, nur Code oder ohne Dateien zählt nicht als „nur Abschnitte“', () => {
    assert.equal(onlySections(['src/content/sections/willkommen.md', 'package-lock.json']), 'only_sections=false');
    assert.equal(onlySections(['src/lib/sections.ts']), 'only_sections=false');
    assert.equal(onlySections([]), 'only_sections=false');
  });

  it('S6, S7: die Prüfungen ermitteln das aus allen Änderungen gegenüber dem vorigen Stand und prüfen Pakete nur dann', () => {
    assert.match(checks(), /fetch-depth: 2/);
    assert.ok(checks().includes('git diff --name-only --no-renames HEAD^1 HEAD | node scripts/only-sections.ts >> "$GITHUB_OUTPUT"'));
    assert.match(checks(), /only_sections: \$\{\{ steps\.scope\.outputs\.only_sections \}\}/);
    const audit = checks().slice(checks().indexOf('- name: Sicherheitslücken in Paketen'));
    assert.match(audit, /^- name: Sicherheitslücken in Paketen\s*\n\s+if: steps\.scope\.outputs\.only_sections != 'true'\s*\n\s+run: npm audit --audit-level=low/);
  });

  it('S6: die Paketprüfung läuft zusätzlich täglich auf main, damit eine neue Lücke auffällt', () => {
    const daily = workflow('paketpruefung.yml');
    assert.match(daily, /^on:\s*\n\s+schedule:\s*\n\s+- cron: '[\d*]+ [\d*]+ \* \* \*'/m);
    assert.ok(daily.includes('npm audit --audit-level=low'));
    assert.match(daily, /permissions:\s*\n\s+contents: read/);
  });
});
