/**
 * Hinweise in /redaktion, wo beim Öffnen die Fassung von der Seite den offenen Vorschlag ersetzt hat (Issue #42,
 * S2–S4): über dem Abschnitt der Hinweis, darunter der Text aus dem Vorschlag zum Kopieren. Welche Hinweise es gibt,
 * entscheidet `proposal-merge.ts`. Dazu der Hinweis, wenn der Vorschlag wegen einer roten Prüfung nicht online geht
 * (#60). Texte kommen nur als Text auf die Seite, nie als HTML (S18 aus #9).
 */
import { h } from './dom.ts';
import type { ProposalNotice } from './proposal-merge.ts';

/** Wortlaut aus der Klärung von #42 (Text des Issues, „Geklärt am 07.12.2026“, Nr. 2); ohne Text zum Kopieren ohne den letzten Satz. */
export function noticeText(notice: ProposalNotice): string {
  const text = `„${notice.title}“ wurde inzwischen auf der Seite geändert. Die Änderung aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Fassung von der Seite.`;
  return notice.copy === undefined ? text : `${text} Den Text aus dem Vorschlag kannst du unten kopieren.`;
}

/** Der Hinweis, der über dem Abschnitt (oder über „Anmeldung“) steht. */
export function noticeHint(notice: ProposalNotice): HTMLElement {
  return h('p', { class: 'hint' }, noticeText(notice));
}

/** Das Feld mit dem Text aus dem Vorschlag zum Kopieren, oder nichts, wenn der Vorschlag den Abschnitt gelöscht hatte. */
export function noticeCopy(notice: ProposalNotice, id: string): HTMLElement | undefined {
  if (notice.copy === undefined) return undefined;
  // Grob so hoch wie der Text auf dem Handy (etwa 30 Zeichen je Zeile), höchstens 8 Zeilen; mehr lässt sich scrollen.
  const lines = notice.copy.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 30)), 0);
  const field = h('textarea', { id, readonly: true, rows: String(Math.min(8, lines)) }) as HTMLTextAreaElement;
  field.value = notice.copy;
  return h('div', { class: 'proposal-copy' }, h('label', { for: id }, 'Text aus dem Vorschlag'), field);
}

/** Wortlaut aus der Klärung von #60 (Text des Issues, „Geklärt am 13.12.2026“, Nr. 2). */
const CHECKS_FAILED =
  'Die zuletzt gespeicherten Änderungen sind noch nicht online: Eine automatische Prüfung ist fehlgeschlagen. Bitte melde dich bei kontakt@scpisteundprosecco.de. Du kannst weiter bearbeiten; was du speicherst, kommt dazu und wird neu geprüft.';

/**
 * Der Kasten ganz oben, wenn der offene Vorschlag wegen einer roten Prüfung nicht online geht (#60, S1), im Aussehen
 * der Hinweise aus #42. Er nennt niemanden, der gespeichert hat.
 */
export function checksFailedNotice(): HTMLElement {
  return h('section', { class: 'card', 'aria-label': 'Prüfung fehlgeschlagen' }, h('p', { class: 'hint' }, CHECKS_FAILED));
}

/** Hinweis zu einem Abschnitt, den es auf der Seite nicht mehr gibt (S4): eigener Kasten über den Abschnitten. */
export function detachedNotice(notice: ProposalNotice): HTMLElement {
  return h('section', { class: 'card', 'aria-label': notice.title }, noticeHint(notice), noticeCopy(notice, `vorschlag-${notice.id}`));
}
