/**
 * Hinweise in /redaktion, wo beim Öffnen die Fassung von der Seite den offenen Vorschlag ersetzt hat (Issue #42,
 * S2–S4): über dem Abschnitt der Hinweis, darunter der Text aus dem Vorschlag zum Kopieren. Wurde nur ein Teil des
 * Abschnitts ersetzt, nennt der Hinweis ihn (#89). Welche Hinweise es gibt, entscheidet `proposal-merge.ts`. Dazu der Hinweis, wenn der Vorschlag wegen einer roten Prüfung nicht online geht
 * (#60). Texte kommen nur als Text auf die Seite, nie als HTML (S18 aus #9).
 */
import { h } from './dom.ts';
import type { ProposalNotice, SectionField } from './proposal-merge.ts';

/** Die Angaben eines Abschnitts mit und ohne Artikel, wie sie im Hinweis stehen. */
const FIELD_NAMES: Record<SectionField, { article: string; name: string }> = {
  title: { article: 'die', name: 'Überschrift' },
  position: { article: 'die', name: 'Reihenfolge' },
  body: { article: 'der', name: 'Text' },
};

/** „A“, „A und B“ oder „A, B und C“. */
const enumerate = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} und ${words.at(-1)}`);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Was zum Kopieren dasteht: „Text“, „Überschrift“ oder „Überschrift und Text“; die Reihenfolge lässt sich nicht kopieren. */
const copiedNames = (notice: ProposalNotice) =>
  enumerate((notice.replaced ?? ['body']).filter((field) => field !== 'position').map((field) => FIELD_NAMES[field].name));

/** Der Satz, der nennt, was ersetzt wurde: einzelne Angaben (#89, Nr. 3) oder die ganze Fassung (#42, Nr. 2). */
function replacedSentence(replaced: SectionField[] | undefined): string {
  if (!replaced) return 'Die Änderung aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Fassung von der Seite.';
  const full = replaced.map((field) => `${FIELD_NAMES[field].article} ${FIELD_NAMES[field].name}`);
  const [one] = full;
  if (full.length === 1) return `${capitalize(one)} aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt ${one} von der Seite.`;
  const names = enumerate(replaced.map((field) => FIELD_NAMES[field].name));
  return `${capitalize(enumerate(full))} aus dem offenen Vorschlag passen nicht mehr dazu; hier stehen jetzt ${names} von der Seite.`;
}

/** Der letzte Satz, wenn es etwas zu kopieren gibt. */
function copySentence(notice: ProposalNotice): string {
  const names = copiedNames(notice);
  const start = { Text: 'Den Text', Überschrift: 'Die Überschrift' }[names] ?? names;
  return `${start} aus dem Vorschlag kannst du unten kopieren.`;
}

/**
 * Der Text des Hinweises, im Wortlaut aus der Klärung von #42 (Text des Issues, „Geklärt am 07.12.2026“, Nr. 2) und, wenn
 * nur einzelne Angaben eines Abschnitts ersetzt wurden, aus der von #89 („Erwartetes Verhalten“, Nr. 3).
 */
export function noticeText(notice: ProposalNotice): string {
  return [
    `„${notice.title}“ wurde inzwischen auf der Seite geändert.`,
    replacedSentence(notice.replaced),
    notice.othersKept && 'Deine übrigen Änderungen an diesem Abschnitt sind geblieben.',
    notice.copy !== undefined && copySentence(notice),
  ]
    .filter(Boolean)
    .join(' ');
}

/** Der Hinweis, der über dem Abschnitt (oder über „Anmeldung“) steht. */
export function noticeHint(notice: ProposalNotice): HTMLElement {
  return h('p', { class: 'hint' }, noticeText(notice));
}

/** Das Feld mit dem Ersetzten aus dem Vorschlag zum Kopieren, oder nichts, wenn es nichts zu kopieren gibt. */
export function noticeCopy(notice: ProposalNotice, id: string): HTMLElement | undefined {
  if (notice.copy === undefined) return undefined;
  // Grob so hoch wie der Text auf dem Handy (etwa 30 Zeichen je Zeile), höchstens 8 Zeilen; mehr lässt sich scrollen.
  const lines = notice.copy.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 30)), 0);
  const field = h('textarea', { id, readonly: true, rows: String(Math.min(8, lines)) }) as HTMLTextAreaElement;
  field.value = notice.copy;
  return h('div', { class: 'proposal-copy' }, h('label', { for: id }, `${copiedNames(notice)} aus dem Vorschlag`), field);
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
