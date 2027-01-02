// Regeln für alle Abläufe unter .github/workflows/ (Issue #48): keine Nutzungsdaten an Astro und Cloudflare, und jeder
// Baustein ist über seine feste Kennung festgelegt (CONTRIBUTING.md, Abschnitt 5). Seit #82 außerdem: Kein Auschecken
// lässt den Zugang zu GitHub im Arbeitsordner liegen. Seit #159: Jeder Job hat eine Zeitgrenze.
// Geprüft wird, was in den Dateien steht; die Abläufe selbst laufen nur auf GitHub.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const folder = new URL('../../.github/workflows/', import.meta.url);
const workflows = readdirSync(folder)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({ name, text: readFileSync(new URL(name, folder), 'utf8') }));

/** Die Datei ohne reine Kommentarzeilen, damit Erklärungen nicht mitzählen. */
const withoutComments = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');

/** Der Block „env:“ auf oberster Ebene, der für alle Jobs der Datei gilt; leer, wenn es keinen gibt. */
const topLevelEnv = (text: string) => /^env:\n((?:[ \t]+.*\n?)+)/m.exec(withoutComments(text))?.[1] ?? '';

describe('Abläufe senden keine Nutzungsdaten (#48)', () => {
  // Wer die Pakete installiert oder Astro bzw. Wrangler direkt startet; beide senden sonst Nutzungsdaten.
  const installing = workflows.filter(({ text }) =>
    /\bnpm (ci|install|i)\b|\bnpx (astro|wrangler)\b/.test(withoutComments(text)),
  );

  it('erkennt die Abläufe, die bauen', () => {
    const names = installing.map(({ name }) => name);
    for (const name of ['pruefungen.yml', 'vorschau.yml', 'veroeffentlichen.yml']) assert.ok(names.includes(name), name);
  });

  for (const { name, text } of installing) {
    it(`${name} schaltet die Nutzungsdaten für alle Jobs ab`, () => {
      const env = topLevelEnv(text);
      assert.match(env, /^\s+ASTRO_TELEMETRY_DISABLED: 1$/m, `${name}: ASTRO_TELEMETRY_DISABLED fehlt`);
      assert.match(env, /^\s+WRANGLER_SEND_METRICS: false$/m, `${name}: WRANGLER_SEND_METRICS fehlt`);
    });
  }
});

describe('Bausteine sind über ihre feste Kennung festgelegt (#48)', () => {
  for (const { name, text } of workflows) {
    it(`${name}: jeder Baustein mit Kennung und Versionsnummer als Kommentar`, () => {
      const uses = text.split('\n').filter((line) => /^\s*(-\s+)?uses:/.test(line));
      for (const line of uses) {
        // Abläufe aus diesem Repo selbst (./) werden mit dem geprüften Stand ausgecheckt und brauchen keine Kennung.
        if (/uses:\s+\.\//.test(line)) continue;
        assert.match(line, /uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+\b/, `${name}: ${line.trim()}`);
      }
    });
  }
});

/** Alle Schritte mit `actions/checkout`, jeweils vom Strich davor bis zum nächsten Schritt oder Ende des Jobs. */
function checkoutSteps(text: string) {
  const lines = withoutComments(text).split('\n').filter((line) => line.trim() !== '');
  const indentOf = (line: string) => line.search(/\S/);
  return lines.flatMap((line, index) => {
    if (!/uses:\s*["']?actions\/checkout@/i.test(line)) return [];
    const start = lines.findLastIndex((other, at) => at <= index && /^\s*-\s/.test(other) && (at === index || indentOf(other) < indentOf(line)));
    const length = lines.slice(start + 1).findIndex((other) => indentOf(other) <= indentOf(lines[start]));
    return [lines.slice(start, length < 0 ? undefined : start + 1 + length).join('\n')];
  });
}

describe('Kein Auschecken lässt den Zugang zu GitHub im Arbeitsordner liegen (#82)', () => {
  const KEEPS_NO_ACCESS = /^\s+with:\n(?:.*\n)*?\s+persist-credentials: false\s*(#.*)?$/m;

  it('erkennt jeden Schritt einzeln, auch mit Namen davor, und zählt Kommentare und Nachbarn nicht mit', () => {
    const [bare, named, last] = checkoutSteps(
      [
        '    steps:',
        '      - uses: actions/checkout@abc # v1',
        '        # persist-credentials: false',
        '      - name: Auschecken',
        '        uses: actions/checkout@abc # v1',
        '        with:',
        '          fetch-depth: 2',
        '          persist-credentials: false',
        '      - uses: actions/checkout@abc # v1',
        '  other:',
        '    with:',
        '      persist-credentials: false',
      ].join('\n'),
    );
    assert.doesNotMatch(bare, KEEPS_NO_ACCESS);
    assert.match(named, KEEPS_NO_ACCESS);
    assert.doesNotMatch(last, KEEPS_NO_ACCESS);
  });

  for (const { name, text } of workflows) {
    it(`${name}: jedes Auschecken mit persist-credentials: false`, () => {
      const steps = checkoutSteps(text);
      assert.equal(steps.length, withoutComments(text).split('actions/checkout@').length - 1, 'jedes Auschecken erkannt');
      for (const step of steps) assert.match(step, KEEPS_NO_ACCESS, `${name}:\n${step}`);
    });
  }
});

/** Alle Jobs einer Datei mit Namen und Text, ohne Kommentarzeilen. */
function jobsOf(text: string) {
  const [, jobs = ''] = withoutComments(text).split(/^jobs:.*\n/m);
  return jobs
    .split(/^(?= {2}[^\s#])/m)
    .filter((job) => /^ {2}\S/.test(job))
    .map((job) => ({ job: job.trim().split(':')[0], body: job }));
}

/** Die Zeitgrenze des Jobs selbst in Minuten; die eines einzelnen Schritts (weiter eingerückt) zählt nicht. */
const timeLimit = (body: string) => /^ {4}timeout-minutes: (\d+)\s*(?:#.*)?$/m.exec(body)?.[1];

describe('Kein Job läuft ohne Zeitgrenze (#159)', () => {
  // Die großen Prüfungen laden WebKit herunter, das dauert manchmal lange; Gründe: docs/entscheidungen.md.
  const LARGE_CHECKS = ['pruefungen.yml: pruefen', 'pruefungen.yml: inhalte-frei'];

  it('erkennt jeden Job einzeln und zählt die Grenze eines Schritts oder in einem Kommentar nicht mit', () => {
    const jobs = jobsOf(
      [
        'on:',
        '  push:',
        'jobs:',
        '  first:',
        '    # timeout-minutes: 10',
        '    steps:',
        '      - run: npm ci',
        '        timeout-minutes: 10',
        '',
        '  second: # Erklärung',
        '    timeout-minutes: 10 # Erklärung',
        '    steps:',
      ].join('\n'),
    );
    assert.deepEqual(jobs.map(({ job, body }) => [job, timeLimit(body)]), [['first', undefined], ['second', '10']]);
  });

  for (const { name, text } of workflows) {
    const jobs = jobsOf(text);

    it(`${name}: hat erkennbare Jobs`, () => assert.ok(jobs.length > 0));

    for (const { job, body } of jobs) {
      // Ruft der Job nur einen anderen Ablauf auf, gilt die Grenze der Jobs dort.
      const expected = /^ {4}uses:/m.test(body) ? undefined : LARGE_CHECKS.includes(`${name}: ${job}`) ? '45' : '10';
      it(`${name}: „${job}“ ${expected ? `bricht nach ${expected} Minuten ab` : 'ruft nur einen Ablauf auf und hat keine eigene Grenze'}`, () => {
        assert.equal(timeLimit(body), expected);
      });
    }
  }

  it('die Hilfe erklärt, was nach einem Abbruch an der Grenze zu tun ist', () => {
    const help = readFileSync(new URL('../../docs/betrieb.md', import.meta.url), 'utf8')
      .split('\n')
      .find((line) => line.startsWith('- **Ein Lauf wurde abgebrochen, weil er zu lange gedauert hat'));
    assert.ok(help, 'Punkt in „Wenn etwas schiefgeht“ fehlt');
    for (const part of ['„Actions“', '„Re-run jobs“', '„Re-run all jobs“', '#159']) assert.ok(help.includes(part), part);
  });
});
