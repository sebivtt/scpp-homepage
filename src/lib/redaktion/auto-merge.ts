/**
 * Automatische Übernahme von Textänderungen aus dem Bearbeitungsbereich (SPT-02 Teil C, Issue #24).
 * Läuft auf GitHub im Ablauf „Automatisch übernehmen“, sobald die Prüfungen eines Pull Requests fertig sind
 * (`.github/workflows/automatisch-uebernehmen.yml`, `scripts/auto-merge.ts`). Übernommen wird nur ein Pull Request
 * aus `/redaktion`, der ausschließlich Abschnitte, ihre Bilder und die Anmeldung zur Fahrt (#35) ändert und für genau
 * diesen Stand grüne Prüfungen hat; alles andere wartet auf Sebastian (S12, S14). Warum so: `docs/entscheidungen.md`,
 * Einträge zu #24, #32 und #35.
 */
import { BRANCH_PREFIX, GitHubError, pathsOutsideSections, REPO, type GitHubApi } from './github.ts';

/** Ein fertiger Lauf der Prüfungen, wie GitHub ihn dem Ablauf „Automatisch übernehmen“ meldet. */
export interface ChecksRun {
  conclusion: string | null;
  event: string;
  headSha: string;
  headBranch: string;
  headRepo: string | undefined;
  /** Datei des Ablaufs, der gelaufen ist; nur `pruefungen.yml` zählt. */
  workflowPath: string;
  /** Pull Requests, für die GitHub den Lauf gestartet hat, mit ihrem Ziel-Zweig. */
  pullRequests: { number: number; base: string }[];
}

/** Der Teil des Ereignisses, das GitHub dem Ablauf „Automatisch übernehmen“ mitgibt, den die Regel braucht. */
export interface WorkflowRunEvent {
  workflow_run: {
    conclusion: string | null;
    event: string;
    head_sha: string;
    head_branch: string;
    head_repository: { full_name: string } | null;
    path: string;
    pull_requests: { number: number; base: { ref: string } }[];
  };
}

/**
 * Liest aus dem Ereignis von GitHub den fertigen Prüflauf. Die Datei des Ablaufs und die Pull Requests müssen mit,
 * sonst könnte die Regel einen anderen Ablauf für die Prüfungen halten (unabhängige Prüfung zu #24, Befund 1; #45).
 */
export function checksRunFromEvent({ workflow_run: run }: WorkflowRunEvent): ChecksRun {
  return {
    conclusion: run.conclusion,
    event: run.event,
    headSha: run.head_sha,
    headBranch: run.head_branch,
    headRepo: run.head_repository?.full_name,
    workflowPath: run.path,
    pullRequests: run.pull_requests.map((pull) => ({ number: pull.number, base: pull.base.ref })),
  };
}

/** Die Prüfungen, nach denen übernommen werden darf. */
const CHECKS_WORKFLOW = '.github/workflows/pruefungen.yml';

/** Ergebnis: übernommen (mit Nummer des Pull Requests) oder übersprungen (mit Grund fürs Protokoll). */
export type AutoMergeResult = { status: 'merged'; number: number } | { status: 'skipped'; reason: string };

interface PullJson {
  number: number;
  draft: boolean;
  base: { ref: string };
  head: { ref: string; sha: string; repo: { full_name: string } | null };
}

interface PullFileJson {
  filename: string;
  previous_filename?: string;
}

const PER_PAGE = 100;
/** Mehr Dateien zeigt GitHub für einen Pull Request nicht an; bei so vielen ist nicht sicher, dass nur Texte dabei sind. */
const MAX_FILES = 3000;

const skipped = (reason: string): AutoMergeResult => ({ status: 'skipped', reason });

/** Grund, warum der Lauf schon ohne Nachfrage bei GitHub nicht zählt, oder `undefined`. */
function runProblem(run: ChecksRun): string | undefined {
  if (run.event !== 'pull_request') return 'keine Prüfungen eines Pull Requests';
  if (run.conclusion !== 'success') return `Prüfungen nicht grün (${run.conclusion ?? 'ohne Ergebnis'})`;
  if (run.workflowPath !== CHECKS_WORKFLOW) return `Lauf aus ${run.workflowPath}, nicht aus ${CHECKS_WORKFLOW}`;
  if (run.headRepo !== REPO) return 'Pull Request aus einer fremden Kopie des Repos';
  if (!run.headBranch.startsWith(BRANCH_PREFIX)) return `Zweig ${run.headBranch} ist nicht aus dem Bearbeitungsbereich`;
  return undefined;
}

/** Der offene Pull Request des geprüften Zweigs nach `main`, falls es genau den gibt. */
async function findPull(api: GitHubApi, branch: string): Promise<PullJson | undefined> {
  const owner = REPO.split('/')[0];
  const pulls = await api<PullJson[]>('GET', `/repos/${REPO}/pulls?state=open&head=${owner}:${encodeURIComponent(branch)}`);
  return pulls.find((pull) => pull.base.ref === 'main' && pull.head.ref === branch && pull.head.repo?.full_name === REPO);
}

/** Alle geänderten Dateien, Seite für Seite; `undefined`, wenn GitHub nicht alle nennt. */
async function changedPaths(api: GitHubApi, number: number): Promise<string[] | undefined> {
  const paths: string[] = [];
  for (let page = 1; page <= MAX_FILES / PER_PAGE; page += 1) {
    const files = await api<PullFileJson[]>('GET', `/repos/${REPO}/pulls/${number}/files?per_page=${PER_PAGE}&page=${page}`);
    // Bei umbenannten Dateien zählt auch, woher sie kommen (S12).
    for (const file of files) paths.push(file.filename, ...(file.previous_filename ? [file.previous_filename] : []));
    if (files.length < PER_PAGE) return paths;
  }
  return undefined;
}

/** Grund, warum der Pull Request nicht automatisch übernommen wird, oder `undefined`. */
async function pullProblem(api: GitHubApi, pull: PullJson | undefined, run: ChecksRun): Promise<string | undefined> {
  if (!pull) return 'kein offener Pull Request zu diesem Zweig';
  // Ein Pull Request desselben Zweigs auf einen anderen Ziel-Zweig liefe mit dessen Fassung der Prüfungen und könnte
  // sie grün färben (unabhängige Prüfung zu #24, Befund 1). Im Zweifel wartet der Pull Request auf Sebastian.
  const onlyThisPull = run.pullRequests.length > 0 && run.pullRequests.every((entry) => entry.number === pull.number && entry.base === 'main');
  if (!onlyThisPull) return `Prüfungen liefen nicht eindeutig für Pull Request Nr. ${pull.number} nach main`;
  if (pull.draft) return `Pull Request Nr. ${pull.number} ist ein Entwurf`;
  if (pull.head.sha !== run.headSha) return `Pull Request Nr. ${pull.number} hat inzwischen einen neueren Stand`;
  const paths = await changedPaths(api, pull.number);
  if (!paths) return `Pull Request Nr. ${pull.number} ändert zu viele Dateien`;
  // Bilder im Bilder-Ordner zählen wie Texte (#32, S14 aus #25).
  const outside = pathsOutsideSections(paths);
  if (outside.length > 0) return `Pull Request Nr. ${pull.number} ändert nicht nur Texte: ${outside.join(', ')}`;
  return undefined;
}

/**
 * Übernimmt den Pull Request eines grünen Prüflaufs, wenn er aus `/redaktion` kommt und nur Abschnitte, ihre Bilder
 * und die Anmeldung zur Fahrt (#35) ändert, und startet danach den Ablauf „Veröffentlichen“ für `main`; der prüft
 * genau diesen Stand zuerst und veröffentlicht nur bei Grün (#66). Das Starten ist nötig, weil GitHub nach einer
 * Übernahme durch einen Ablauf von selbst keine weiteren Abläufe startet, auch nicht nach Prüfungen, die ein Ablauf
 * gestartet hat; nur ausdrücklich gestartete Abläufe sind davon ausgenommen.
 * Übernommen wird genau der geprüfte Stand; ist der Zweig inzwischen weiter, lehnt GitHub ab, und der Lauf für den
 * neuen Stand entscheidet. Andere Ablehnungen (z. B. durch den Zweigschutz) werfen, damit der Lauf rot endet.
 */
export async function autoMerge(api: GitHubApi, run: ChecksRun): Promise<AutoMergeResult> {
  const early = runProblem(run);
  if (early) return skipped(early);
  const pull = await findPull(api, run.headBranch);
  const problem = await pullProblem(api, pull, run);
  if (problem || !pull) return skipped(problem ?? 'kein Pull Request');
  try {
    await api('PUT', `/repos/${REPO}/pulls/${pull.number}/merge`, {
      sha: run.headSha,
      merge_method: 'merge',
      commit_title: `Automatisch übernommen: Texte der Startseite aus dem Bearbeitungsbereich (#${pull.number})`,
    });
  } catch (error) {
    if (error instanceof GitHubError && error.status === 409) return skipped(`Pull Request Nr. ${pull.number} hat inzwischen einen neueren Stand`);
    throw error;
  }
  await api('POST', `/repos/${REPO}/actions/workflows/veroeffentlichen.yml/dispatches`, { ref: 'main' });
  return { status: 'merged', number: pull.number };
}
