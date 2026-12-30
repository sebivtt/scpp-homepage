// Nachgebautes GitHub für die Tests des Bearbeitungsbereichs (SPT-02 Teil B, Issue #23). Es kennt nur die Teile der
// Schnittstelle, die `/redaktion` braucht, und hält Dateien, Zweige und Pull Requests im Speicher. So lassen sich die
// Szenarien ohne echtes GitHub-Konto prüfen; Unit-Tests rufen `handle` direkt auf, die Rauchtests über `page.route`.
// Alle Personen sind erfunden (Anna, Dirk, Erika, Ben: mit Schreibrecht; Carla: GitHub-Konto ohne Schreibrecht);
// `sebivtt` steht für Sebastian, dem das Repo gehört. Seit #43 schreibt nur noch die GitHub App (Zugang `APP_TOKEN`);
// das Programm bei Cloudflare holt ihn sich mit dem erfundenen Schlüssel aus `test-app-key.ts`.
// Bilddateien (#33) liegen als Text `binary:<Base64>` in den Dateien; `imageOn` gibt sie als Bytes zurück.
// Commits können wie bei Git zwei Vorgänger haben; so lässt sich nachstellen, dass der Bearbeitungsbereich den Stand
// von `main` in den offenen Vorschlag holt (#42). Prüfergebnisse (Check Runs) lassen sich an einen Stand hängen; lesen
// darf sie nur ein Zugang der App mit dem Recht „Checks: Read-only“ (#60).
// Pull Requests lassen sich schließen und kommentieren und Zweige löschen, wie es der Bearbeitungsbereich beim
// gleichzeitigen ersten Speichern tut (#80).
import { createHash, verify } from 'node:crypto';
import { REPO } from '../../src/lib/redaktion/github.ts';
import { TEST_APP_CLIENT_ID, TEST_APP_CLIENT_SECRET, testAppPublicKey } from './test-app-key.ts';

const SECTIONS = 'src/content/sections/';
const REGISTRATION = 'src/content/registration.json';

/** Wer sich mit welchem Schlüssel meldet und ob er im Repo schreiben darf. */
export const USERS: Record<string, { login: string; push: boolean }> = {
  'token-anna': { login: 'anna-beispiel', push: true },
  'token-dirk': { login: 'dirk-beispiel', push: true },
  'token-erika': { login: 'erika-beispiel', push: true },
  'token-ben': { login: 'ben-beispiel', push: true },
  'token-carla': { login: 'carla-beispiel', push: false },
  'token-sebastian': { login: 'sebivtt', push: true },
};

/**
 * Zugänge, die nicht aus der Anmeldung bei `/redaktion` stammen, etwa ein persönlicher Schlüssel von Anna oder der Zugang
 * einer anderen App. GitHub nennt dazu die Person, die App kennt sie aber nicht (unabhängige Prüfung zu #43, Befund 1).
 */
const FOREIGN_TOKENS: Record<string, { login: string; push: boolean }> = {
  'token-anna-fremd': { login: 'anna-beispiel', push: false },
};

/** Zugang, den GitHub der App für dieses Repo ausstellt (#43); er gehört keiner Person. */
export const APP_TOKEN = 'ghs-app-beispiel';
/** Rechte, die Sebastian der App gegeben hat (`docs/betrieb.md`, Schritt D1); ohne `checks` wie vor #60. */
export const APP_PERMISSIONS: Record<string, 'read' | 'write'> = { contents: 'write', pull_requests: 'write', checks: 'read', metadata: 'read' };
const APP_USER = { login: 'scpp-redaktion[bot]', push: true };
const INSTALLATION_ID = 4711;

/** Ob `jwt` eine gültige Anmeldung der erfundenen App ist: richtig unterschrieben, richtige App, höchstens 10 Minuten gültig. */
function isAppJwt(jwt: string, now = Date.now() / 1000) {
  const [header, payload, signature] = jwt.split('.');
  if (!header || !payload || !signature) return false;
  if (!verify('RSA-SHA256', Buffer.from(`${header}.${payload}`), testAppPublicKey, Buffer.from(signature, 'base64url'))) return false;
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { iss?: unknown; iat?: number; exp?: number };
  const { alg } = JSON.parse(Buffer.from(header, 'base64url').toString()) as { alg?: string };
  return alg === 'RS256' && claims.iss === TEST_APP_CLIENT_ID && Number(claims.exp) > now && Number(claims.exp) - Number(claims.iat) <= 600;
}

interface Commit {
  sha: string;
  /** Vorgänger; der erste ist der Stand, auf dem der Commit aufbaut, ein zweiter der hineingeholte (#42). */
  parents: string[];
  files: Map<string, string>;
  message: string;
}

/** Ein Prüfergebnis an einem Stand, wie GitHub es nennt (#60). */
export interface CheckRun {
  name: string;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion?: 'success' | 'failure' | 'neutral' | 'cancelled' | 'skipped' | 'timed_out' | 'action_required' | 'startup_failure';
}

interface Pull {
  number: number;
  head: string;
  title: string;
  body: string;
  user: string;
  state: 'open' | 'closed';
  merged: boolean;
  /** Kommentare unter dem Pull Request, ältere zuerst (#80). */
  comments: string[];
}

const sha = (text: string) => createHash('sha1').update(text).digest('hex');
const toBase64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');
const BINARY = 'binary:';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, accept, x-github-api-version',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...CORS } });
}

/**
 * Erzeugt ein GitHub mit den angegebenen Dateien auf `main` (Pfad im Repo → Inhalt). Mit `lagPullHeads` meldet die
 * Liste der Pull Requests den Stand eines Zweigs noch einen Schritt zu alt, wie das echte GitHub kurz nach einem
 * Push (unabhängige Prüfung zu #23, Befund 5). Mit `refuseWorkflowUpdates` lehnt GitHub das Weiterschieben eines Zweigs ab,
 * wenn sich dabei Dateien unter `.github/workflows/` ändern; so verhält es sich beim Zugang einer GitHub App ohne das
 * Recht „Workflows“ (unabhängige Prüfung zu #42, Befund 3). `appPermissions` sind die Rechte der App; verlangt das
 * Programm mehr, lehnt GitHub den Zugang mit 422 ab (#60, S7).
 */
export function createFakeGitHub(
  initialFiles: Record<string, string | Uint8Array>,
  options: { lagPullHeads?: boolean; refuseWorkflowUpdates?: boolean; appPermissions?: Record<string, 'read' | 'write'> } = {},
) {
  const granted = options.appPermissions ?? APP_PERMISSIONS;
  /** Zugänge der App und ihre Rechte: einer zum Laden und Speichern, einer nur für Prüfergebnisse (#60). */
  const appTokens = new Map<string, Record<string, string>>();
  /** Prüfergebnisse je Stand, ältere zuerst; ein neuer Lauf derselben Prüfung kommt hinten dazu (#60, S6). */
  const checkRuns = new Map<string, CheckRun[]>();
  /** Antwortet GitHub auf die Frage nach Prüfergebnissen nicht, z. B. wegen einer Störung (#60, S7)? */
  let checkRunsDown = false;
  const commits = new Map<string, Commit>();
  const trees = new Map<string, Map<string, string>>();
  const blobs = new Map<string, string>();
  const refs = new Map<string, string>();
  const previousRefs = new Map<string, string>();
  const expired = new Set<string>();
  const pulls: Pull[] = [];
  /** Jede Anfrage als „METHODE pfad“, damit Tests sehen, was der Bearbeitungsbereich tut. */
  const requests: string[] = [];
  /** Jede schreibende Anfrage als „Konto METHODE pfad“: So sehen Tests, mit wessen Zugang geschrieben wurde (#43). */
  const writes: string[] = [];
  /** Was das Programm beim Ausstellen des Zugangs der App verlangt hat (Repos und Rechte, #43). */
  const appTokenRequests: unknown[] = [];
  /**
   * Läuft vor jeder Anfrage; so lässt sich etwas genau zwischen zwei Schritten des Speicherns einschieben (#29, S2), auch
   * das ganze Speichern einer anderen Person (#80): Die Anfrage wartet, bis es fertig ist.
   */
  let beforeRequest: ((request: string) => void | Promise<void>) | undefined;
  /** Mit welchem Fehler GitHub Anfragen („METHODE pfad“) ablehnt, die auf das Muster passen (#80, S6). */
  let refusal: { pattern: RegExp; status: number; times: number } | undefined;

  function addCommit(files: Map<string, string>, message: string, ...parents: (string | undefined)[]) {
    const known = parents.filter((parent): parent is string => parent !== undefined);
    const commit: Commit = { sha: sha(`${known.join(',')}|${message}|${[...files].join('|')}|${commits.size}`), parents: known, files, message };
    commits.set(commit.sha, commit);
    return commit;
  }

  function sectionsTree(files: Map<string, string>) {
    const entries = new Map([...files].filter(([path]) => path.startsWith(SECTIONS)));
    const treeSha = sha(`tree|${[...entries].sort().join('|')}`);
    trees.set(treeSha, entries);
    return treeSha;
  }

  /** Alle Vorgänger eines Commits samt ihm selbst, die nächsten zuerst. */
  function ancestors(start: string): string[] {
    const seen: string[] = [];
    const queue = [start];
    for (let current = queue.shift(); current !== undefined; current = queue.shift()) {
      if (seen.includes(current)) continue;
      seen.push(current);
      queue.push(...(commits.get(current)?.parents ?? []));
    }
    return seen;
  }

  const isAncestor = (ancestor: string, start: string) => ancestors(start).includes(ancestor);

  /** Ob sich zwischen zwei Ständen eine Datei unter `.github/workflows/` unterscheidet. */
  function changesWorkflows(from: string, to: string) {
    const [a, b] = [commits.get(from)?.files ?? new Map<string, string>(), commits.get(to)?.files ?? new Map<string, string>()];
    const paths = [...a.keys(), ...b.keys()].filter((path) => path.startsWith('.github/workflows/'));
    return paths.some((path) => a.get(path) !== b.get(path));
  }

  const asStored = (content: string | Uint8Array) =>
    typeof content === 'string' ? content : `${BINARY}${Buffer.from(content).toString('base64')}`;
  refs.set('main', addCommit(new Map(Object.entries(initialFiles).map(([path, content]) => [path, asStored(content)])), 'Anfang').sha);

  const routes: [string, RegExp, (match: RegExpMatchArray, body: Record<string, unknown>, user: { login: string; push: boolean }, url: URL) => Response][] = [
    ['GET', /^\/user$/, (_m, _b, user) => json(200, { login: user.login })],
    ['GET', /^\/repos\/[^/]+\/[^/]+$/, (_m, _b, user) => json(200, { full_name: REPO, permissions: { push: user.push, pull: true } })],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/pulls$/, () => json(200, pulls.filter((pull) => pull.state === 'open').map(pullJson))],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/pulls\/(\d+)$/, (m) => {
      const pull = pulls.find((candidate) => candidate.number === Number(m[1]));
      return pull ? json(200, pullJson(pull)) : json(404, { message: 'Not Found' });
    }],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/git\/ref\/heads\/(.+)$/, (m) => {
      const target = refs.get(m[1]);
      return target ? json(200, { ref: `refs/heads/${m[1]}`, object: { sha: target } }) : json(404, { message: 'Not Found' });
    }],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/contents\/src\/content$/, (_m, _b, _u, url) => {
      const commit = commits.get(url.searchParams.get('ref') ?? '');
      if (!commit) return json(404, { message: 'No commit found' });
      const entries = [{ name: 'sections', path: 'src/content/sections', type: 'dir', sha: sectionsTree(commit.files) }];
      // Die Einstellungen der Anmeldung (#35) liegen als Datei daneben; GitHub nennt dazu die Kennung ihres Inhalts.
      const registration = commit.files.get(REGISTRATION);
      if (registration !== undefined) {
        blobs.set(sha(registration), registration);
        entries.push({ name: 'registration.json', path: REGISTRATION, type: 'file', sha: sha(registration) });
      }
      return json(200, entries);
    }],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/git\/trees\/([0-9a-f]+)$/, (m) => {
      const entries = trees.get(m[1]);
      if (!entries) return json(404, { message: 'Not Found' });
      return json(200, {
        sha: m[1],
        tree: [...entries].map(([path, text]) => {
          blobs.set(sha(text), text);
          return { path: path.slice(SECTIONS.length), type: 'blob', mode: '100644', sha: sha(text) };
        }),
      });
    }],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/git\/blobs\/([0-9a-f]+)$/, (m) => {
      const text = blobs.get(m[1]);
      return text === undefined ? json(404, { message: 'Not Found' }) : json(200, { content: toBase64(text), encoding: 'base64' });
    }],
    // Vergleich zweier Stände; der Bearbeitungsbereich braucht nur den gemeinsamen Vorgänger (#42).
    ['GET', /^\/repos\/[^/]+\/[^/]+\/compare\/([0-9a-f]+)\.\.\.([0-9a-f]+)$/, (m) => {
      if (!commits.has(m[1]) || !commits.has(m[2])) return json(404, { message: 'Not Found' });
      const base = ancestors(m[2]).find((candidate) => isAncestor(candidate, m[1]));
      return json(200, { merge_base_commit: { sha: base } });
    }],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/git\/commits\/([0-9a-f]+)$/, (m) => {
      const commit = commits.get(m[1]);
      if (!commit) return json(404, { message: 'Not Found' });
      trees.set(`root-${commit.sha}`, commit.files);
      return json(200, { sha: commit.sha, tree: { sha: `root-${commit.sha}` } });
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/blobs$/, (_m, body) => {
      if (body.encoding !== 'base64') return json(422, { message: 'nur base64 nachgebaut' });
      const stored = `${BINARY}${String(body.content)}`;
      blobs.set(sha(stored), stored);
      return json(201, { sha: sha(stored) });
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/trees$/, (_m, body) => {
      const files = new Map(trees.get(String(body.base_tree)) ?? []);
      for (const entry of body.tree as { path: string; content?: string; sha?: string | null }[]) {
        if (entry.sha === null) {
          if (!files.has(entry.path)) return json(422, { message: `path ${entry.path} not in tree` });
          files.delete(entry.path);
        } else if (entry.sha) {
          const blob = blobs.get(entry.sha);
          if (blob === undefined) return json(422, { message: `blob ${entry.sha} not found` });
          files.set(entry.path, blob);
        } else files.set(entry.path, entry.content ?? '');
      }
      const id = `tree-${sha([...files].join('|'))}`;
      trees.set(id, files);
      return json(201, { sha: id });
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/commits$/, (_m, body) => {
      const files = trees.get(String(body.tree));
      if (!files) return json(422, { message: 'tree not found' });
      const commit = addCommit(files, String(body.message), ...(body.parents as string[]));
      return json(201, { sha: commit.sha });
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/refs$/, (_m, body) => {
      const name = String(body.ref).replace(/^refs\/heads\//, '');
      if (refs.has(name)) return json(422, { message: 'Reference already exists' });
      refs.set(name, String(body.sha));
      return json(201, { ref: body.ref, object: { sha: body.sha } });
    }],
    ['PATCH', /^\/repos\/[^/]+\/[^/]+\/git\/refs\/heads\/(.+)$/, (m, body) => {
      const current = refs.get(m[1]);
      if (!current) return json(422, { message: 'Reference does not exist' });
      if (!body.force && !isAncestor(current, String(body.sha))) return json(422, { message: 'Update is not a fast forward' });
      if (options.refuseWorkflowUpdates && changesWorkflows(current, String(body.sha))) {
        return json(422, { message: 'refusing to allow a GitHub App to create or update workflow without `workflows` permission' });
      }
      previousRefs.set(m[1], current);
      refs.set(m[1], String(body.sha));
      return json(200, { ref: `refs/heads/${m[1]}`, object: { sha: body.sha } });
    }],
    // Prüfergebnisse eines Stands; wie bei GitHub ohne `filter=all` nur das neueste je Prüfung (#60, S6).
    ['GET', /^\/repos\/[^/]+\/[^/]+\/commits\/([0-9a-f]+)\/check-runs$/, (m, _b, _u, url) => {
      const runs = checkRuns.get(m[1]) ?? [];
      const latest = url.searchParams.get('filter') === 'all' ? runs : runs.filter((run, index) => !runs.slice(index + 1).some((later) => later.name === run.name));
      const shown = latest.slice(0, Number(url.searchParams.get('per_page') ?? 30));
      return json(200, { total_count: latest.length, check_runs: shown.map((run) => ({ ...run, conclusion: run.conclusion ?? null, head_sha: m[1] })) });
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/pulls$/, (_m, body, user) => {
      if (!refs.has(String(body.head))) return json(422, { message: 'head not found' });
      const pull: Pull = {
        number: 100 + pulls.length,
        head: String(body.head),
        title: String(body.title),
        body: String(body.body ?? ''),
        user: user.login,
        state: 'open',
        merged: false,
        comments: [],
      };
      pulls.push(pull);
      return json(201, pullJson(pull));
    }],
    // Schließen ohne Übernahme, Kommentar und Löschen des Zweigs (#80).
    ['PATCH', /^\/repos\/[^/]+\/[^/]+\/pulls\/(\d+)$/, (m, body) => {
      const pull = pulls.find((candidate) => candidate.number === Number(m[1]));
      if (!pull) return json(404, { message: 'Not Found' });
      if (body.state === 'closed') pull.state = 'closed';
      return json(200, pullJson(pull));
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/issues\/(\d+)\/comments$/, (m, body) => {
      const pull = pulls.find((candidate) => candidate.number === Number(m[1]));
      if (!pull) return json(404, { message: 'Not Found' });
      pull.comments.push(String(body.body));
      return json(201, { id: pull.comments.length });
    }],
    ['DELETE', /^\/repos\/[^/]+\/[^/]+\/git\/refs\/heads\/(.+)$/, (m) =>
      refs.delete(m[1]) ? new Response(null, { status: 204, headers: CORS }) : json(422, { message: 'Reference does not exist' })],
  ];

  function pullJson(pull: Pull) {
    return {
      number: pull.number,
      state: pull.state,
      merged: pull.merged,
      title: pull.title,
      html_url: `https://github.com/${REPO}/pull/${pull.number}`,
      user: { login: pull.user },
      head: {
        ref: pull.head,
        sha: (options.lagPullHeads && previousRefs.get(pull.head)) || refs.get(pull.head),
        repo: { full_name: REPO },
      },
      base: { ref: 'main' },
    };
  }

  /** Wem ein Zugang gehört: der App, einer erfundenen Person oder, abgelaufen oder unbekannt, niemandem. */
  const userFor = (token: string) => (appTokens.has(token) ? APP_USER : expired.has(token) ? undefined : (USERS[token] ?? FOREIGN_TOKENS[token]));

  /**
   * Was ein Zugang der App mit seinen Rechten nicht darf, als Antwort wie bei GitHub (403); sonst `undefined`.
   * Prüfergebnisse nur mit `checks`, alles andere nur mit Inhalten oder Pull Requests (#60).
   */
  function refusedForApp(request: Request, url: URL, token: string): Response | undefined {
    const rights = appTokens.get(token);
    if (!rights) return undefined;
    const refused = json(403, { message: 'Resource not accessible by integration' });
    if (url.pathname.endsWith('/check-runs')) {
      if (checkRunsDown) return json(502, { message: 'Server Error' });
      return rights.checks ? undefined : refused;
    }
    return rights.contents || rights.pull_requests ? undefined : refused;
  }

  /** Die Ablehnung, die ein Test mit `refuse` für diese Anfrage bestellt hat; sonst `undefined` (#80). */
  function refusedByTest(request: string): Response | undefined {
    if (!refusal || refusal.times <= 0 || !refusal.pattern.test(request)) return undefined;
    refusal.times -= 1;
    return json(refusal.status, { message: 'Abgelehnt' });
  }

  /** Beantwortet eine Anfrage an `https://api.github.com` wie GitHub, soweit nachgebaut. */
  async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    requests.push(`${request.method} ${url.pathname}`);
    await beforeRequest?.(`${request.method} ${url.pathname}`);
    const refused = refusedByTest(`${request.method} ${url.pathname}`);
    if (refused) return refused;
    // Wie beim echten GitHub: Ohne Header `user-agent` lehnt es jede Anfrage ab. Browser und Node setzen ihn beim
    // Abschicken selbst, das Programm bei Cloudflare nicht (#62); hier kommt die Anfrage ohne diesen Zusatz an.
    if (!request.headers.get('user-agent')) {
      return json(403, { message: 'Request forbidden by administrative rules. Please make sure your request has a User-Agent header' });
    }
    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
    const app = await appLogin(request, url, token);
    if (app) return app;
    const user = userFor(token);
    if (!user) return json(401, { message: 'Bad credentials' });
    // Wie beim echten GitHub: Der Zugang einer App gehört keiner Person, nach ihr fragen geht nicht.
    if (user === APP_USER && url.pathname === '/user') return json(403, { message: 'Resource not accessible by integration' });
    return refusedForApp(request, url, token) ?? answerFor(request, url, user);
  }

  /** Beantwortet eine Anfrage einer bekannten Person oder der App über die nachgebauten Wege. */
  async function answerFor(request: Request, url: URL, user: { login: string; push: boolean }): Promise<Response> {
    const writing = request.method !== 'GET';
    const body = writing && request.method !== 'DELETE' ? ((await request.json()) as Record<string, unknown>) : {};
    if (writing) writes.push(`${user.login} ${request.method} ${url.pathname}`);
    if (writing && !user.push) return json(404, { message: 'Not Found' });
    for (const [method, pattern, answer] of routes) {
      const match = url.pathname.match(pattern);
      if (method === request.method && match) return answer(match, body, user, url);
    }
    return json(404, { message: `Nicht nachgebaut: ${request.method} ${url.pathname}` });
  }

  /**
   * Die zwei Schritte, mit denen sich die App anmeldet (#43): Installation im Repo finden, dann einen Zugang dafür
   * holen. Beides nur mit einer gültigen, mit dem Schlüssel der App unterschriebenen Anmeldung; sonst `undefined`.
   */
  async function appLogin(request: Request, url: URL, token: string): Promise<Response | undefined> {
    if (request.method === 'POST' && url.pathname === `/applications/${TEST_APP_CLIENT_ID}/token`) return checkToken(request);
    const installation = request.method === 'GET' && url.pathname === `/repos/${REPO}/installation`;
    const tokenRequest = request.method === 'POST' && url.pathname === `/app/installations/${INSTALLATION_ID}/access_tokens`;
    if (!installation && !tokenRequest) return undefined;
    if (!isAppJwt(token)) return json(401, { message: 'A JSON web token could not be decoded' });
    if (installation) return json(200, { id: INSTALLATION_ID });
    const asked = (await request.json()) as { permissions?: Record<string, string> };
    appTokenRequests.push(asked);
    const wanted = asked.permissions ?? granted;
    const allowed = Object.entries(wanted).every(([name, level]) => granted[name] === 'write' || (granted[name] === 'read' && level === 'read'));
    if (!allowed) return json(422, { message: 'The permissions requested are not granted to this installation.' });
    // Der erste Zugang heißt wie bisher; jeder weitere bekommt eine Nummer, damit seine Rechte unterscheidbar sind.
    const issued = appTokens.size === 0 ? APP_TOKEN : `${APP_TOKEN}-${appTokens.size}`;
    appTokens.set(issued, wanted);
    return json(201, { token: issued, expires_at: new Date(Date.now() + 3_600_000).toISOString() });
  }

  /**
   * Prüft wie GitHub, ob ein Zugang aus der Anmeldung bei der App stammt und noch gilt; nur mit Client ID und geheimem
   * Schlüssel der App (#43, Befund 1). Unbekannte, fremde und abgelaufene Zugänge ergeben 404.
   */
  async function checkToken(request: Request): Promise<Response> {
    const expected = `Basic ${Buffer.from(`${TEST_APP_CLIENT_ID}:${TEST_APP_CLIENT_SECRET}`).toString('base64')}`;
    if (request.headers.get('authorization') !== expected) return json(401, { message: 'Bad credentials' });
    const { access_token: token } = (await request.json()) as { access_token?: string };
    const user = token && !expired.has(token) ? USERS[token] : undefined;
    return user ? json(200, { token, user: { login: user.login } }) : json(404, { message: 'Not Found' });
  }

  /** Dateien auf einem Zweig (Pfad → Inhalt). */
  function filesOn(branch: string) {
    return Object.fromEntries(commits.get(refs.get(branch) ?? '')?.files ?? []);
  }

  function findPull(number: number) {
    const pull = pulls.find((candidate) => candidate.number === number);
    if (!pull) throw new Error(`Pull Request ${number} gibt es nicht`);
    return pull;
  }

  /**
   * Ein Pull Request wird übernommen (von Sebastian oder automatisch, #24): `main` bekommt dessen Stand, der Pull
   * Request ist zu. Mit `deleteBranch` löscht GitHub danach den Zweig, wie bei der Einstellung „Automatically delete
   * head branches“.
   */
  function mergePull(number: number, options: { deleteBranch?: boolean } = {}) {
    const pull = findPull(number);
    const head = commits.get(refs.get(pull.head) ?? '');
    refs.set('main', addCommit(new Map(head?.files), `Merge #${number}`, refs.get('main'), refs.get(pull.head)).sha);
    pull.state = 'closed';
    pull.merged = true;
    if (options.deleteBranch) refs.delete(pull.head);
  }

  /** Sebastian schließt einen Pull Request, ohne ihn zu übernehmen. */
  function closePull(number: number) {
    findPull(number).state = 'closed';
  }

  /**
   * Jemand ändert eine Datei direkt auf `main` (z. B. Sebastian über einen eigenen Pull Request); `undefined` löscht
   * sie (#42, S4).
   */
  function changeMain(path: string, content: string | undefined) {
    const files = new Map(commits.get(refs.get('main') ?? '')?.files);
    if (content === undefined) files.delete(path);
    else files.set(path, content);
    refs.set('main', addCommit(files, `Änderung an ${path}`, refs.get('main')).sha);
  }

  /** Jemand speichert eine Datei direkt auf einem Zweig, z. B. genau zwischen zwei Schritten des Holens (#42). */
  function changeBranch(branch: string, path: string, content: string) {
    const files = new Map(commits.get(refs.get(branch) ?? '')?.files);
    files.set(path, content);
    refs.set(branch, addCommit(files, `Änderung an ${path}`, refs.get(branch)).sha);
  }

  /** Eine Bilddatei auf einem Zweig als Bytes, oder `undefined`, wenn es sie dort nicht gibt. */
  function imageOn(branch: string, path: string) {
    const stored = filesOn(branch)[path];
    return stored?.startsWith(BINARY) ? Buffer.from(stored.slice(BINARY.length), 'base64') : undefined;
  }

  /** Hängt ein Prüfergebnis an den aktuellen Stand eines Zweigs, wie es ein Lauf der Prüfungen täte (#60). */
  function addCheckRun(branch: string, run: CheckRun) {
    const head = refs.get(branch);
    if (!head) throw new Error(`Zweig ${branch} gibt es nicht`);
    checkRuns.set(head, [...(checkRuns.get(head) ?? []), run]);
  }

  return {
    handle,
    addCheckRun,
    /** Ab jetzt antwortet GitHub auf die Frage nach Prüfergebnissen mit einem Fehler (`true`) oder wieder normal (#60, S7). */
    setCheckRunsDown: (down: boolean) => {
      checkRunsDown = down;
    },
    filesOn,
    imageOn,
    mergePull,
    closePull,
    changeMain,
    changeBranch,
    /** Setzt, was vor jeder weiteren Anfrage passiert (`undefined`: nichts). */
    setBeforeRequest: (hook: typeof beforeRequest) => {
      beforeRequest = hook;
    },
    /** Ab jetzt lehnt GitHub Anfragen, die auf `pattern` passen, mit `status` ab, höchstens `times`-mal (#80, S6). */
    refuse: (pattern: RegExp, status: number, times = Infinity) => {
      refusal = { pattern, status, times };
    },
    requests,
    writes,
    appTokenRequests,
    openPulls: () => pulls.filter((pull) => pull.state === 'open').map(pullJson),
    pullBody: (number: number) => pulls.find((pull) => pull.number === number)?.body ?? '',
    /** Alle Pull Requests, auch geschlossene, mit Zweig, Zustand und Kommentaren (#80). */
    allPulls: () => pulls.map(({ number, head, state, merged, comments }) => ({ number, head, state, merged, comments: [...comments] })),
    /** Die Nachricht des letzten Schritts (Commit) auf einem Zweig. */
    lastMessage: (branch: string) => commits.get(refs.get(branch) ?? '')?.message ?? '',
    branches: () => [...refs.keys()],
    /** Der Zugang läuft ab (nach 8 Stunden beim echten GitHub): Ab jetzt antwortet GitHub darauf mit 401. */
    expireToken: (token: string) => expired.add(token),
  };
}

export type FakeGitHub = ReturnType<typeof createFakeGitHub>;
