/**
 * Bausteine der Oberfläche von /redaktion im Browser, geteilt von `app.ts` und dem Bereich „Anmeldung“
 * (`registration-area.ts`, #35). Texte kommen nur als Text auf die Seite, nie als HTML (S18 aus #9).
 */

/** Angaben eines Elements: Text und Ja/Nein als Attribute, Funktionen als Reaktion auf das gleichnamige Ereignis. */
export type Props = Record<string, string | boolean | ((event: Event) => void)>;

/** Baut ein Element; Texte immer als Text, nie als HTML. */
export function h(tag: string, props: Props = {}, ...children: (Node | string | false | undefined)[]): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') element.addEventListener(name, value);
    else if (typeof value === 'boolean') element.toggleAttribute(name, value);
    else element.setAttribute(name, value);
  }
  for (const child of children) if (child) element.append(child);
  return element;
}

/**
 * Markiert ein Feld mit einem Hinweis darunter, z. B. „Bitte ausfüllen“ (S13), „Höchstens 3 Bilder je Abschnitt.“
 * (#33, S7) oder „Bitte bestätigen“ (#33, S6); ohne `hint` ist das Feld wieder in Ordnung.
 */
export function markField(input: HTMLElement, hintId: string, hint?: string) {
  if (hint) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  // Nur im eigenen Abschnitt oder Bereich („Bild einfügen“, „Anmeldung“) suchen: Beim Neuzeichnen hängt das Feld noch nicht im Dokument.
  (input.closest('fieldset, li') ?? input.parentElement)?.querySelector(`#${CSS.escape(hintId)}`)?.remove();
  if (hint) {
    input.setAttribute('aria-describedby', hintId);
    (input.closest('label') ?? input).after(h('p', { id: hintId, class: 'field-hint' }, hint));
  } else input.removeAttribute('aria-describedby');
}
