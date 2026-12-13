// Kleines Programm bei Cloudflare vor den Dateien der Seite (Issue #2, NFA-01).
// Es leitet www auf die Hauptadresse um, damit die Seite nur eine Adresse hat, übernimmt für den
// Bearbeitungsbereich /redaktion den Teil der Anmeldung über GitHub, der einen geheimen Schlüssel braucht (#23), lädt
// und speichert dort mit dem Zugang der GitHub App für alle auf der Liste (#43, src/lib/redaktion/editor-server.ts) und
// nimmt die Anmeldung zur Fahrt mit Mail-Bestätigung (#34, src/lib/registration/handler.ts).
// Alles andere liefern die gebauten Dateien aus. So steht beides im Repo statt als Einstellung bei Cloudflare.
// Jede Antwort bekommt die Sicherheitsangaben der Seite (#50, src/lib/security-headers.ts).

import { createEditorServer, type EditorEnv } from './lib/redaktion/editor-server.ts';
import { createRegistration, type RegistrationEnv, type RegistrationOptions } from './lib/registration/handler.ts';
import { withSecurityHeaders } from './lib/security-headers.ts';

/**
 * Was Cloudflare dem Programm mitgibt: die gebauten Dateien als `ASSETS` (wrangler.jsonc), Speicher und Schlüssel für
 * die Anmeldung zur Fahrt (RegistrationEnv, docs/betrieb.md, Schritt F) und, sobald Sebastian die Anmeldung in
 * /redaktion eingerichtet hat, Kennung, geheimen Schlüssel und privaten Schlüssel der GitHub App sowie die Liste der
 * Mitpflegenden (EditorEnv, docs/betrieb.md, Schritt D und „Eine Person freischalten“).
 */
interface Env extends RegistrationEnv, EditorEnv {
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}

/** Wie das Programm gebaut wird; Tests ersetzen die Uhr, die Anmeldung zur Fahrt und den Weg zu GitHub. */
export interface WorkerOptions extends RegistrationOptions {
  /** Anfragen von /redaktion an GitHub (#43); im Betrieb das normale `fetch`. */
  editorFetch?: typeof fetch;
}

const WWW_PREFIX = 'www.';

/** Leitet zur Anmeldeseite von GitHub weiter; ohne Einrichtung zurück zu /redaktion mit Hinweis. */
function startLogin(url: URL, env: Env): Response {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return Response.redirect(`${url.origin}/redaktion?fehler=einrichtung`, 302);
  const target = new URL('https://github.com/login/oauth/authorize');
  target.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  target.searchParams.set('redirect_uri', `${url.origin}/redaktion`);
  // Den Zufallswert prüft /redaktion nach der Rückkehr, damit keine fremde Seite eine Anmeldung unterschieben kann.
  target.searchParams.set('state', url.searchParams.get('state') ?? '');
  return Response.redirect(target.toString(), 302);
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * Tauscht den Code, mit dem GitHub nach der Anmeldung zurückschickt, gegen einen Zugang für den Browser. Nur von der
 * eigenen Seite aus; der geheime Schlüssel geht nur an GitHub und nie an den Browser.
 */
async function exchangeCode(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.headers.get('origin') !== url.origin) return json(403, { error: 'Nur von der eigenen Seite.' });
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return json(503, { error: 'Die Anmeldung ist noch nicht eingerichtet.' });
  const { code } = (await request.json().catch(() => ({}))) as { code?: unknown };
  if (typeof code !== 'string' || !code) return json(400, { error: 'Der Code von GitHub fehlt.' });
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'scpp-homepage' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/redaktion`,
    }),
  });
  const answer = (await response.json().catch(() => ({}))) as { access_token?: unknown };
  if (!response.ok || typeof answer.access_token !== 'string') return json(400, { error: 'GitHub hat die Anmeldung abgelehnt.' });
  return json(200, { token: answer.access_token });
}

/**
 * Baut das Programm. Tests geben eigene Einstellungen der Anmeldung, eine feste Uhrzeit und ein nachgebautes GitHub
 * mit; im Betrieb gelten `src/content/registration.json`, die echte Uhrzeit und das echte GitHub.
 */
export function createWorker(options: WorkerOptions = {}) {
  const handleRegistration = createRegistration(options);
  const handleEditor = createEditorServer(options.editorFetch ?? ((input, init) => fetch(input, init)));
  /**
   * Leitet www dauerhaft auf die verschlüsselte Hauptadresse um, übernimmt Anmeldung, Laden und Speichern für
   * /redaktion (#23, #43) und die Anmeldung zur Fahrt (#34); sonst die Seite.
   */
  async function answer(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname.startsWith(WWW_PREFIX)) {
      url.hostname = url.hostname.slice(WWW_PREFIX.length);
      // Immer https, auch wenn jemand http://www… eintippt (NFA-01), unabhängig von Einstellungen bei Cloudflare.
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/redaktion/anmelden' && request.method === 'GET') return startLogin(url, env);
    if (url.pathname === '/redaktion/token' && request.method === 'POST') return exchangeCode(request, url, env);
    const editor = await handleEditor(request, url, env);
    if (editor) return editor;
    return (await handleRegistration(request, url, env)) ?? env.ASSETS.fetch(request);
  }

  return {
    /** Antwortet wie `answer`, immer mit den Sicherheitsangaben (#50). */
    async fetch(request: Request, env: Env): Promise<Response> {
      return withSecurityHeaders(await answer(request, env));
    },
  };
}

export default createWorker();
