// Automatische Übernahme von Textänderungen aus /redaktion (SPT-02 Teil C, Issue #24). Szenarien aus #9, Kommentar
// „Szenarien (05.12.2026)“: S3–S7, S12, S14. Dass nur Pull Requests aus dem Bearbeitungsbereich zählen: Antwort von
// Sebastian in #24, Kommentar „Frage beim Umsetzen (05.12.2026)“.
// Geprüft wird die Regel gegen ein nachgebautes GitHub und, was in der Datei des Ablaufs steht. Den echten Lauf gibt
// es erst auf GitHub nach dem Übernehmen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { autoMerge, checksRunFromEvent, type ChecksRun } from '../../src/lib/redaktion/auto-merge.ts';
import { GitHubError, REPO, type GitHubApi } from '../../src/lib/redaktion/github.ts';

const SHA = 'a1b2c3';

interface PullFile {
  filename: string;
  status: string;
  previous_filename?: string;
}

interface FakeOptions {
  files?: PullFile[];
  branch?: string;
  draft?: boolean;
  headRepo?: string;
  headSha?: string;
  mergeError?: GitHubError;
}

/** Ein nachgebautes GitHub mit genau einem offenen Pull Request; merkt sich jede Anfrage. */
function fakeGitHub(options: FakeOptions = {}) {
  const branch = options.branch ?? 'redaktion/20270110093000';
  const files = options.files ?? [{ filename: 'src/content/sections/ueber-uns.md', status: 'modified' }];
  const calls: string[] = [];
  const bodies: unknown[] = [];
  let merged = false;
  const pull = {
    number: 31,
    state: 'open',
    draft: options.draft ?? false,
    base: { ref: 'main' },
    head: { ref: branch, sha: options.headSha ?? SHA, repo: { full_name: options.headRepo ?? REPO } },
  };
  type Route = [method: string, path: string, answer: (url: URL) => unknown];
  const routes: Route[] = [
    ['GET', `/repos/${REPO}/pulls`, (url) => (url.searchParams.get('head') === `sebivtt:${branch}` ? [pull] : [])],
    ['GET', `/repos/${REPO}/pulls/31/files`, (url) => {
      const page = Number(url.searchParams.get('page') ?? '1');
      const perPage = Number(url.searchParams.get('per_page') ?? '30');
      return files.slice((page - 1) * perPage, page * perPage);
    }],
    ['PUT', `/repos/${REPO}/pulls/31/merge`, () => {
      if (options.mergeError) throw options.mergeError;
      merged = true;
      return { merged: true };
    }],
    ['POST', `/repos/${REPO}/actions/workflows/veroeffentlichen.yml/dispatches`, () => undefined],
  ];
  const api: GitHubApi = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    calls.push(`${method} ${path}`);
    bodies.push(body);
    const url = new URL(path, 'https://api.github.com');
    const route = routes.find(([routeMethod, routePath]) => routeMethod === method && routePath === url.pathname);
    if (!route) throw new Error(`Nicht nachgebaut: ${method} ${path}`);
    return route[2](url) as T;
  };
  return { api, calls, bodies, isMerged: () => merged, writes: () => calls.filter((call) => !call.startsWith('GET')) };
}

/** Die Prüfungen eines Pull Requests sind fertig; ohne Angaben: grün, Zweig aus dem Bearbeitungsbereich. */
function checksRun(overrides: Partial<ChecksRun> = {}): ChecksRun {
  return {
    conclusion: 'success',
    event: 'pull_request',
    headSha: SHA,
    headBranch: 'redaktion/20270110093000',
    headRepo: REPO,
    workflowPath: '.github/workflows/pruefungen.yml',
    pullRequests: [{ number: 31, base: 'main' }],
    ...overrides,
  };
}

const sectionFile = (name: string, status = 'modified'): PullFile => ({ filename: `src/content/sections/${name}`, status });

describe('Textänderungen aus /redaktion gehen ohne Zutun online (S3–S7)', () => {
  it('S3: Annas geänderter Text von „Über uns“ wird nach grünen Prüfungen übernommen und veröffentlicht', async () => {
    const github = fakeGitHub();
    const result = await autoMerge(github.api, checksRun());
    assert.deepEqual(result, { status: 'merged', number: 31 });
    assert.deepEqual(github.writes(), [
      `PUT /repos/${REPO}/pulls/31/merge`,
      `POST /repos/${REPO}/actions/workflows/veroeffentlichen.yml/dispatches`,
    ]);
  });

  it('übernimmt genau den geprüften Stand, nicht einen späteren', async () => {
    const github = fakeGitHub();
    await autoMerge(github.api, checksRun());
    const mergeIndex = github.calls.indexOf(`PUT /repos/${REPO}/pulls/31/merge`);
    assert.equal((github.bodies[mergeIndex] as { sha: string }).sha, SHA);
  });

  it('#66, S1: startet danach „Veröffentlichen“ für main, das zuerst prüft', async () => {
    const github = fakeGitHub();
    await autoMerge(github.api, checksRun());
    const dispatchIndex = github.calls.findIndex((call) => call.includes('/dispatches'));
    assert.deepEqual(github.bodies[dispatchIndex], { ref: 'main' });
  });

  it('S4–S6: neuer, verschobener und gelöschter Abschnitt zählen ebenfalls als Texte', async () => {
    const github = fakeGitHub({
      files: [
        sectionFile('naechste-fahrt-2028.md', 'added'),
        sectionFile('gruendungsfahrt.md', 'removed'),
        sectionFile('ueber-uns.md'),
        { filename: 'src/content/sections/fahrt-2028.md', status: 'renamed', previous_filename: 'src/content/sections/fahrt.md' },
      ],
    });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'merged');
  });

  it('S7: auch der geänderte Text von „Pisten-Bingo“ geht online', async () => {
    const github = fakeGitHub({ files: [sectionFile('bingo.md')] });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'merged');
  });

  it('liest bei vielen Dateien alle Seiten der Liste, bevor er übernimmt', async () => {
    const files = Array.from({ length: 150 }, (_, index) => sectionFile(`abschnitt-${index}.md`, 'added'));
    const github = fakeGitHub({ files });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'merged');
    assert.ok(github.calls.some((call) => call.includes('/files?') && call.includes('page=2')));
  });
});

describe('Code, Abläufe und Einstellungen gehen nie automatisch online (S12)', () => {
  const notMerged = async (files: PullFile[]) => {
    const github = fakeGitHub({ files });
    const result = await autoMerge(github.api, checksRun());
    assert.equal(result.status, 'skipped');
    assert.deepEqual(github.writes(), [], 'weder übernommen noch veröffentlicht');
  };

  it('S12: Anna ändert neben dem Text auch Code; der Pull Request wartet auf Sebastian', async () => {
    await notMerged([sectionFile('ueber-uns.md'), { filename: 'src/pages/index.astro', status: 'modified' }]);
  });

  it('S12: auch wenn der Pull Request die Regel für die automatische Übernahme selbst ändert', async () => {
    await notMerged([sectionFile('ueber-uns.md'), { filename: '.github/workflows/automatisch-uebernehmen.yml', status: 'modified' }]);
    await notMerged([{ filename: 'src/lib/redaktion/auto-merge.ts', status: 'modified' }]);
  });

  it('S12: Impressum, Datenschutz und Dateien in Unterordnern der Abschnitte zählen nicht als Texte', async () => {
    await notMerged([{ filename: 'src/pages/impressum.astro', status: 'modified' }]);
    await notMerged([sectionFile('bilder/logo.md', 'added')]);
    await notMerged([sectionFile('ueber-uns.astro', 'added')]);
  });

  it('S12: eine Datei, die von außerhalb in den Ordner der Abschnitte verschoben wird, zählt nicht als Text', async () => {
    await notMerged([{ filename: 'src/content/sections/x.md', status: 'renamed', previous_filename: 'CLAUDE.md' }]);
  });

  it('S12: Code auf der zweiten Seite der Dateiliste wird nicht übersehen', async () => {
    const files = [...Array.from({ length: 120 }, (_, index) => sectionFile(`abschnitt-${index}.md`, 'added'))];
    files.push({ filename: 'src/worker.ts', status: 'modified' });
    await notMerged(files);
  });
});

// Issue #32 (Teil A von #25), Szenario S14 aus #25, Kommentar „Szenarien (05.12.2026)“: Bilder im Bilder-Ordner der
// Abschnitte zählen als Texte, andere Dateiarten und andere Ordner nicht.
describe('Vorschläge mit Bildern gehen ebenso ohne Zutun online (S14 aus #25)', () => {
  it('S14: Texte und Bilder (JPEG, PNG, WebP) im Bilder-Ordner werden übernommen', async () => {
    const github = fakeGitHub({
      files: [
        sectionFile('gruendungsfahrt.md'),
        sectionFile('bilder/panorama.jpg', 'added'),
        sectionFile('bilder/huette.jpeg', 'added'),
        sectionFile('bilder/skizze.png', 'added'),
        sectionFile('bilder/abfahrt.webp', 'added'),
        sectionFile('bilder/IMG_0001.JPG', 'added'),
        sectionFile('bilder/alt.jpg', 'removed'),
        { filename: 'src/content/sections/bilder/neu.png', status: 'renamed', previous_filename: 'src/content/sections/bilder/alt.png' },
      ],
    });
    assert.deepEqual(await autoMerge(github.api, checksRun()), { status: 'merged', number: 31 });
  });

  it('S14: auch ein Vorschlag, der nur ein Bild ändert, wird übernommen', async () => {
    const github = fakeGitHub({ files: [sectionFile('bilder/panorama.jpg')] });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'merged');
  });
});

describe('Andere Dateiarten und andere Ordner warten weiter auf Sebastian (S14 aus #25)', () => {
  const notMerged = async (files: PullFile[]) => {
    const github = fakeGitHub({ files: [sectionFile('ueber-uns.md'), ...files] });
    const result = await autoMerge(github.api, checksRun());
    assert.equal(result.status, 'skipped', JSON.stringify(files));
    assert.deepEqual(github.writes(), [], 'weder übernommen noch veröffentlicht');
  };

  it('S14: andere Dateiarten im Bilder-Ordner', async () => {
    for (const name of ['bilder/film.mp4', 'bilder/logo.svg', 'bilder/animation.gif', 'bilder/foto.heic', 'bilder/seite.html', 'bilder/panorama.jpg.js', 'bilder/.png']) {
      await notMerged([sectionFile(name, 'added')]);
    }
  });

  it('S14: Bilder in anderen Ordnern', async () => {
    await notMerged([{ filename: 'public/panorama.jpg', status: 'added' }]);
    await notMerged([sectionFile('panorama.jpg', 'added')]);
    await notMerged([sectionFile('bilder/unter/panorama.jpg', 'added')]);
    await notMerged([sectionFile('andere/panorama.jpg', 'added')]);
    await notMerged([{ filename: 'src/content/bilder/panorama.jpg', status: 'added' }]);
  });

  it('S14: eine Datei, die von außerhalb in den Bilder-Ordner verschoben wird', async () => {
    await notMerged([{ filename: 'src/content/sections/bilder/x.png', status: 'renamed', previous_filename: 'public/x.png' }]);
  });
});

// Issue #35 (Teil B von #8), Szenarien S5 und S6 aus #8: Die Anmeldung zur Fahrt öffnen und schließen geht wie reine
// Texte nach grünen Prüfungen von selbst online. Zählt nur genau die Datei mit ihren Einstellungen.
describe('Die Anmeldung öffnen und schließen geht ebenso ohne Zutun online (#35, S5, S6)', () => {
  const registrationFile = (status = 'modified'): PullFile => ({ filename: 'src/content/registration.json', status });

  it('S5, S6: Dirks Vorschlag ändert nur die Anmeldung und wird übernommen und veröffentlicht', async () => {
    const github = fakeGitHub({ files: [registrationFile()] });
    assert.deepEqual(await autoMerge(github.api, checksRun()), { status: 'merged', number: 31 });
    assert.ok(github.writes().some((call) => call.endsWith('/dispatches')));
  });

  it('S5: Anmeldung, neuer Abschnitt der Fahrt und ein Bild zusammen werden übernommen', async () => {
    const github = fakeGitHub({ files: [registrationFile(), sectionFile('fahrt-2028.md', 'added'), sectionFile('bilder/panorama.jpg', 'added')] });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'merged');
  });

  it('andere Dateien neben den Abschnitten warten weiter auf Sebastian', async () => {
    for (const files of [
      [{ filename: 'src/content/andere.json', status: 'added' }],
      [{ filename: 'src/content.config.ts', status: 'modified' }],
      [sectionFile('registration.json', 'added')],
      [{ filename: 'registration.json', status: 'added' }],
      [{ filename: 'src/content/registration.json.bak', status: 'added' }],
      [{ filename: 'src/content/registration.json', status: 'renamed', previous_filename: 'src/lib/registration/settings.ts' }],
    ]) {
      const github = fakeGitHub({ files: [registrationFile(), ...files] });
      assert.equal((await autoMerge(github.api, checksRun())).status, 'skipped', JSON.stringify(files));
      assert.deepEqual(github.writes(), []);
    }
  });
});

describe('Nur fertige, grüne Pull Requests aus dem Bearbeitungsbereich', () => {
  it('S14: fällt eine Prüfung durch, geht nichts online und der Pull Request bleibt offen', async () => {
    const github = fakeGitHub();
    const result = await autoMerge(github.api, checksRun({ conclusion: 'failure' }));
    assert.equal(result.status, 'skipped');
    assert.deepEqual(github.calls, [], 'GitHub wird gar nicht erst gefragt');
    assert.equal(github.isMerged(), false);
  });

  it('S14: auch abgebrochene Prüfungen zählen nicht als grün', async () => {
    for (const conclusion of ['cancelled', 'timed_out', 'skipped', null]) {
      const github = fakeGitHub();
      assert.equal((await autoMerge(github.api, checksRun({ conclusion }))).status, 'skipped', String(conclusion));
      assert.deepEqual(github.writes(), []);
    }
  });

  it('übernimmt keine Pull Requests außerhalb des Bearbeitungsbereichs, auch nicht reine Texte der KI', async () => {
    const github = fakeGitHub({ branch: 'claude/inhalte-ueber-uns' });
    const result = await autoMerge(github.api, checksRun({ headBranch: 'claude/inhalte-ueber-uns' }));
    assert.equal(result.status, 'skipped');
    assert.deepEqual(github.writes(), []);
  });

  it('übernimmt keine Entwürfe', async () => {
    const github = fakeGitHub({ draft: true });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'skipped');
    assert.deepEqual(github.writes(), []);
  });

  it('übernimmt nichts aus fremden Kopien des Repos', async () => {
    const github = fakeGitHub({ headRepo: 'carla/scpp-homepage' });
    assert.equal((await autoMerge(github.api, checksRun({ headRepo: 'carla/scpp-homepage' }))).status, 'skipped');
    assert.deepEqual(github.writes(), []);
  });

  // Zwei Sicherungen gegen fremde Kopien, jede für sich geprüft (#82): Fällt eine weg, wird genau ein Test rot.
  it('lehnt Prüfungen aus einer fremden Kopie ab, ohne GitHub zu fragen, auch wenn es den Pull Request fände', async () => {
    const github = fakeGitHub();
    assert.equal((await autoMerge(github.api, checksRun({ headRepo: 'carla/scpp-homepage' }))).status, 'skipped');
    assert.deepEqual(github.calls, []);
  });

  it('übernimmt keinen Pull Request aus einer fremden Kopie, auch wenn die Prüfungen dieses Repo nennen', async () => {
    const github = fakeGitHub({ headRepo: 'carla/scpp-homepage' });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'skipped');
    assert.deepEqual(github.writes(), []);
  });

  it('übernimmt nicht nach einem gleichnamigen Ablauf aus einer anderen Datei (unabhängige Prüfung, Befund 1)', async () => {
    const github = fakeGitHub();
    const result = await autoMerge(github.api, checksRun({ workflowPath: '.github/workflows/immer-gruen.yml' }));
    assert.equal(result.status, 'skipped');
    assert.deepEqual(github.calls, []);
  });

  it('übernimmt nicht, wenn die Prüfungen für einen Pull Request auf einen anderen Zweig liefen (Befund 1)', async () => {
    for (const pullRequests of [
      [{ number: 99, base: 'evil' }],
      [{ number: 31, base: 'main' }, { number: 99, base: 'evil' }],
      [],
    ]) {
      const github = fakeGitHub();
      assert.equal((await autoMerge(github.api, checksRun({ pullRequests }))).status, 'skipped', JSON.stringify(pullRequests));
      assert.deepEqual(github.writes(), []);
    }
  });

  it('nach den Prüfungen von main selbst passiert nichts', async () => {
    const github = fakeGitHub();
    assert.equal((await autoMerge(github.api, checksRun({ event: 'push', headBranch: 'main' }))).status, 'skipped');
    assert.deepEqual(github.calls, []);
  });

  it('hat Anna nach den Prüfungen noch einmal gespeichert, entscheidet erst der Lauf für den neuen Stand', async () => {
    const github = fakeGitHub({ headSha: 'neuer-stand' });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'skipped');
    assert.deepEqual(github.writes(), []);
  });

  it('lehnt GitHub ab, weil der Zweig inzwischen weiter ist, wird nichts veröffentlicht und kein Fehler gemeldet', async () => {
    const github = fakeGitHub({ mergeError: new GitHubError(409, 'Head branch was modified') });
    assert.equal((await autoMerge(github.api, checksRun())).status, 'skipped');
    assert.ok(!github.calls.some((call) => call.includes('/dispatches')));
  });

  it('lehnt GitHub aus anderem Grund ab (z. B. Zweigschutz), endet der Lauf rot und es wird nichts veröffentlicht', async () => {
    const github = fakeGitHub({ mergeError: new GitHubError(405, 'Required status check "pruefen" is expected') });
    await assert.rejects(autoMerge(github.api, checksRun()), (error) => error instanceof GitHubError && error.status === 405);
    assert.ok(!github.calls.some((call) => call.includes('/dispatches')));
  });
});

const root = new URL('../../', import.meta.url);
/** Datei ohne reine Kommentarzeilen, damit Erklärungen nicht mitzählen. */
const workflow = (name: string) =>
  readFileSync(new URL(`.github/workflows/${name}`, root), 'utf8')
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');

describe('Ablauf „Automatisch übernehmen“ auf GitHub', () => {
  const autoWorkflow = () => workflow('automatisch-uebernehmen.yml');

  it('startet, wenn die Prüfungen eines Pull Requests fertig sind, und nur dann', () => {
    assert.match(autoWorkflow(), /^on:\s*\n\s+workflow_run:\s*\n\s+workflows: \[Prüfungen\]\s*\n\s+types: \[completed\]/m);
    assert.doesNotMatch(autoWorkflow(), /pull_request_target|^\s+pull_request:/m);
    assert.ok(autoWorkflow().includes("github.event.workflow_run.event == 'pull_request'"));
  });

  it('S12: führt nur die Regel aus main aus, nie Code aus dem Pull Request', () => {
    // workflow_run nimmt die Ablauf-Datei immer aus main; ausgecheckt wird ebenfalls main.
    assert.doesNotMatch(autoWorkflow(), /ref:|head_sha|head_branch/);
    assert.ok(autoWorkflow().includes('persist-credentials: false'));
    assert.ok(autoWorkflow().includes('node scripts/auto-merge.ts'));
    assert.doesNotMatch(autoWorkflow(), /npm (ci|install)/, 'lädt keine Pakete');
  });

  it('bekommt keine Schlüssel für Cloudflare und keine Angaben fürs Impressum', () => {
    assert.doesNotMatch(autoWorkflow(), /environment:|secrets\.|IMPRINT_/);
  });

  it('darf übernehmen und „Veröffentlichen“ starten, sonst nichts', () => {
    assert.match(autoWorkflow(), /permissions:\s*\n\s+contents: write\s*\n\s+pull-requests: write\s*\n\s+actions: write\s*\n/);
  });

  it('verwirft keinen wartenden Lauf (unabhängige Prüfung, Befund 2)', () => {
    // GitHub hält je Warteschlange nur einen wartenden Lauf und bricht ältere ab; die Übernahme ist über den geprüften
    // Stand ohnehin gegen Wettläufe geschützt.
    assert.doesNotMatch(autoWorkflow(), /concurrency:/);
  });

  // #45, Punkt 6: Vorher prüfte der Test nur, dass zwei Wörter in scripts/auto-merge.ts stehen.
  it('gibt die Datei des Prüflaufs und seine Pull Requests an die Regel weiter (Befund 1)', () => {
    // Ausschnitt aus dem Ereignis, wie GitHub es dem Ablauf mitgibt; Felder, die die Regel nicht braucht, fallen weg.
    const event = {
      action: 'completed',
      workflow_run: {
        name: 'Prüfungen',
        conclusion: 'success',
        event: 'pull_request',
        head_sha: SHA,
        head_branch: 'redaktion/20270110093000',
        head_repository: { full_name: REPO, private: false },
        path: '.github/workflows/pruefungen.yml',
        pull_requests: [{ number: 31, head: { ref: 'redaktion/20270110093000' }, base: { ref: 'main', sha: 'f0e1d2' } }],
      },
    };
    assert.deepEqual(checksRunFromEvent(event), checksRun());
    assert.equal(checksRunFromEvent({ workflow_run: { ...event.workflow_run, head_repository: null } }).headRepo, undefined);
  });

  it('#66, S1: „Veröffentlichen“ lässt sich vom Ablauf starten; wie es dann prüft, steht in betrieb.test.ts', () => {
    assert.match(workflow('veroeffentlichen.yml'), /^on:[\s\S]*?^\s+workflow_dispatch:/m);
  });
});
