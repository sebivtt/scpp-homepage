/**
 * Laden und Speichern der Abschnitte über GitHub für den Bearbeitungsbereich (SPT-02 Teil B, Issue #23).
 * Gespeichert wird nie direkt in `main`, sondern über einen Pull Request von einem Zweig `redaktion/…`. Solange ein
 * solcher Pull Request offen ist, bearbeiten alle dessen Stand weiter, damit eine zweite Änderung die erste nicht
 * verliert. Wer auf einem veralteten Stand speichert, bekommt `conflict` statt still zu überschreiben (S15). Wurde der
 * offene Pull Request inzwischen übernommen (#24) und hat sonst niemand Abschnitte geändert, kommt die Änderung in
 * einen neuen Pull Request (#29). Bilder (#33) kommen mit den Texten in denselben Schritt (Commit), damit nie ein
 * Bild ohne Text oder ein Text ohne Bild gespeichert ist (S15 aus #25). Die Einstellungen der Anmeldung zur Fahrt
 * (#35) gehören wie die Abschnitte zum Inhalt: Sie werden mitgeladen, mitgespeichert und beim Vergleich mitgezählt.
 * Hat sich der Inhalt von `main` geändert, seit der offene Pull Request seinen Stand bekommen hat, holt das Laden ihn
 * hinein und speichert gleich (#42); was dem Pull Request widerspricht, kommt von `main`, mit Hinweis (#89).
 * Speichern mehrere fast gleichzeitig zum ersten Mal, bleibt nur der zuerst angelegte Pull Request offen (#80).
 * Seit #43 laufen Laden und Speichern im Programm bei Cloudflare mit dem Zugang der GitHub App
 * (`editor-server.ts`); wer bearbeiten darf, entscheidet dort die Liste, nicht das Schreibrecht im Repo.
 * Warum so: `docs/entscheidungen.md`, Einträge zu #23, #29, #33, #35, #42, #43, #80 und #89.
 */
import { IMAGE_DIR, isImageFileName } from '../section-images.ts';
import { SECTIONS_DIR, type ChangePlan, type SectionFileEntry } from './editor.ts';
import { mergeContent, type ContentFiles, type MergedContent, type ProposalNotice } from './proposal-merge.ts';
import { REGISTRATION_PATH } from './registration.ts';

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

/** Eine Anfrage an die Schnittstelle von GitHub mit einem Zugang (seit #43 der der GitHub App). */
export type GitHubApi = <T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown) => Promise<T>;

/** Wovon der geladene Stand stammt: von `main` oder vom offenen Pull Request des Bearbeitungsbereichs. */
export interface Base {
  commitSha: string;
  /** Kennung des Inhalts (Abschnitte und Anmeldung); sie ändert sich, sobald sich eins davon ändert. */
  contentKey: string;
  /** Kennung des Inhalts von `main` beim Laden; ist sie beim Speichern anders, kommt der Hinweis (S15, #42). */
  mainContentKey: string;
  pullRequest?: PullRequestInfo & { branch: string };
}

/** Nummer und Adresse eines Pull Requests, für den Hinweis im Bearbeitungsbereich. */
export interface PullRequestInfo {
  number: number;
  url: string;
}

/**
 * Ergebnis des Ladens: wer angemeldet ist, Stand, Dateien, Namen der Bilddateien (#33), der Inhalt von
 * `src/content/registration.json` (#35; fehlt die Datei, `undefined`) und die Hinweise, wo beim Laden die Fassung
 * von `main` den offenen Pull Request ersetzt hat (#42).
 */
export interface EditorState {
  login: string;
  base: Base;
  files: SectionFileEntry[];
  images: string[];
  pullRequest?: PullRequestInfo;
  registration?: string;
  notices: ProposalNotice[];
  /**
   * Ob der neueste Stand des offenen Pull Requests wegen einer roten Prüfung nicht online geht (#60). Setzt erst das
   * Programm bei Cloudflare (`editor-server.ts`), weil es dafür einen eigenen Zugang braucht.
   */
  checksFailed?: boolean;
}

/** Ergebnis des Speicherns. */
export type SaveResult = { status: 'saved'; pullRequest: PullRequestInfo } | { status: 'conflict' };

interface PullJson {
  number: number;
  html_url: string;
  head: { ref: string; sha: string; repo: { full_name: string } | null };
}

/**
 * Baut den Zugang zur Schnittstelle von GitHub; `fetcher` ersetzen nur Tests. Antworten ohne Inhalt (204, z. B. beim
 * Starten eines Ablaufs für #24 oder beim Löschen eines Zweigs für #80) ergeben `undefined`.
 */
export function createApi(token: string, fetcher: typeof fetch = (input, init) => fetch(input, init)): GitHubApi {
  return async <T>(method: string, path: string, body?: unknown) => {
    const response = await fetcher(`${API_ROOT}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
        // GitHub lehnt Anfragen ohne User-Agent ab; das Programm bei Cloudflare setzt ihn nicht von selbst (#62).
        'user-agent': 'scpp-homepage',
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

/** Inhalt einer Textdatei über ihre Kennung. */
async function readBlob(api: GitHubApi, sha: string): Promise<string> {
  return decodeBase64((await api<{ content: string }>('GET', `/repos/${REPO}/git/blobs/${sha}`)).content);
}

/** Alle offenen Pull Requests des Bearbeitungsbereichs, der neueste zuerst. */
async function openEditorPulls(api: GitHubApi): Promise<PullJson[]> {
  const pulls = await api<PullJson[]>('GET', `/repos/${REPO}/pulls?state=open&per_page=100`);
  return pulls
    .filter((pull) => pull.head.ref.startsWith(BRANCH_PREFIX) && pull.head.repo?.full_name === REPO)
    .sort((a, b) => b.number - a.number);
}

/** Der neueste offene Pull Request des Bearbeitungsbereichs, falls es einen gibt. */
async function openEditorPull(api: GitHubApi): Promise<PullJson | undefined> {
  return (await openEditorPulls(api))[0];
}

/** Kennungen des Ordners mit den Abschnitten und der Datei der Anmeldung (falls es sie gibt) in einem Stand. */
interface ContentShas {
  sections: string;
  registration?: string;
}

const REGISTRATION_NAME = REGISTRATION_PATH.slice(REGISTRATION_PATH.lastIndexOf('/') + 1);

/** Liest beide Kennungen mit einer Anfrage; sie ändern sich, sobald sich ein Abschnitt oder die Anmeldung ändert. */
async function contentShas(api: GitHubApi, commitSha: string): Promise<ContentShas> {
  const entries = await api<{ name: string; type: string; sha: string }[]>('GET', `/repos/${REPO}/contents/src/content?ref=${commitSha}`);
  const sections = entries.find((entry) => entry.name === 'sections' && entry.type === 'dir');
  if (!sections) throw new Error('Im Repo fehlt der Ordner src/content/sections.');
  const registration = entries.find((entry) => entry.name === REGISTRATION_NAME && entry.type === 'file');
  return { sections: sections.sha, registration: registration?.sha };
}

const keyOf = (shas: ContentShas) => `${shas.sections}:${shas.registration ?? ''}`;
const contentKey = async (api: GitHubApi, commitSha: string) => keyOf(await contentShas(api, commitSha));

/**
 * Aktueller Stand eines Zweigs. Für Zweige von Pull Requests nicht `head.sha` aus der Liste der Pull Requests nehmen:
 * GitHub aktualisiert ihn dort erst kurz nach einem Push (unabhängige Prüfung zu #23, Befund 5).
 */
async function branchSha(api: GitHubApi, branch: string): Promise<string> {
  return (await api<{ object: { sha: string } }>('GET', `/repos/${REPO}/git/ref/heads/${branch}`)).object.sha;
}

const mainSha = (api: GitHubApi) => branchSha(api, 'main');

/** Pfad und Kennung jeder Datei der Inhalte eines Stands: Abschnitte, ihre Bilder und die Anmeldung (#42). */
async function contentFiles(api: GitHubApi, shas: ContentShas): Promise<ContentFiles> {
  const tree = await api<{ tree: { path: string; type: string; sha: string }[] }>('GET', `/repos/${REPO}/git/trees/${shas.sections}?recursive=1`);
  const files: ContentFiles = new Map(tree.tree.filter((entry) => entry.type === 'blob').map((entry) => [`${SECTIONS_DIR}/${entry.path}`, entry.sha]));
  if (shas.registration) files.set(REGISTRATION_PATH, shas.registration);
  return files;
}

/** Eintrag für einen neuen Stand bei GitHub: neuer Text, vorhandene Datei über ihre Kennung oder `null` zum Löschen. */
interface TreeEntry {
  path: string;
  mode: string;
  type: string;
  content?: string;
  sha?: string | null;
}

/** Was das Zusammenführen ergibt; ohne `merged` ist nichts zu tun, weil sich der Inhalt von `main` nicht geändert hat. */
interface SyncPlan {
  main: string;
  mainKey: string;
  merged?: MergedContent & { theirs: ContentFiles };
}

/**
 * Vergleicht den Stand `head` des offenen Pull Requests mit `main` (#42). Zusammengeführt wird nur, wenn sich der Inhalt
 * von `main` seit dem gemeinsamen Vorgänger geändert hat; Code auf `main` stört den Pull Request nicht.
 */
async function planSync(api: GitHubApi, head: string): Promise<SyncPlan> {
  const main = await mainSha(api);
  const mainShas = await contentShas(api, main);
  const mainKey = keyOf(mainShas);
  const compare = await api<{ merge_base_commit: { sha: string } }>('GET', `/repos/${REPO}/compare/${main}...${head}`);
  const baseSha = compare.merge_base_commit.sha;
  if (baseSha === main) return { main, mainKey };
  const baseShas = await contentShas(api, baseSha);
  if (keyOf(baseShas) === mainKey) return { main, mainKey };
  const [base, ours, theirs] = await Promise.all([baseShas, contentShas(api, head), mainShas].map(async (shas) => contentFiles(api, await shas)));
  const merged = await mergeContent(base, ours, theirs, (sha) => readBlob(api, sha));
  return { main, mainKey, merged: { ...merged, theirs } };
}

/**
 * Speichert das Zusammengeführte als Commit mit den Vorgängern `head` und `main` auf den Zweig des Pull Requests. So
 * passt der Pull Request wieder zu `main` und kann geprüft und übernommen werden. Code kommt unverändert von `main`.
 */
async function applySync(api: GitHubApi, branch: string, head: string, plan: SyncPlan & { merged: NonNullable<SyncPlan['merged']> }, login: string) {
  const { files, theirs } = plan.merged;
  const entries: TreeEntry[] = [
    ...[...files].flatMap(([path, entry]): TreeEntry[] => {
      if ('content' in entry) return [{ path, mode: '100644', type: 'blob', content: entry.content }];
      return entry.sha === theirs.get(path) ? [] : [{ path, mode: '100644', type: 'blob', sha: entry.sha }];
    }),
    ...[...theirs.keys()].filter((path) => !files.has(path)).map((path) => ({ path, mode: '100644', type: 'blob', sha: null })),
  ];
  const mainTree = (await api<{ tree: { sha: string } }>('GET', `/repos/${REPO}/git/commits/${plan.main}`)).tree.sha;
  const tree = entries.length === 0 ? mainTree : (await api<{ sha: string }>('POST', `/repos/${REPO}/git/trees`, { base_tree: mainTree, tree: entries })).sha;
  const message = `Neuen Stand der Seite in den Vorschlag geholt (Bearbeitungsbereich, ${login})`;
  const commit = (await api<{ sha: string }>('POST', `/repos/${REPO}/git/commits`, { message, tree, parents: [head, plan.main] })).sha;
  await api('PATCH', `/repos/${REPO}/git/refs/heads/${branch}`, { sha: commit, force: false });
  return commit;
}

/**
 * Der Stand des offenen Pull Requests zum Bearbeiten, mit dem neuen Inhalt von `main` darin (#42). Speichert genau in
 * dem Moment jemand anderes, wird mit dessen Stand neu zusammengeführt. Lehnt GitHub das Speichern aus einem anderen
 * Grund ab (etwa weil `main` einen Ablauf geändert hat und der Zugang der App keine Abläufe ändern darf; unabhängige
 * Prüfung, Befund 3), bleibt es beim Stand ohne `main`: Bearbeiten und Speichern gehen weiter, und „Vorschlag prüfen“
 * gibt Sebastian Bescheid, falls der Vorschlag deshalb hängt.
 */
async function syncedHead(api: GitHubApi, branch: string, login: string) {
  for (let attempt = 1; ; attempt += 1) {
    const head = await branchSha(api, branch);
    const plan = await planSync(api, head);
    if (!plan.merged) return { commitSha: head, mainContentKey: plan.mainKey, notices: [] };
    try {
      const commitSha = await applySync(api, branch, head, { ...plan, merged: plan.merged }, login);
      return { commitSha, mainContentKey: plan.mainKey, notices: plan.merged.notices };
    } catch (error) {
      if (!(error instanceof GitHubError)) throw error;
      const raced = (await branchSha(api, branch)) !== head;
      if (!raced) return { commitSha: head, mainContentKey: plan.mainKey, notices: [] };
      if (attempt >= 3) throw error;
    }
  }
}

/**
 * Für den Ablauf „Vorschlag prüfen“ (#42, S5): die Überschriften der Abschnitte (oder „Anmeldung“), die der offene
 * Pull Request aus /redaktion und `main` beide verschieden geändert haben. Leer, wenn nichts davon passiert ist oder
 * keiner offen ist. Schreibt nichts.
 */
export async function checkProposal(api: GitHubApi): Promise<string[]> {
  const pull = await openEditorPull(api);
  if (!pull) return [];
  const plan = await planSync(api, await branchSha(api, pull.head.ref));
  return plan.merged?.overlaps ?? [];
}

/** Ergebnisse einer Prüfung, die als bestanden gelten oder nichts aufhalten; alles andere hält den Vorschlag auf. */
const PASSING = new Set(['success', 'neutral', 'skipped']);

/**
 * Ob am Stand `commitSha` mindestens eine Prüfung rot ist und keine mehr läuft (#60, Nr. 5). GitHub nennt ohne
 * `filter=all` je Prüfung nur ihren neuesten Lauf; ein erneut gestarteter, grüner Lauf ersetzt also einen roten (S6).
 * Braucht einen Zugang mit dem Recht „Checks: Read-only“.
 */
export async function checksFailed(api: GitHubApi, commitSha: string): Promise<boolean> {
  const { check_runs: runs } = await api<{ check_runs: { status: string; conclusion: string | null }[] }>(
    'GET',
    `/repos/${REPO}/commits/${commitSha}/check-runs?filter=latest&per_page=100`,
  );
  if (runs.some((run) => run.status !== 'completed')) return false;
  return runs.some((run) => !PASSING.has(run.conclusion ?? ''));
}

/**
 * Liest die Abschnitts-Dateien und die Namen der Bilddateien (#33) im Ordner der Abschnitte. `recursive` liefert
 * auch den Inhalt des Bilder-Ordners, mit Pfaden wie `bilder/berg.jpg`; Abschnitte sind nur Dateien direkt im Ordner.
 */
async function readSections(api: GitHubApi, treeSha: string): Promise<{ files: SectionFileEntry[]; images: string[] }> {
  const tree = await api<{ tree: { path: string; type: string; sha: string }[] }>('GET', `/repos/${REPO}/git/trees/${treeSha}?recursive=1`);
  const blobs = tree.tree.filter((entry) => entry.type === 'blob');
  const sections = blobs.filter((entry) => !entry.path.includes('/') && entry.path.endsWith('.md'));
  const images = blobs
    .map((entry) => entry.path)
    .filter((path) => path.startsWith(`${IMAGE_DIR}/`) && isImageFileName(path.slice(IMAGE_DIR.length + 1)))
    .map((path) => path.slice(IMAGE_DIR.length + 1));
  const files = await Promise.all(
    sections.map(async (entry) => {
      return { id: entry.path.replace(/\.md$/, ''), text: await readBlob(api, entry.sha) };
    }),
  );
  return { files, images };
}

/**
 * Lädt nach der Anmeldung den Stand zum Bearbeiten (S2): die Abschnitte des offenen Pull Requests des
 * Bearbeitungsbereichs, mit dem neuen Inhalt von `main` darin (#42), oder, ohne einen solchen, die von `main`. Ob
 * `login` bearbeiten darf, hat vorher das Programm bei Cloudflare geprüft (#43); `login` erscheint nur im Verlauf.
 */
export async function loadState(api: GitHubApi, login: string): Promise<EditorState> {
  const pull = await openEditorPull(api);
  const synced = pull ? await syncedHead(api, pull.head.ref, login) : { commitSha: await mainSha(api), notices: [] };
  return { login, ...(await readState(api, synced, pull)) };
}

/**
 * Liest den Stand `commitSha` zum Bearbeiten. Ohne `mainContentKey` ist es der Stand von `main` selbst; mit `pull` der
 * des offenen Pull Requests.
 */
async function readState(api: GitHubApi, synced: { commitSha: string; mainContentKey?: string; notices: ProposalNotice[] }, pull?: PullJson) {
  const { commitSha, notices } = synced;
  const shas = await contentShas(api, commitSha);
  const { files, images } = await readSections(api, shas.sections);
  const registration = shas.registration ? await readBlob(api, shas.registration) : undefined;
  const pullRequest = pull ? { number: pull.number, url: pull.html_url } : undefined;
  const base: Base = {
    commitSha,
    contentKey: keyOf(shas),
    mainContentKey: synced.mainContentKey ?? keyOf(shas),
    pullRequest: pull ? { number: pull.number, url: pull.html_url, branch: pull.head.ref } : undefined,
  };
  return { base, files, images, pullRequest, registration, notices };
}

/**
 * Der aktuelle Stand von `main`, wenn dort Abschnitte und Anmeldung dem Inhalt `key` entsprechen. Andere Änderungen
 * (z. B. Code) stören nicht.
 */
async function mainIfContent(api: GitHubApi, key: string): Promise<string | undefined> {
  const head = await mainSha(api);
  return (await contentKey(api, head)) === key ? head : undefined;
}

/** Zustand eines Pull Requests: noch offen, übernommen oder ohne Übernahme geschlossen. */
async function pullState(api: GitHubApi, number: number): Promise<'open' | 'merged' | 'closed'> {
  const pull = await api<{ state: string; merged?: boolean }>('GET', `/repos/${REPO}/pulls/${number}`);
  if (pull.state === 'open') return 'open';
  return pull.merged ? 'merged' : 'closed';
}

/**
 * Wurde der Pull Request, auf dem `base` beruht, übernommen, und hat danach niemand Abschnitte geändert oder einen
 * neuen Pull Request angelegt, der aktuelle Stand von `main` für einen neuen Pull Request (#29, S1–S3); sonst
 * `undefined` und damit der Hinweis (S4–S6). Ein ohne Übernahme geschlossener Pull Request zählt nie (S6).
 */
async function parentAfterMerge(api: GitHubApi, base: Base): Promise<string | undefined> {
  if (!base.pullRequest || (await pullState(api, base.pullRequest.number)) !== 'merged') return undefined;
  if (await openEditorPull(api)) return undefined;
  return mainIfContent(api, base.contentKey);
}

/**
 * Worauf die neue Änderung aufbaut, und mit `branch` der Zweig des offenen Pull Requests, in den sie kommt. Den Zweig
 * nennt GitHub, nie der Browser: Sonst könnte eine manipulierte Anfrage einen anderen Zweig nennen (#43, S4).
 */
type Target = { parent: string; branch?: undefined } | { parent: string; branch: string };

/**
 * Ob seit dem Laden jemand anderes gespeichert oder Inhalte auf `main` geändert hat (`undefined`, S15); sonst, worauf
 * die neue Änderung aufbaut. Ein geänderter Inhalt auf `main` zählt auch bei offenem Pull Request (#42): Nach dem
 * Neuladen ist er im Pull Request.
 */
async function currentTarget(api: GitHubApi, base: Base): Promise<Target | undefined> {
  const pull = await openEditorPull(api);
  if (base.pullRequest && pull?.number === base.pullRequest.number) {
    const head = await branchSha(api, pull.head.ref).catch((error: unknown) => {
      // Zweig fehlt: Der Pull Request wurde gerade übernommen und der Zweig gelöscht (#29, S2, Prüfung, Befund 1).
      if (error instanceof GitHubError && error.status === 404) return undefined;
      throw error;
    });
    if (head === undefined) {
      const parent = await parentAfterMerge(api, base);
      return parent ? { parent } : undefined;
    }
    if (head !== base.commitSha || (await contentKey(api, await mainSha(api))) !== base.mainContentKey) return undefined;
    return { parent: head, branch: pull.head.ref };
  }
  if (pull) return undefined;
  const parent = base.pullRequest ? await parentAfterMerge(api, base) : await mainIfContent(api, base.contentKey);
  return parent ? { parent } : undefined;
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

/**
 * Ob ein Pfad eine Bilddatei der Abschnitte ist: JPEG, PNG oder WebP direkt im Bilder-Ordner (#32,
 * `src/lib/section-images.ts`). Zusammen mit `isSectionPath` entscheidet das, welche Pull Requests als „nur Texte“
 * automatisch übernommen werden (#24, S14 aus #25).
 */
export function isSectionImagePath(path: string): boolean {
  const prefix = `${SECTIONS_DIR}/${IMAGE_DIR}/`;
  return path.startsWith(prefix) && isImageFileName(path.slice(prefix.length));
}

/**
 * Die Pfade, die weder Abschnitts-Datei noch Bild der Abschnitte noch die Datei der Anmeldung (#35) sind. Ist die
 * Liste leer, ändert ein Stand „nur Texte“: Dann übernimmt GitHub ihn automatisch (#24) und lässt die Paketprüfung
 * aus (#41, S6; `scripts/only-sections.ts`).
 */
export function pathsOutsideSections(paths: string[]): string[] {
  return paths.filter((path) => !isSectionPath(path) && !isSectionImagePath(path) && path !== REGISTRATION_PATH);
}

/** Ob ein Text an diesen Pfad geschrieben werden darf: in eine Abschnitts-Datei oder die Datei der Anmeldung (#35). */
const isTextPath = (path: string) => isSectionPath(path) || path === REGISTRATION_PATH;

/** Eine Änderung außerhalb dessen, was der Bearbeitungsbereich ändern darf; das Programm antwortet darauf mit 400 (#43). */
export class OutsideSectionsError extends Error {}

/**
 * Lässt nur Abschnitts-Dateien (`isSectionPath`), ihre Bilder (`isSectionImagePath`, #33) und die Datei der Anmeldung
 * (#35) zu: Texte nur in Abschnitts-Dateien und der Anmeldung, Bilder nur im Bilder-Ordner. Die Anmeldung lässt sich
 * ändern, aber nicht löschen, sonst bräche der Bau ab. So bleibt jeder Vorschlag einer, den die automatische
 * Übernahme als „nur Texte“ zählt (S14).
 */
function assertOnlySections(plan: ChangePlan) {
  const outside = [
    ...plan.writes.filter(({ path, encoding }) => !(encoding === 'base64' ? isSectionImagePath(path) : isTextPath(path))).map(({ path }) => path),
    ...plan.deletes.filter((path) => !isSectionPath(path) && !isSectionImagePath(path)),
  ];
  if (outside.length > 0) {
    throw new OutsideSectionsError(`Der Bearbeitungsbereich ändert nur Abschnitte, ihre Bilder und die Anmeldung, nicht ${outside.join(', ')}.`);
  }
}

/** Eintrag für den neuen Stand: Text direkt, Bilder vorher als eigene Datei (Blob) bei GitHub hochgeladen (#33). */
async function treeEntry(api: GitHubApi, write: ChangePlan['writes'][number]) {
  if (write.encoding !== 'base64') return { path: write.path, mode: '100644', type: 'blob', content: write.content };
  const blob = await api<{ sha: string }>('POST', `/repos/${REPO}/git/blobs`, { content: write.content, encoding: 'base64' });
  return { path: write.path, mode: '100644', type: 'blob', sha: blob.sha };
}

async function createCommit(api: GitHubApi, parent: string, plan: ChangePlan, login: string): Promise<string> {
  const parentCommit = await api<{ tree: { sha: string } }>('GET', `/repos/${REPO}/git/commits/${parent}`);
  // Nacheinander statt gleichzeitig: Mehrere Fotos auf einmal würden über eine schwache Verbindung eher scheitern.
  const entries = [];
  for (const write of plan.writes) entries.push(await treeEntry(api, write));
  const tree = await api<{ sha: string }>('POST', `/repos/${REPO}/git/trees`, {
    base_tree: parentCommit.tree.sha,
    tree: [
      ...entries,
      ...plan.deletes.map((path) => ({ path, mode: '100644', type: 'blob', sha: null })),
    ],
  });
  const message = `Startseite im Bearbeitungsbereich geändert (${login})`;
  return (await api<{ sha: string }>('POST', `/repos/${REPO}/git/commits`, { message, tree: tree.sha, parents: [parent] })).sha;
}

/** Ein abgelehntes Weiterschieben des Zweigs heißt: Jemand war schneller (S15). */
const isConflict = (error: unknown) => error instanceof GitHubError && error.status === 422;

/** Legt für den Stand `commitSha` einen Zweig und darauf den Pull Request an. */
async function openPull(api: GitHubApi, commitSha: string, login: string): Promise<PullRequestInfo & { branch: string }> {
  const branch = `${BRANCH_PREFIX}${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`;
  await api('POST', `/repos/${REPO}/git/refs`, { ref: `refs/heads/${branch}`, sha: commitSha });
  const pull = await api<PullJson>('POST', `/repos/${REPO}/pulls`, {
    title: 'Startseite: Änderungen aus dem Bearbeitungsbereich',
    head: branch,
    base: 'main',
    body: [
      `Gespeichert im Bearbeitungsbereich \`/redaktion\` von ${login}. Weitere Änderungen dort kommen in diesen Pull Request.`,
      '',
      'Ändert nur Texte und Bilder der Startseite (`src/content/sections/`) und die Anmeldung zur Fahrt (`src/content/registration.json`). Sind alle Prüfungen grün, wird er automatisch übernommen und veröffentlicht (#24, #35, `docs/betrieb.md`).',
    ].join('\n'),
  });
  return { number: pull.number, url: pull.html_url, branch };
}

/**
 * Schließt den eigenen, gerade angelegten Pull Request, weil `winner` früher da war (#80). Scheitert das Schließen, wirft
 * es, und beide bleiben offen (S6). Geschlossen wird zuerst, damit niemand unnötig lange auf ihm weiterarbeitet (S5).
 */
async function closeLatePull(api: GitHubApi, late: { number: number; branch: string }, winner: number) {
  await api('PATCH', `/repos/${REPO}/pulls/${late.number}`, { state: 'closed' });
  const body = `Automatisch geschlossen: Gleichzeitig wurde #${winner} aus dem Bearbeitungsbereich angelegt. Diese Änderung ist nicht übernommen; Hinweis in \`/redaktion\` (#80).`;
  // Ab hier steht fest, dass die Änderung nicht online geht, und das meldet das Speichern (S15). Fehlt danach nur der
  // Kommentar oder bleibt der Zweig liegen, wäre eine Fehlermeldung falsch; deshalb werden diese Fehler übergangen.
  await Promise.allSettled([
    api('POST', `/repos/${REPO}/issues/${late.number}/comments`, { body }),
    api('DELETE', `/repos/${REPO}/git/refs/heads/${late.branch}`),
  ]);
}

/**
 * Die Nummer eines offenen Pull Requests des Bearbeitungsbereichs, der vor `number` angelegt wurde, sonst `undefined`
 * (#80). Antwortet GitHub nicht, wird einmal wiederholt und dann „keiner“ angenommen: Der eigene ist schon angelegt und
 * geht online, eine Fehlermeldung wäre für alle falsch, die allein speichern (unabhängige Prüfung, Befund 1).
 */
async function earlierPull(api: GitHubApi, number: number): Promise<number | undefined> {
  const pulls = await openEditorPulls(api).catch(() => openEditorPulls(api)).catch(() => []);
  const oldest = pulls.at(-1)?.number;
  return oldest !== undefined && oldest < number ? oldest : undefined;
}

/**
 * Speichert die Änderung als neuen Pull Request auf `parent`; ein schon vorhandener Zweig gleichen Namens heißt S15.
 * Hat jemand anderes fast gleichzeitig auch einen angelegt, bleibt nur der mit der kleinsten Nummer; der eigene wird
 * sonst wieder geschlossen, und es gibt ebenfalls S15 (#80). Nachgesehen wird erst nach dem Anlegen: GitHub vergibt die
 * Nummern nacheinander, also sieht der Spätere den Früheren; davor bliebe immer eine Lücke.
 */
async function saveAsNewPull(api: GitHubApi, parent: string, plan: ChangePlan, login: string): Promise<SaveResult> {
  const commitSha = await createCommit(api, parent, plan, login);
  let own: Awaited<ReturnType<typeof openPull>>;
  try {
    own = await openPull(api, commitSha, login);
  } catch (error) {
    if (isConflict(error)) return { status: 'conflict' };
    throw error;
  }
  // Außerhalb von `try`: Ein 422 beim Schließen heißt nicht „jemand war schneller“, sondern ist ein Fehler (S6).
  const winner = await earlierPull(api, own.number);
  if (winner !== undefined) {
    await closeLatePull(api, own, winner);
    return { status: 'conflict' };
  }
  return { status: 'saved', pullRequest: { number: own.number, url: own.url } };
}

/**
 * Nach dem Weiterschieben des Zweigs: Ist der Pull Request noch offen oder mit dieser Änderung übernommen, ist sie
 * gespeichert. Wurde er kurz davor ohne sie übernommen, läge sie auf einem Zweig, der nie mehr online geht; dann kommt
 * sie in einen neuen Pull Request (#29, S2).
 */
async function confirmPushed(api: GitHubApi, base: Base & { pullRequest: PullRequestInfo }, commitSha: string, plan: ChangePlan, login: string) {
  const { number, url } = base.pullRequest;
  const saved: SaveResult = { status: 'saved', pullRequest: { number, url } };
  const state = await pullState(api, number);
  if (state === 'open') return saved;
  if (state === 'merged' && (await mainIfContent(api, await contentKey(api, commitSha)))) return saved;
  return retryAfterMerge(api, base, plan, login);
}

/** Speichert nach einer Übernahme mitten im Speichern neu auf `main` (#29, S2), sonst `conflict` (S15). */
async function retryAfterMerge(api: GitHubApi, base: Base, plan: ChangePlan, login: string): Promise<SaveResult> {
  const parent = await parentAfterMerge(api, base);
  return parent ? saveAsNewPull(api, parent, plan, login) : { status: 'conflict' };
}

/**
 * Speichert die Änderungen: auf dem offenen Pull Request des Bearbeitungsbereichs oder in einem neuen, auch wenn der
 * vorige vor oder während des Speicherns übernommen wurde (#29). Hat seit dem Laden jemand anderes gespeichert oder
 * Abschnitte geändert, oder wurde der Pull Request ohne Übernahme geschlossen, wird nichts geschrieben und `conflict`
 * gemeldet (S15). Legt jemand fast gleichzeitig den ersten Pull Request an, kann der eigene kurz entstehen und wird
 * wieder geschlossen, ebenfalls mit `conflict` (#80, `saveAsNewPull`). `base` kommt aus dem Browser; geschrieben wird trotzdem nur auf Stände und Zweige, die GitHub selbst
 * nennt, und nur Inhalte (#43, S4); ein Plan mit anderen Dateien wirft `OutsideSectionsError`.
 */
export async function saveChanges(api: GitHubApi, base: Base, plan: ChangePlan, login: string): Promise<SaveResult> {
  assertOnlySections(plan);
  const target = await currentTarget(api, base);
  if (!target) return { status: 'conflict' };
  if (!target.branch || !base.pullRequest) return saveAsNewPull(api, target.parent, plan, login);
  const commitSha = await createCommit(api, target.parent, plan, login);
  try {
    // Ohne „force“ lehnt GitHub ab, wenn der Zweig inzwischen weiter ist; so geht nichts verloren.
    await api('PATCH', `/repos/${REPO}/git/refs/heads/${target.branch}`, { sha: commitSha, force: false });
  } catch (error) {
    if (!isConflict(error)) throw error;
    // Jemand war schneller (S15), oder der Zweig ist nach der Übernahme schon gelöscht (#29, S2).
    return retryAfterMerge(api, base, plan, login);
  }
  return confirmPushed(api, { ...base, pullRequest: base.pullRequest }, commitSha, plan, login);
}
