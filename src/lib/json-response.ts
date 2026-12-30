/**
 * Antwort des Programms bei Cloudflare als JSON, z. B. an /redaktion. Nie zwischengespeichert, weil sie einen Zugang
 * oder den gerade gültigen Stand enthalten kann.
 */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
