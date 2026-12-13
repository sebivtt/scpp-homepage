/**
 * Laden und Speichern für /redaktion im Programm bei Cloudflare (#43). Der Browser schickt den Zugang aus der
 * Anmeldung mit; damit erfragt das Programm bei GitHub nur, wer angemeldet ist und ob der Zugang aus dieser Anmeldung stammt. Steht die Person auf der Liste
 * (`editors.ts`), lädt und speichert es mit dem Zugang der GitHub App (`app-token.ts`) nach denselben Regeln wie
 * bisher (`github.ts`): nur Abschnitte, ihre Bilder und die Anmeldung zur Fahrt, nur auf Zweige `redaktion/…`, nie in
 * `main`, und übernehmen kann es nicht. Geprüft wird bei jeder Anfrage, damit das Austragen aus der Liste ab dem
 * nächsten Veröffentlichen sofort wirkt (S5). Warum so: `docs/entscheidungen.md`, Eintrag zu #43.
 */
import { appApi } from './app-token.ts';
import type { ChangePlan } from './editor.ts';
import { mayEdit } from './editors.ts';
import { checksFailed, GitHubError, loadState, OutsideSectionsError, saveChanges, type Base, type EditorState } from './github.ts';

/** Was das Programm dafür bei Cloudflare braucht (`docs/betrieb.md`, Schritt D und „Eine Person freischalten“). */
export interface EditorEnv {
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  REDAKTION_EDITORS?: string;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const isString = (value: unknown): value is string => typeof value === 'string';
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function isWrite(value: unknown): value is ChangePlan['writes'][number] {
  return isObject(value) && isString(value.path) && isString(value.content) && (value.encoding === undefined || value.encoding === 'base64');
}

function isBase(value: unknown): value is Base {
  if (!isObject(value) || !isString(value.commitSha) || !isString(value.contentKey) || !isString(value.mainContentKey)) return false;
  const pull = value.pullRequest;
  return pull === undefined || (isObject(pull) && Number.isInteger(pull.number) && isString(pull.url) && isString(pull.branch));
}

/** Liest die Anfrage zum Speichern; alles, was nicht die erwartete Form hat, ergibt `undefined` (S4). */
function readSaveRequest(body: unknown): { base: Base; plan: ChangePlan } | undefined {
  if (!isObject(body) || !isBase(body.base) || !isObject(body.plan)) return undefined;
  const { writes, deletes } = body.plan;
  if (!Array.isArray(writes) || !writes.every(isWrite) || !Array.isArray(deletes) || !deletes.every(isString)) return undefined;
  return { base: body.base, plan: { writes, deletes } };
}

/**
 * Wer hinter dem Zugang aus dem Browser steckt. GitHub wird gefragt, ob der Zugang aus der Anmeldung bei dieser App
 * stammt und noch gilt; nur mit Client ID und geheimem Schlüssel der App geht das. So zählt ein anderer Zugang derselben
 * Person nicht, etwa ein persönlicher Schlüssel ohne Ablaufdatum (unabhängige Prüfung zu #43, Befund 1). Ungültig,
 * fremd oder abgelaufen (8 Stunden) ergibt `undefined`.
 */
async function whoIs(token: string, app: { id: string; secret: string }, fetcher: typeof fetch): Promise<string | undefined> {
  const response = await fetcher(`https://api.github.com/applications/${app.id}/token`, {
    method: 'POST',
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Basic ${btoa(`${app.id}:${app.secret}`)}`,
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'scpp-homepage',
    },
    body: JSON.stringify({ access_token: token }),
    cache: 'no-store',
  });
  if (response.status === 404 || response.status === 422) return undefined;
  if (!response.ok) throw new GitHubError(response.status, `GitHub antwortet ${response.status} beim Prüfen des Zugangs.`);
  const { user } = (await response.json()) as { user?: { login?: unknown } };
  return typeof user?.login === 'string' ? user.login : undefined;
}

type AppEnv = Required<Pick<EditorEnv, 'GITHUB_CLIENT_ID' | 'GITHUB_APP_PRIVATE_KEY'>>;

/**
 * Ob der geladene offene Pull Request wegen einer roten Prüfung nicht online geht (#60). Dafür holt das Programm einen
 * eigenen Zugang, der nur Prüfergebnisse lesen darf; so bleibt der Zugang zum Speichern, wie er war. Hat die App das
 * Recht „Checks“ nicht, oder antwortet GitHub nicht, ist das Ergebnis `false`: Ein fehlender Hinweis darf Laden und
 * Bearbeiten nie aufhalten (S7).
 */
async function proposalChecksFailed(state: EditorState, env: AppEnv, fetcher: typeof fetch): Promise<boolean> {
  if (!state.pullRequest) return false;
  try {
    const api = await appApi(env.GITHUB_CLIENT_ID, env.GITHUB_APP_PRIVATE_KEY, fetcher, { checks: 'read' });
    return await checksFailed(api, state.base.commitSha);
  } catch {
    // Absichtlich ohne Meldung: Der Hinweis ist eine Zugabe; ohne ihn geht alles wie vor #60 (S7).
    return false;
  }
}

/** Lädt oder speichert für eine Person, die bearbeiten darf, mit dem Zugang der App. */
async function act(path: string, request: Request, login: string, env: AppEnv, fetcher: typeof fetch) {
  if (path === '/redaktion/laden') {
    const state = await loadState(await appApi(env.GITHUB_CLIENT_ID, env.GITHUB_APP_PRIVATE_KEY, fetcher), login);
    return json(200, { ...state, checksFailed: await proposalChecksFailed(state, env, fetcher) });
  }
  const save = readSaveRequest(await request.json().catch(() => undefined));
  if (!save) return json(400, { error: 'Die Anfrage zum Speichern ist unvollständig.' });
  const api = await appApi(env.GITHUB_CLIENT_ID, env.GITHUB_APP_PRIVATE_KEY, fetcher);
  return json(200, await saveChanges(api, save.base, save.plan, login));
}

/**
 * Beantwortet `POST /redaktion/laden` und `POST /redaktion/speichern`; andere Anfragen ergeben `undefined`. Antworten:
 * 401 bei fehlendem oder abgelaufenem Zugang, 403 mit `login` für alle, die nicht bearbeiten dürfen, 400 bei einer
 * Änderung außerhalb der Inhalte, 503 ohne Schlüssel der App bei Cloudflare, 502, wenn GitHub scheitert.
 */
export function createEditorServer(fetcher: typeof fetch) {
  return async (request: Request, url: URL, env: EditorEnv): Promise<Response | undefined> => {
    if (request.method !== 'POST' || (url.pathname !== '/redaktion/laden' && url.pathname !== '/redaktion/speichern')) return undefined;
    if (request.headers.get('origin') !== url.origin) return json(403, { error: 'Nur von der eigenen Seite.' });
    try {
      return await answer(request, url, env, fetcher);
    } catch (error) {
      if (error instanceof OutsideSectionsError) return json(400, { error: error.message });
      return json(502, { error: error instanceof Error ? error.message : 'GitHub hat nicht geantwortet.' });
    }
  };
}

/** Erkennt die Person, prüft die Liste und die Einrichtung, dann lädt oder speichert es. */
async function answer(request: Request, url: URL, env: EditorEnv, fetcher: typeof fetch): Promise<Response> {
  const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, GITHUB_APP_PRIVATE_KEY } = env;
  if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET || !GITHUB_APP_PRIVATE_KEY) return json(503, { error: 'Das Speichern ist noch nicht eingerichtet.' });
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const login = token ? await whoIs(token, { id: GITHUB_CLIENT_ID, secret: GITHUB_CLIENT_SECRET }, fetcher) : undefined;
  if (!login) return json(401, { error: 'Die Anmeldung ist abgelaufen.' });
  if (!mayEdit(login, env.REDAKTION_EDITORS)) return json(403, { error: 'Nicht zum Bearbeiten freigeschaltet.', login });
  return act(url.pathname, request, login, { GITHUB_CLIENT_ID, GITHUB_APP_PRIVATE_KEY }, fetcher);
}
