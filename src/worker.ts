// Kleines Programm bei Cloudflare vor den Dateien der Seite (Issue #2, NFA-01).
// Es leitet www auf die Hauptadresse um, damit die Seite nur eine Adresse hat; alles andere liefern
// die gebauten Dateien aus. So steht die Umleitung im Repo statt als Einstellung bei Cloudflare.

/** Was Cloudflare dem Programm mitgibt: die gebauten Dateien als `ASSETS` (wrangler.jsonc). */
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const WWW_PREFIX = 'www.';

export default {
  /** Leitet Anfragen an www dauerhaft auf die verschlüsselte Hauptadresse um, mit Pfad und Anhang; sonst die Seite. */
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname.startsWith(WWW_PREFIX)) {
      url.hostname = url.hostname.slice(WWW_PREFIX.length);
      // Immer https, auch wenn jemand http://www… eintippt (NFA-01), unabhängig von Einstellungen bei Cloudflare.
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
