// Der Link „Zur Startseite“ am Ende von Seiten, die sonst eine Sackgasse wären (#128). Als HTML-Text statt als
// Komponente, weil ihn auch das Programm bei Cloudflare braucht: Nach dem Anmeldeschluss setzt es ihn selbst ein.

/** Einfacher Textlink zur Startseite in einer eigenen Zeile. */
export const homeLinkHtml = (): string => '<p><a href="/">Zur Startseite</a></p>';
