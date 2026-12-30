// Der Sammeljob „alle-pruefungen“ in pruefungen.yml (Issue #85, Kommentar „Szenarien (21.12.2026)“, S1–S7): Der
// Zweigschutz von main verlangt ihn neben „pruefen“, damit auch ein roter Lauf „Inhalte frei änderbar“ das Übernehmen
// sperrt. GitHub selbst läuft hier nicht: Geprüft werden der Aufbau des Ablaufs und die Regel des Sammeljobs, indem
// sein Befehl mit den Ergebnissen läuft, die GitHub für die anderen Jobs meldet.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const checks = readFileSync(new URL('../../.github/workflows/pruefungen.yml', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => !/^\s*#/.test(line))
  .join('\n');

/** Name und Text jedes Jobs der Datei. */
const jobs = new Map(
  checks
    .slice(checks.indexOf('\njobs:\n') + '\njobs:\n'.length)
    .split(/^(?= {2}[\w-]+:$)/m)
    .map((text) => [text.slice(2, text.indexOf(':')), text]),
);

/** Text des Sammeljobs. */
function collectingJob() {
  const job = jobs.get('alle-pruefungen');
  assert.ok(job, 'Job „alle-pruefungen“ fehlt');
  return job;
}

/** Ob der Sammeljob grün wird, wenn GitHub für „pruefen“ und „inhalte-frei“ diese Ergebnisse meldet. */
function isGreen(pruefen: string, inhalteFrei: string) {
  const command = /^ {8}run: \|\n((?: {10}.*\n?)+)/m.exec(collectingJob())?.[1];
  assert.ok(command, 'Befehl des Sammeljobs fehlt');
  // Wie GitHub: bash, bricht beim ersten Fehler ab.
  const result = spawnSync('bash', ['-e', '-c', command], {
    env: { PATH: process.env.PATH, RESULTS: `${pruefen} ${inhalteFrei}` },
    encoding: 'utf8',
  });
  assert.ok(result.status === 0 || result.stdout.includes('::error::'), `Rot ohne Erklärung: ${result.stderr}`);
  return result.status === 0;
}

describe('„alle-pruefungen“: was der Zweigschutz verlangt (#85)', () => {
  it('S1: sind „pruefen“ und alle Läufe „Inhalte frei änderbar“ grün, ist er grün', () => {
    assert.equal(isGreen('success', 'success'), true);
  });

  it('S2: ist ein Lauf „Inhalte frei änderbar“ rot, ist er rot', () => {
    assert.equal(isGreen('success', 'failure'), false);
  });

  it('S3, S7: ist „inhalte-frei“ übersprungen (Vorschlag aus /redaktion, „Veröffentlichen“), ist er grün', () => {
    assert.equal(isGreen('success', 'skipped'), true);
  });

  it('S4: ist „pruefen“ rot und „inhalte-frei“ deshalb übersprungen, ist er rot', () => {
    assert.equal(isGreen('failure', 'skipped'), false);
  });

  it('S6: ist ein Lauf abgebrochen, ist er rot; ebenso bei einem unbekannten oder fehlenden Ergebnis', () => {
    assert.equal(isGreen('success', 'cancelled'), false);
    assert.equal(isGreen('cancelled', 'skipped'), false);
    assert.equal(isGreen('success', 'etwas-neues'), false);
    assert.equal(isGreen('', ''), false);
  });

  it('S4, S6: läuft immer, denn übersprungen zählte bei GitHub als bestanden', () => {
    assert.match(collectingJob(), /^ {4}if: always\(\)$/m);
  });

  it('S1, S2: wartet auf jeden anderen Job der Prüfungen und wertet alle ihre Ergebnisse', () => {
    const others = [...jobs.keys()].filter((name) => name !== 'alle-pruefungen');
    assert.deepEqual(others, ['pruefen', 'inhalte-frei']);
    assert.ok(collectingJob().includes(`\n    needs: [${others.join(', ')}]\n`), 'needs nennt nicht jeden anderen Job');
    assert.ok(collectingJob().includes("RESULTS: ${{ join(needs.*.result, ' ') }}"));
  });

  it('heißt bei GitHub genau „alle-pruefungen“, wie im Zweigschutz eingetragen', () => {
    assert.doesNotMatch(collectingJob(), /^ {4}(name|strategy):/m);
  });

  it('S5: die Vorschau gehört nicht dazu, sie läuft in einem eigenen Ablauf', () => {
    assert.doesNotMatch(checks, /vorschau/i);
  });
});
