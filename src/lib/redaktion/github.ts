/**
 * Laden und Speichern der Abschnitte über GitHub für den Bearbeitungsbereich (SPT-02 Teil B, Issue #23).
 * Gespeichert wird nie direkt in `main`, sondern über einen Pull Request von einem Zweig `redaktion/…`. Solange ein
 * solcher Pull Request offen ist, bearbeiten alle dessen Stand weiter, damit eine zweite Änderung die erste nicht
 * verliert. Wer auf einem veralteten Stand speichert, bekommt `conflict` statt still zu überschreiben (S15).
 * Warum so: `docs/entscheidungen.md`, Eintrag zu #23.
 */
import { SECTIONS_DIR, type ChangePlan, type SectionFileEntry } from './editor.ts';

/** Das Repo der Vereinsseite. */
export const REPO = 'sebivtt/scpp-homepage';
/** Zweige des Bearbeitungsbereichs beginnen so; daran erkennt er seine offenen Pull Requests. */
export const BRANCH_PREFIX = 'redaktion/';

const API_ROOT = 'https://api.github.com';

/** Antwort von GitHub mit Fehlerstatus; `status` 401 heißt: Anmeldung abgelaufen oder ungültig. */
export class GitHubError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Eine Anfrage an die Schnittstelle von GitHub mit dem Zugang der angemeldeten Person. */
export type GitHubApi = <T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT', path: string, body?: unknown) => Promise<T>;

/** Wovon der geladene Stand stammt: von `main` oder vom offenen Pull Request des Bearbeitungsbereichs. */
export interface Base {
  commitSha: string;
  sectionsTreeSha: string;
  pullRequest?: PullRequestInfo & { branch: string };
}

/** Nummer und Adresse eines Pull Requests, für den Hinweis im Bearbeitungsbereich. */
export interface PullRequestInfo {
  number: number;
  url: string;
}

/** Ergebnis des Ladens: ohne Schreibrecht nur der Kontoname (S9), sonst Stand und Dateien. */
export type LoadedState =
  | { access: false; login: string }
  | { access: true; login: string; base: Base; files: SectionFileEntry[]; pullRequest?: PullRequestInfo };

/** Ergebnis des Speicherns. */
export type SaveResult = { status: 'saved'; pullRequest: PullRequestInfo } | { status: 'conflict' };

interface PullJson {
  number: number;
  html_url: string;
  head: { ref: string; sha: string; repo: { full_name: string } | null };
}

/**
 * Baut den Zugang zur Schnittstelle von GitHub; `fetcher` ersetzen nur Tests. Antworten ohne Inhalt (204, z. B. beim
 * Starten eines Ablaufs für #24) ergeben `undefined`.
 */
export function createApi(token: string, fetcher: typeof fetch = (input, init) => fetch(input, init)): GitHubApi {
  return async <T>(method: string, path: string, body?: unknown) => {
    const response = await fetcher(`${API_ROOT}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new GitHubError(response.status, `GitHub antwortet ${response.status} auf ${method} ${path}: ${detail.slice(0, 200)}`);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  };
}

/** Text aus Base64 (so liefert GitHub Dateien), als UTF-8 gelesen, damit Umlaute stimmen. */
function decodeBase64(content: string): string {
  const bytes = Uint8Array.from(atob(content.replace(/\s/g, '')), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Der neueste offene Pull Request des Bearbeitungsbereichs, falls es einen gibt. */
async function openEditorPull(api: GitHubApi): Promise<PullJson | undefined> {
  const pulls = await api<PullJson[]>('GET', `/repos/${REPO}/pulls?state=open&per_page=100`);
  return pulls
    .filter((pull) => pull.head.ref.startsWith(BRANCH_PREFIX) && pull.head.repo?.full_name === REPO)
    .sort((a, b) => b.number - a.number)[0];
}

/** Kennung des Ordners mit den Abschnitten in einem Stand; sie ändert sich, sobald sich ein Abschnitt ändert. */
async function sectionsTreeSha(api: GitHubApi, commitSha: string): Promise<string> {
  const entries = await api<{ name: string; type: string; sha: string }[]>('GET', `/repos/${REPO}/contents/src/content?ref=${commitSha}`);
  const sections = entries.find((entry) => entry.name === 'sections' && entry.type === 'dir');
  if (!sections) throw new Error('Im Repo fehlt der Ordner src/content/sections.');
  return sections.sha;
}

/**
 * Aktueller Stand eines Zweigs. Für Zweige von Pull Requests nicht `head.sha` aus der Liste der Pull Requests nehmen:
 * GitHub aktualisiert ihn dort erst kurz nach einem Push (unabhängige Prüfung zu #23, Befund 5).
 */
async function branchSha(api: GitHubApi, branch: string): Promise<string> {
  return (await api<{ object: { sha: string } }>('GET', `/repos/${REPO}/git/ref/heads/${branch}`)).object.sha;
}

const mainSha = (api: GitHubApi) => branchSha(api, 'main');

async function readSections(api: GitHubApi, treeSha: string): Promise<SectionFileEntry[]> {
  const tree = await api<{ tree: { path: string; type: string; sha: string }[] }>('GET', `/repos/${REPO}/git/trees/${treeSha}`);
  const files = tree.tree.filter((entry) => entry.type === 'blob' && entry.path.endsWith('.md'));
  return Promise.all(
    files.map(async (entry) => {
      const blob = await api<{ content: string }>('GET', `/repos/${REPO}/git/blobs/${entry.sha}`);
      return { id: entry.path.replace(/\.md$/, ''), text: decodeBase64(blob.content) };
    }),
  );
}

/**
 * Lädt nach der Anmeldung den Stand zum Bearbeiten (S2): ohne Schreibrecht im Repo nichts (S9), sonst die Abschnitte
 * des offenen Pull Requests des Bearbeitungsbereichs oder, ohne einen solchen, die von `main`.
 */
export async function loadState(api: GitHubApi): Promise<LoadedState> {
  const { login } = await api<{ login: string }>('GET', '/user');
  const repo = await api<{ permissions?: { push?: boolean } }>('GET', `/repos/${REPO}`);
  if (!repo.permissions?.push) return { access: false, login };
  const pull = await openEditorPull(api);
  const commitSha = pull ? await branchSha(api, pull.head.ref) : await mainSha(api);
  const treeSha = await sectionsTreeSha(api, commitSha);
  const files = await readSections(api, treeSha);
  const pullRequest = pull ? { number: pull.number, url: pull.html_url } : undefined;
  const base: Base = { commitSha, sectionsTreeSha: treeSha, pullRequest: pull && pullRequest ? { ...pullRequest, branch: pull.head.ref } : undefined };
  return { access: true, login, base, files, pullRequest };
}

/** Ob seit dem Laden jemand anderes gespeichert hat; sonst der Stand, auf dem die neue Änderung aufbaut. */
async function currentParent(api: GitHubApi, base: Base): Promise<string | undefined> {
  const pull = await openEditorPull(api);
  if (base.pullRequest) {
    if (pull?.number !== base.pullRequest.number) return undefined;
    return (await branchSha(api, pull.head.ref)) === base.commitSha ? base.commitSha : undefined;
  }
  if (pull) return undefined;
  const head = await mainSha(api);
  // Andere Änderungen an main (z. B. Code) stören nicht, nur geänderte Abschnitte.
  return (await sectionsTreeSha(api, head)) === base.sectionsTreeSha ? head : undefined;
}

/**
 * Ob ein Pfad eine Abschnitts-Datei ist: eine Markdown-Datei direkt im Ordner der Abschnitte. Bestehende Dateien
 * dürfen beliebig heißen (z. B. mit Unterstrich, Prüfung zu #23, Befund 4); nur Unterordner, versteckte Dateien und
 * `..` sind ausgeschlossen. Dieselbe Regel entscheidet, was der Bearbeitungsbereich schreibt (#23) und welche Pull
 * Requests automatisch übernommen werden (#24).
 */
export function isSectionPath(path: string): boolean {
  const name = path.startsWith(`${SECTIONS_DIR}/`) ? path.slice(SECTIONS_DIR.length + 1) : '';
  return /^[^/\\]+\.md$/.test(name) && !name.startsWith('.');
}

/** Lässt nur Abschnitts-Dateien zu (`isSectionPath`). */
function assertOnlySections(plan: ChangePlan) {
  const paths = [...plan.writes.map(({ path }) => path), ...plan.deletes];
  const outside = paths.filter((path) => !isSectionPath(path));
  if (outside.length > 0) throw new Error(`Der Bearbeitungsbereich ändert nur Abschnitte, nicht ${outside.join(', ')}.`);
}

async function createCommit(api: GitHubApi, parent: string, plan: ChangePlan, login: string): Promise<string> {
  const parentCommit = await api<{ tree: { sha: string } }>('GET', `/repos/${REPO}/git/commits/${parent}`);
  const tree = await api<{ sha: string }>('POST', `/repos/${REPO}/git/trees`, {
    base_tree: parentCommit.tree.sha,
    tree: [
      ...plan.writes.map(({ path, content }) => ({ path, mode: '100644', type: 'blob', content })),
      ...plan.deletes.map((path) => ({ path, mode: '100644', type: 'blob', sha: null })),
    ],
  });
  const message = `Startseite im Bearbeitungsbereich geändert (${login})`;
  return (await api<{ sha: string }>('POST', `/repos/${REPO}/git/commits`, { message, tree: tree.sha, parents: [parent] })).sha;
}

/** Ein abgelehntes Weiterschieben des Zweigs heißt: Jemand war schneller (S15). */
const isConflict = (error: unknown) => error instanceof GitHubError && error.status === 422;

async function openPull(api: GitHubApi, commitSha: string, login: string): Promise<PullRequestInfo> {
  const branch = `${BRANCH_PREFIX}${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`;
  await api('POST', `/repos/${REPO}/git/refs`, { ref: `refs/heads/${branch}`, sha: commitSha });
  const pull = await api<PullJson>('POST', `/repos/${REPO}/pulls`, {
    title: 'Startseite: Änderungen aus dem Bearbeitungsbereich',
    head: branch,
    base: 'main',
    body: [
      `Gespeichert im Bearbeitungsbereich \`/redaktion\` von ${login}. Weitere Änderungen dort kommen in diesen Pull Request.`,
      '',
      'Ändert nur Texte der Startseite (`src/content/sections/`). Sind alle Prüfungen grün, wird er automatisch übernommen und veröffentlicht (#24, `docs/betrieb.md`).',
    ].join('\n'),
  });
  return { number: pull.number, url: pull.html_url };
}

/**
 * Speichert die Änderungen: auf dem offenen Pull Request des Bearbeitungsbereichs oder in einem neuen. Hat seit dem
 * Laden jemand anderes gespeichert, wird nichts geschrieben und `conflict` gemeldet (S15).
 */
export async function saveChanges(api: GitHubApi, base: Base, plan: ChangePlan, login: string): Promise<SaveResult> {
  assertOnlySections(plan);
  const parent = await currentParent(api, base);
  if (!parent) return { status: 'conflict' };
  const commitSha = await createCommit(api, parent, plan, login);
  try {
    if (!base.pullRequest) return { status: 'saved', pullRequest: await openPull(api, commitSha, login) };
    // Ohne „force“ lehnt GitHub ab, wenn der Zweig inzwischen weiter ist; so geht nichts verloren.
    await api('PATCH', `/repos/${REPO}/git/refs/heads/${base.pullRequest.branch}`, { sha: commitSha, force: false });
    return { status: 'saved', pullRequest: { number: base.pullRequest.number, url: base.pullRequest.url } };
  } catch (error) {
    if (isConflict(error)) return { status: 'conflict' };
    throw error;
  }
}
