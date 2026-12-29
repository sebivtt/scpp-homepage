// Betrieb (NFA-01, Issue #2): Vorschau je Pull Request, Veröffentlichen nach dem Übernehmen in main. Seit #66 startet
// „Automatisch übernehmen“ das Veröffentlichen direkt; Szenarien S1–S7 aus #66, Kommentar „Szenarien (13.12.2026)“.
// Die Abläufe laufen nur auf GitHub mit echten Schlüsseln; hier wird geprüft, was in den Dateien steht.
// Vorbild: sebivtt/bingo, tests/unit/betrieb.test.ts (dort ohne Datenbank-Teile).
// Seit #77 laufen Vorschauen im eigenen Worker `scpp-homepage-vorschau` ohne Schlüssel und ohne Speicher; Szenarien aus
// #77, Kommentar „Szenarien (21.12.2026)“.
// Seit #90 endet der Lauf rot, wenn GitHub nicht sagt, welcher Stand von main der neueste ist; Szenarien S1–S7 aus #90,
// Kommentar „Szenarien (21.12.2026)“. Dieser Schritt wird hier wirklich ausgeführt, mit nachgebautem `git`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

/** Die Datei ohne reine Kommentarzeilen, damit Erklärungen nicht mitzählen. */
const withoutComments = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*(#|\/\/)/.test(line))
    .join('\n');

const preview = () => withoutComments(read('.github/workflows/vorschau.yml'));
const publish = () => withoutComments(read('.github/workflows/veroeffentlichen.yml'));
const checks = () => withoutComments(read('.github/workflows/pruefungen.yml'));
/** Der Stand, den „Veröffentlichen“ baut: nach einem Push der der Prüfungen, nach ausdrücklichem Start der eigene (#66). */
const CHECKED_SHA = '${{ github.event.workflow_run.head_sha || github.sha }}';

/** Stelle von `needle` im Text; schlägt fehl, wenn sie fehlt, damit ein Reihenfolge-Vergleich nicht mit -1 rechnet. */
function positionOf(text: string, needle: string) {
  const position = text.indexOf(needle);
  assert.ok(position >= 0, `„${needle}“ kommt vor`);
  return position;
}

type WranglerConfig = {
  name: string;
  main: string;
  compatibility_date: string;
  workers_dev: boolean;
  preview_urls: boolean;
  routes: { pattern: string; custom_domain?: boolean }[];
  assets: { directory: string; binding: string; not_found_handling: string; run_worker_first: boolean };
  kv_namespaces?: { binding: string; id: string; preview_id?: string }[];
};
/** Die Jobs von „Veröffentlichen“: erst die eigenen Prüfungen, dann das Veröffentlichen (#66). */
const checksJob = () => publish().slice(positionOf(publish(), '  pruefen:'), positionOf(publish(), '  veroeffentlichen:'));
const deployJob = () => publish().slice(positionOf(publish(), '  veroeffentlichen:'));
const wrangler = () => JSON.parse(withoutComments(read('wrangler.jsonc'))) as WranglerConfig;
/** Einstellungen des Workers für Vorschauen (#77); ohne Geheimnisse, ohne Speicher, ohne eigene Adresse. */
const previewWrangler = () => JSON.parse(withoutComments(read('wrangler.vorschau.jsonc'))) as Partial<WranglerConfig> & Record<string, unknown>;
/** Alte Vorschau-Adresse im Worker der echten Seite, die seit #77 nicht mehr antworten darf (S3, S10). */
const OLD_PREVIEW = 'https://pr-75-scpp-homepage.scpisteundprosecco.workers.dev/';

describe('Vorschau je Pull Request', () => {
  it('läuft bei jedem Pull Request', () => {
    assert.match(preview(), /^on:\s*\n\s+pull_request:/m);
  });

  it('nutzt nur die Vorschau-Umgebung, nie die echte', () => {
    assert.ok(preview().includes('environment: preview'));
    assert.ok(!preview().includes('production'));
  });

  it('lädt die Seite nur als Vorschau mit fester Adresse je Pull Request hoch, ohne sie zu veröffentlichen', () => {
    assert.ok(preview().includes('--preview-alias pr-${{ github.event.pull_request.number }}'));
    assert.doesNotMatch(preview(), /wrangler deploy|command: deploy/);
  });

  it('S1, S5, S6: lädt in den eigenen Worker für Vorschauen hoch, nie in den der echten Seite (#77)', () => {
    assert.ok(preview().includes('command: versions upload --config wrangler.vorschau.jsonc --preview-alias'));
    assert.equal(preview().split('versions upload').length - 1, 1, 'genau ein Hochladen');
  });

  it('S1, S9: meldet einen Fehler, wenn die neue Vorschau-Adresse nach dem Hochladen nicht die Seite zeigt (#77)', () => {
    const address = 'https://pr-${{ github.event.pull_request.number }}-scpp-homepage-vorschau.scpisteundprosecco.workers.dev/';
    assert.ok(positionOf(preview(), 'versions upload') < positionOf(preview(), address));
    assert.ok(preview().includes('<title>Ski Club Piste&amp;Prosecco</title>'));
    assert.doesNotMatch(preview(), /-scpp-homepage\.scpisteundprosecco/, 'nicht mehr die alte Adresse');
  });

  it('zeigt nie echte Angaben für das Impressum (S6)', () => {
    assert.doesNotMatch(preview(), /IMPRINT_/);
  });

  it('läuft nicht für Pull Requests aus fremden Kopien des Repos', () => {
    assert.ok(preview().includes('github.event.pull_request.head.repo.full_name == github.repository'));
  });
});

describe('Veröffentlichen nach dem Übernehmen in main', () => {
  it('startet erst, wenn die Prüfungen auf main grün sind', () => {
    assert.match(publish(), /workflow_run:\s*\n\s+workflows: \[Prüfungen\]/);
    assert.ok(publish().includes('branches: [main]'));
    assert.ok(publish().includes("github.event.workflow_run.conclusion == 'success'"));
  });

  it('S2: nach einem von Hand übernommenen Pull Request wird genau einmal veröffentlicht (#66)', () => {
    // Nach einem Push starten die Prüfungen von selbst, danach „Veröffentlichen“ über workflow_run. Die eigenen
    // Prüfungen laufen nur, wenn „Veröffentlichen“ ausdrücklich gestartet wurde; „Prüfungen“ selbst lässt sich nicht
    // mehr von Hand starten und löst damit auch kein zweites Veröffentlichen aus.
    const deploy = deployJob();
    assert.ok(deploy.includes("github.event_name == 'workflow_run' && github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push'"));
    assert.doesNotMatch(publish(), /workflow_run\.event == 'workflow_dispatch'/);
    assert.ok(checksJob().includes("if: github.event_name == 'workflow_dispatch'"));
    assert.doesNotMatch(checks(), /workflow_dispatch:/);
  });

  it('S1, S3: lässt sich ausdrücklich starten (von „Automatisch übernehmen“ oder unter „Actions“) und prüft dann zuerst (#66)', () => {
    assert.match(publish(), /^on:[\s\S]*?^\s+workflow_dispatch:/m);
    // Dieselben Prüfungen wie bei jedem Pull Request, als Teil dieses Laufs.
    assert.match(checks(), /^on:[\s\S]*?^\s+workflow_call:/m);
    assert.ok(checksJob().includes('uses: ./.github/workflows/pruefungen.yml'));
    assert.ok(positionOf(publish(), '  pruefen:') < positionOf(publish(), '  veroeffentlichen:'));
  });

  it('S3: von Hand nur für main, nie für einen anderen Zweig (#66)', () => {
    assert.ok(deployJob().includes("github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'"));
  });

  it('S4: sind die eigenen Prüfungen nicht grün, wird nicht veröffentlicht (#66)', () => {
    assert.match(deployJob(), /needs: pruefen\b/);
    assert.ok(deployJob().includes("needs.pruefen.result == 'success'"));
    assert.ok(deployJob().includes('!cancelled()'), 'nach Push läuft der Job, obwohl die eigenen Prüfungen übersprungen sind');
  });

  it('S6, S7: vergleicht vor dem Veröffentlichen genau den geprüften Stand mit dem neuesten von main (#66)', () => {
    const check = deployJob().slice(positionOf(deployJob(), 'name: Ist das noch der neueste Stand von main?'));
    assert.ok(check.includes(`CHECKED_SHA: ${CHECKED_SHA}`));
  });

  it('baut genau den geprüften Stand: nach einem Push den der Prüfungen, sonst den eigenen (#66)', () => {
    assert.ok(publish().includes(`ref: ${CHECKED_SHA}`));
  });

  it('nutzt die echte Umgebung, nie die Vorschau-Umgebung', () => {
    assert.ok(publish().includes('environment: production'));
    assert.ok(!publish().includes('environment: preview'));
  });

  it('veröffentlicht keinen älteren Stand, wenn main inzwischen weiter ist', () => {
    assert.ok(positionOf(publish(), 'git ls-remote origin refs/heads/main') < positionOf(publish(), 'command: deploy'));
    const guarded = publish().split("steps.current.outputs.latest == 'true'").length - 1;
    assert.ok(guarded >= 3, 'Installieren, Bauen und Veröffentlichen sind an die Prüfung gebunden');
  });

  it('setzt beim Bauen Name, Anschrift und Kontakt aus der Umgebung production ein und verlangt sie (REC-01, S9)', () => {
    const build = publish().slice(positionOf(publish(), 'name: Seite bauen'), positionOf(publish(), 'name: Seite veröffentlichen'));
    for (const variable of ['IMPRINT_NAME', 'IMPRINT_ADDRESS', 'IMPRINT_EMAIL']) {
      assert.ok(build.includes(`${variable}: ${'${{'} vars.${variable} }}`), variable);
    }
    assert.ok(build.includes("IMPRINT_REQUIRED: 'true'"));
  });

  it('gibt die Liste der Mitpflegenden aus der Umgebung production an das Programm bei Cloudflare, auch wenn sie leer ist (#43, S5)', () => {
    const deploy = publish().slice(positionOf(publish(), 'name: Seite veröffentlichen'));
    // Ohne Platzhalter bräche wrangler-action bei leerer Liste ab; „-“ ist kein GitHub-Name und zählt nicht.
    assert.ok(deploy.includes(`REDAKTION_EDITORS: ${'${{'} vars.REDAKTION_EDITORS || '-' }}`));
    assert.match(deploy, /vars: \|?\s*REDAKTION_EDITORS/);
    assert.doesNotMatch(preview(), /REDAKTION_EDITORS/);
  });

  it('veröffentlicht nie zwei Fassungen gleichzeitig', () => {
    assert.match(publish(), /concurrency:\s*\n\s+group: production\s*\n\s+cancel-in-progress: false/);
  });

  it('S3, S10: prüft nach dem Veröffentlichen, dass die alte Vorschau-Adresse pr-75 nicht mehr die Seite zeigt (#77)', () => {
    const check = deployJob().slice(positionOf(deployJob(), 'name: Alte Vorschau-Adresse abgeschaltet?'));
    assert.ok(positionOf(deployJob(), 'command: deploy') < positionOf(deployJob(), 'name: Alte Vorschau-Adresse abgeschaltet?'));
    assert.ok(check.includes(`OLD_PREVIEW_URL: ${OLD_PREVIEW}`));
    assert.ok(check.includes("if: steps.current.outputs.latest == 'true'"));
    // Rot, solange die Adresse noch die Seite zeigt (Titel vorhanden), mit Verweis auf die Hilfe.
    assert.ok(check.includes('<title>Ski Club Piste&amp;Prosecco</title>'));
    assert.match(check, /::error::.*docs\/betrieb\.md/);
    assert.match(check, /exit 1/);
    // Grün nur nach einer Antwort ohne die Seite; scheitert die Verbindung, zählt das nicht als abgeschaltet.
    assert.ok(check.includes('if body="$(curl -sS --max-time 20 "$OLD_PREVIEW_URL")"; then'));
    assert.doesNotMatch(check, /curl[^\n]*\|\s*grep/);
  });

  it('S6: die eigenen Prüfungen warten nicht auf eine laufende Veröffentlichung (#66)', () => {
    assert.match(deployJob(), /concurrency:\s*\n\s+group: production/);
    assert.doesNotMatch(publish().slice(0, positionOf(publish(), 'jobs:')), /concurrency:/);
  });
});

/** Die Befehle des Schritts „Ist das noch der neueste Stand von main?“, so wie GitHub sie ausführt. */
function latestCheckScript() {
  const step = deployJob().slice(positionOf(deployJob(), 'name: Ist das noch der neueste Stand von main?'));
  const lines = step.slice(positionOf(step, 'run: |')).split('\n').slice(1);
  const indent = /^ */.exec(lines[0])?.[0] ?? '';
  const end = lines.findIndex((line) => line.trim() !== '' && !line.startsWith(indent));
  return lines.slice(0, end).map((line) => line.slice(indent.length)).join('\n');
}

/** Eine Antwort auf die Abfrage: was `git` ausgibt und ob es mit Fehler endet. */
interface Answer {
  output?: string;
  fails?: boolean;
}

const OWN_SHA = 'a1'.repeat(20);
const NEWER_SHA = 'b2'.repeat(20);
const sha = (value: string): Answer => ({ output: `${value}\trefs/heads/main\n` });
const UNREACHABLE: Answer = { fails: true };

/**
 * Führt den Schritt für den geprüften Stand `OWN_SHA` aus wie GitHub (`bash -e`, ohne `pipefail`). `git` und `sleep`
 * sind nachgebaut: `git` gibt der Reihe nach die `answers`, `sleep` merkt sich nur die Dauer.
 */
function runLatestCheck(answers: Answer[]) {
  const dir = mkdtempSync(join(tmpdir(), 'scpp-neuester-stand-'));
  const file = (name: string) => join(dir, name);
  const readOr = (name: string) => (existsSync(file(name)) ? readFileSync(file(name), 'utf8') : '');
  try {
    answers.forEach(({ output = '', fails = false }, index) => {
      writeFileSync(file(`answer-${index + 1}`), output);
      writeFileSync(file(`status-${index + 1}`), fails ? '128' : '0');
    });
    const git = ['#!/bin/bash', 'echo "$*" >> "$FAKE/calls"', 'n=$(wc -l < "$FAKE/calls" | tr -d " ")', 'cat "$FAKE/answer-$n"', 'exit "$(cat "$FAKE/status-$n")"'];
    writeFileSync(file('git'), `${git.join('\n')}\n`);
    writeFileSync(file('sleep'), '#!/bin/bash\necho "$1" >> "$FAKE/waits"\n');
    for (const name of ['git', 'sleep']) chmodSync(file(name), 0o755);
    writeFileSync(file('step.sh'), latestCheckScript());
    const result = spawnSync('bash', ['-e', file('step.sh')], {
      encoding: 'utf8',
      env: { PATH: `${dir}:${process.env.PATH}`, FAKE: dir, CHECKED_SHA: OWN_SHA, GITHUB_OUTPUT: file('output') },
    });
    const lines = (name: string) => readOr(name).split('\n').filter(Boolean);
    return { status: result.status, log: result.stdout, output: readOr('output').trim(), queries: lines('calls'), waits: lines('waits').map(Number) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('Welcher Stand von main ist der neueste? (#90)', () => {
  const QUERY = 'ls-remote origin refs/heads/main';
  const FAILED = '::error::Nicht veröffentlicht: Konnte bei GitHub nicht feststellen, welcher Stand von main der neueste ist. Die bisherige Seite bleibt online. Bitte den Lauf neu starten (docs/betrieb.md).';

  /** Rot nach genau drei Versuchen, ohne Freigabe zum Bauen und ohne den Hinweis „Übersprungen“. */
  const assertRed = (answers: Answer[]) => {
    const run = runLatestCheck(answers);
    assert.notEqual(run.status, 0, 'der Lauf ist rot');
    assert.deepEqual(run.queries, [QUERY, QUERY, QUERY]);
    assert.doesNotMatch(run.output, /latest=/);
    assert.ok(run.log.includes(FAILED), run.log);
    assert.doesNotMatch(run.log, /Übersprungen/);
    assert.equal(run.waits.length, 2, 'wartet nur zwischen den Versuchen');
    assert.ok(run.waits.every((seconds) => seconds >= 2), 'einige Sekunden Abstand');
    assert.ok(run.waits.reduce((sum, seconds) => sum + seconds, 0) <= 30, 'höchstens etwa eine halbe Minute');
  };

  it('S1: nennt GitHub gleich den geprüften Stand, wird ohne Warten veröffentlicht', () => {
    const run = runLatestCheck([sha(OWN_SHA)]);
    assert.deepEqual([run.status, run.output, run.queries, run.waits], [0, 'latest=true', [QUERY], []]);
  });

  it('S2: scheitern ein oder zwei Versuche und klappt der nächste, wird veröffentlicht', () => {
    for (const failures of [[UNREACHABLE], [UNREACHABLE, UNREACHABLE]]) {
      const run = runLatestCheck([...failures, sha(OWN_SHA)]);
      assert.deepEqual([run.status, run.output, run.queries.length], [0, 'latest=true', failures.length + 1]);
      assert.doesNotMatch(run.log, /::error::/);
    }
  });

  it('S3: ist main sicher weiter, überspringt der Lauf grün und nennt den neueren Stand', () => {
    const run = runLatestCheck([sha(NEWER_SHA)]);
    assert.deepEqual([run.status, run.output, run.queries], [0, 'latest=false', [QUERY]]);
    assert.ok(run.log.includes(`::notice::Übersprungen: main ist inzwischen bei ${NEWER_SHA}; dessen eigener Lauf veröffentlicht.`));
  });

  it('S4: scheitert die Abfrage dreimal, ist der Lauf rot und nichts wird gebaut oder veröffentlicht', () => {
    assertRed([UNREACHABLE, UNREACHABLE, UNREACHABLE]);
    // Eine Antwort aus einer gescheiterten Abfrage zählt nicht, auch wenn sie brauchbar aussieht.
    const failedWithSha = { ...sha(NEWER_SHA), fails: true };
    assertRed([failedWithSha, failedWithSha, failedWithSha]);
    // Nach einem roten Schritt laufen die übrigen nur, wenn sie das ausdrücklich verlangen; keiner tut das.
    const steps = deployJob().slice(positionOf(deployJob(), 'name: Ist das noch der neueste Stand von main?'));
    assert.doesNotMatch(steps, /continue-on-error|always\(\)|failure\(\)|cancelled\(\)/);
  });

  it('S5: eine leere Antwort zählt wie eine gescheiterte Abfrage', () => {
    assertRed([{}, {}, {}]);
  });

  it('S6: eine Antwort ohne vollständige Kennung zählt nicht; danach gilt die erste brauchbare', () => {
    const unusable: Answer[] = [
      sha(OWN_SHA.slice(0, 39)),
      sha(`${OWN_SHA}0`),
      sha('g'.repeat(40)),
      { output: 'Service Unavailable\n' },
    ];
    for (const answer of unusable) assertRed([answer, answer, answer]);
    assert.equal(runLatestCheck([unusable[0], sha(OWN_SHA)]).output, 'latest=true');
    assert.equal(runLatestCheck([unusable[3], sha(NEWER_SHA)]).output, 'latest=false');
  });

  it('S7: die Hilfe erklärt den roten Lauf und wie man ihn neu startet', () => {
    // Ein Neustart führt denselben Schritt noch einmal aus; was dann gilt, zeigen S1 und S3.
    const help = read('docs/betrieb.md').split('\n').find((line) => line.startsWith('- **Veröffentlichen scheitert bei „Ist das noch der neueste Stand von main?“'));
    assert.ok(help, 'Punkt in „Wenn etwas schiefgeht“ fehlt');
    for (const text of ['„Actions“', '„Veröffentlichen“', '„Re-run', '„Run workflow“', '`main`']) assert.ok(help.includes(text), text);
  });
});

describe('Hosting bei Cloudflare', () => {
  it('läuft unter der Hauptadresse und unter www (das umleitet), nie unter bingo', () => {
    assert.deepEqual(wrangler().routes, [
      { pattern: 'scpisteundprosecco.de', custom_domain: true },
      { pattern: 'www.scpisteundprosecco.de', custom_domain: true },
    ]);
  });

  it('S3, S4: ist im Betrieb nur unter der eigenen Adresse erreichbar, ohne Vorschau- und Fassungs-Adressen (#77)', () => {
    assert.equal(wrangler().name, 'scpp-homepage');
    assert.equal(wrangler().workers_dev, false);
    assert.equal(wrangler().preview_urls, false);
  });

  it('/impressum und /datenschutz antworten ohne Umweg über einen Schrägstrich am Ende (Bingo verlinkt darauf, #3)', () => {
    // Cloudflare leitet bei Ordnern (impressum/index.html) /impressum auf /impressum/ um; bei impressum.html nicht.
    assert.match(read('astro.config.mjs'), /build:\s*\{\s*format:\s*'file'/);
  });

  it('liefert die gebaute Seite aus, zeigt bei unbekannten Pfaden die Fehlerseite und prüft vorher auf www', () => {
    assert.equal(wrangler().main, 'src/worker.ts');
    assert.deepEqual(wrangler().assets, {
      directory: './dist',
      binding: 'ASSETS',
      not_found_handling: '404-page',
      run_worker_first: true,
    });
  });

  it('gibt dem Programm den Speicher der Anmeldung zur Fahrt (#34, Schritt F1)', () => {
    // Kennung aus Sebastians Kommentar am Pull Request #40 (07.12.2026); preview_id gilt nur für `wrangler dev`.
    assert.deepEqual(wrangler().kv_namespaces, [{ binding: 'REGISTRATION_STORE', id: '1adbf790fa974310b1c70df0f304b1a7' }]);
  });
});

describe('Worker für Vorschauen (#77)', () => {
  it('S1: heißt scpp-homepage-vorschau und hat Vorschau-Adressen, aber keine Adresse unter workers.dev', () => {
    assert.equal(previewWrangler().name, 'scpp-homepage-vorschau');
    assert.equal(previewWrangler().workers_dev, false);
    assert.equal(previewWrangler().preview_urls, true);
  });

  it('S5, S6: hat keinen Speicher, keine eigene Adresse und keine Einstellungen, die Schlüssel mitbringen', () => {
    const config = previewWrangler();
    for (const key of ['kv_namespaces', 'routes', 'route', 'vars', 'secrets', 'd1_databases', 'r2_buckets', 'services', 'env']) {
      assert.equal(config[key], undefined, key);
    }
  });

  it('S1: baut dasselbe Programm mit denselben Dateien wie die echte Seite, damit die Vorschau zeigt, was online geht', () => {
    assert.equal(previewWrangler().main, wrangler().main);
    assert.equal(previewWrangler().compatibility_date, wrangler().compatibility_date);
    assert.deepEqual(previewWrangler().assets, wrangler().assets);
  });

  it('S9: zeigt die Hilfe bei rotem Lauf auf den Schritt, der den Worker anlegt', () => {
    // Wortlaut von wrangler, wenn der Worker fehlt (Lauf „Vorschau“ zu #101, 23.12.2026).
    assert.match(read('docs/betrieb.md'), /„Vorschau-Adresse prüfen“[^\n]*does not yet exist[^\n]*scpp-homepage-vorschau/);
  });

  it('S5: die Anleitung zum Ausprobieren schickt nicht mehr zur Vorschau, um die Anmeldung abzuschicken', () => {
    assert.doesNotMatch(read('README.md'), /Ausprobieren über die Vorschau-Adresse/);
  });
});
