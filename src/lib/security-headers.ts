// Sicherheitsangaben der Seite (SPT-02, Issue #50): einziger Ort dafür. Das Programm bei Cloudflare (src/worker.ts)
// hängt sie an jede Antwort, die Testseite der Rauchtests an jede Datei (tests/support/test-site.ts).
//
// Die Content-Security-Policy erlaubt dem Browser Code, Stile, Schriften, Bilder und Verbindungen nur von der eigenen
// Seite. Selbst wenn einmal fremder Code auf die Seite käme, könnte er den Zugang aus /redaktion so nicht an einen
// fremden Server schicken (S3). Der Browser spricht seit #43 nicht mehr selbst mit api.github.com, deshalb steht es
// nicht in der Liste. `blob:` braucht /redaktion, um ein ausgewähltes Foto im Browser zu lesen (image-file.ts).
// Stile und Skripte stehen deshalb nie direkt in der Seite, sondern als eigene Dateien (astro.config.mjs).
// `frame-ancestors 'none'` verbietet, die Seite in eine andere einzubetten (S2). Die Referrer-Policy verrät fremden
// Seiten nicht, von welcher Adresse jemand kommt; auf der eigenen Seite bleibt die Angabe, weil das Programm bei
// Anfragen aus /redaktion prüft, dass sie von der eigenen Seite kommen.
//
// Strict-Transport-Security (#145): Wer schon einmal da war, dessen Browser verbindet sich ein Jahr lang nur noch
// verschlüsselt. Ohne `includeSubDomains`, weil Bingo unter derselben Domain eine eigene Seite ist und selbst darüber
// bestimmt, und ohne `preload`, weil sich ein Eintrag in die Listen der Browserhersteller kaum zurücknehmen ließe.
// X-Content-Type-Options (#145): Der Browser rät keinen anderen Dateityp, als die Seite angibt.

const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' blob:",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'content-security-policy': CONTENT_SECURITY_POLICY,
  'referrer-policy': 'same-origin',
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
};

/** Dieselbe Antwort mit den Sicherheitsangaben; Umleitungen und Antworten von Cloudflare lassen sich nicht direkt ändern. */
export function withSecurityHeaders(response: Response): Response {
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) copy.headers.set(name, value);
  return copy;
}
