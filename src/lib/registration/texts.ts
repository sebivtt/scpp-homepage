// Alle Texte der Anmeldung zur Fahrt, die Besucher sehen (Issue #34). Der Wortlaut stammt aus den Szenarien in #8
// (Kommentar „Szenarien (06.12.2026)“), der von „Fast geschafft“ aus #146, der zum abgelaufenen Link aus #158. Er steht
// nur hier, damit die gebauten Seiten und das Programm bei Cloudflare (Meldungen am Formular, geschlossene Anmeldung
// nach dem Anmeldeschluss) dasselbe sagen.

/** Kurze Texte am Formular. */
export const TEXTS = {
  closed: 'Die Anmeldung ist geschlossen.',
  deadline: 'Anmeldeschluss:',
  required: 'Bitte ausfüllen',
  invalidEmail: 'Bitte gib eine gültige Mail-Adresse ein.',
  submit: 'Anmelden',
  button: 'Jetzt anmelden',
  confirm: 'Anmeldung bestätigen',
  labels: {
    firstName: 'Vorname',
    lastName: 'Nachname',
    email: 'Mail-Adresse',
    phone: 'Handynummer (freiwillig)',
    message: 'Nachricht (freiwillig)',
  },
} as const;

/** Text über dem Knopf der Zwischenseite, die der Link aus der Mail öffnet (#78). */
export const confirmQuestion = (trip: string): string =>
  `Fast fertig: Tippe auf den Knopf, damit deine Anmeldung zu „${trip}“ bei uns ankommt.`;

/**
 * Meldungen nach dem Absenden und nach dem Bestätigen, je Seite unter `/anmeldung/<name>`.
 * `{email}` wird zur Kontaktadresse als Mail-Link, `[Text](/adresse)` zu einem Link, eine Leerzeile (`\n\n`) trennt Absätze.
 */
export const RESULTS = {
  'fast-geschafft':
    'Fast geschafft: Bitte bestätige deine Anmeldung über den Link in der Mail, die wir dir geschickt haben. Erst dann kommt deine Anmeldung bei uns an. Der Link gilt 24 Stunden.\n\n' +
    'Keine Mail da? Schau bitte auch im Spam-Ordner nach. Findest du sie dort nicht, schreib an {email}.',
  danke: 'Danke, deine Anmeldung ist angekommen. Abmelden oder etwas ändern: schreib an {email}.',
  'zu-viele': 'Zu viele Anmeldungen in kurzer Zeit. Bitte versuch es später noch einmal.',
  // Ein Text für alle Fälle: Die Seite ist fertig gebaut und weiß nicht, ob die Anmeldung noch offen ist (#147), und das
  // Programm merkt sich eine Bestätigung nur, bis der Link abläuft (#158). Die Person ordnet sich selbst ein.
  abgelaufen:
    'Dieser Link ist abgelaufen. Hast du deine Anmeldung schon bestätigt, musst du nichts mehr tun.\n\n' +
    'Sonst [melde dich bitte noch einmal an](/anmeldung). Ist die Anmeldung schon geschlossen, schreib an {email}.',
  fehler: 'Das hat nicht geklappt. Bitte versuch es später noch einmal oder schreib an {email}.',
} as const;

/** Name einer Seite mit Meldung, z. B. `danke` für `/anmeldung/danke`. */
export type ResultPage = keyof typeof RESULTS;

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Macht Text sicher für HTML, damit Eingaben nie Teil der Seite werden. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/** Die Meldung einer Seite als HTML, je Absatz ein `<p>`, mit Mail-Link zur Kontaktadresse und Links. */
export function resultHtml(page: ResultPage, email: string): string {
  const mail = `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;
  const html = escapeHtml(RESULTS[page])
    .replace('{email}', mail)
    .replace(/\[([^\]]+)\]\((\/[^)]*)\)/g, (_, text: string, href: string) => `<a href="${href}">${text}</a>`);
  return html
    .split('\n\n')
    .map((paragraph) => `<p>${paragraph}</p>`)
    .join('');
}
