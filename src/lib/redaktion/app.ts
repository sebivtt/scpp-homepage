/**
 * Oberfläche des Bearbeitungsbereichs /redaktion im Browser (SPT-02 Teil B, Issue #23): Anmeldung über GitHub,
 * Abschnitte bearbeiten und speichern. Die Regeln stehen in `editor.ts`, das Speichern in `github.ts`.
 * Texte aus den Dateien kommen nur über `textContent` und `value` auf die Seite, nie als HTML (S18).
 * Die Anmeldung liegt nur im `sessionStorage` dieses Tabs; Cookies setzt die Seite nicht (NFA-03, Ausnahme für
 * /redaktion).
 */
import {
  addSection,
  canMove,
  findMissing,
  moveSection,
  planChanges,
  removeSection,
  sectionsFromFiles,
  type EditorSection,
  type MissingField,
} from './editor.ts';
import { bulletLines, insertLink, wrapSelection, type Edit } from './formatting.ts';
import { createApi, GitHubError, loadState, saveChanges, type LoadedState } from './github.ts';

const TOKEN_KEY = 'redaktion-token';
const STATE_KEY = 'redaktion-state';

type Loaded = Extract<LoadedState, { access: true }>;
type Props = Record<string, string | boolean | ((event: Event) => void)>;

let root: HTMLElement;
let loaded: Loaded | undefined;
let sections: EditorSection[] = [];
let missing: MissingField[] = [];

/** Baut ein Element; Texte immer als Text, nie als HTML. */
function h(tag: string, props: Props = {}, ...children: (Node | string | false | undefined)[]): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') element.addEventListener(name, value);
    else if (typeof value === 'boolean') element.toggleAttribute(name, value);
    else element.setAttribute(name, value);
  }
  for (const child of children) if (child) element.append(child);
  return element;
}

function show(...children: (Node | string | false | undefined)[]) {
  root.replaceChildren(...children.filter((child): child is Node | string => Boolean(child)));
}

function showLogin(message?: string) {
  loaded = undefined;
  // Der Zufallswert steht schon in der Adresse, kommt aber erst beim Klick in den Browser-Speicher: Wer nur schaut,
  // dessen Browser merkt sich nichts (NFA-03; unabhängige Prüfung zu #23, Befund 1).
  const state = crypto.randomUUID();
  const remember = () => sessionStorage.setItem(STATE_KEY, state);
  show(
    h('p', {}, 'Hier pflegen freigeschaltete Personen die Texte der Startseite. Angemeldet wird mit dem eigenen GitHub-Konto.'),
    message && h('p', { role: 'alert', class: 'hint' }, message),
    h('p', {}, h('a', { class: 'button', href: `/redaktion/anmelden?state=${encodeURIComponent(state)}`, click: remember }, 'Anmelden mit GitHub')),
  );
}

const hasUnsavedChanges = () => {
  if (!loaded) return false;
  const plan = planChanges(sections, loaded.files);
  return plan.writes.length > 0 || plan.deletes.length > 0;
};

/** Meldet ab; mit ungespeicherten Änderungen erst nach Rückfrage, weil sie sonst ohne Warnung weg wären (Befund 2). */
function logout() {
  if (hasUnsavedChanges() && !confirm('Deine Änderungen sind noch nicht gespeichert und gehen beim Abmelden verloren. Trotzdem abmelden?')) return;
  sessionStorage.removeItem(TOKEN_KEY);
  showLogin();
}

const logoutButton = () => h('button', { type: 'button', class: 'secondary', click: logout }, 'Abmelden');

/** Nach der Rückkehr von GitHub: Zufallswert prüfen, Code gegen den Zugang tauschen, Adresse aufräumen. */
async function finishLogin(params: URLSearchParams): Promise<string | undefined> {
  history.replaceState(null, '', '/redaktion');
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if (!expected || params.get('state') !== expected) return undefined;
  const response = await fetch('/redaktion/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: params.get('code') }),
  }).catch(() => undefined);
  const answer = response?.ok ? ((await response.json()) as { token?: string }) : {};
  if (answer.token) sessionStorage.setItem(TOKEN_KEY, answer.token);
  return answer.token;
}

/** Lädt den Stand von GitHub und zeigt ihn an; `message` erscheint danach als Meldung (z. B. „Gespeichert“). */
async function openEditor(message?: string) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return showLogin();
  show(h('p', {}, 'Lade die Abschnitte …'));
  try {
    const state = await loadState(createApi(token));
    if (!state.access) return showNoAccess(state.login);
    loaded = state;
    sections = sectionsFromFiles(state.files);
    missing = [];
    renderEditor(message);
  } catch (error) {
    if (error instanceof GitHubError && error.status === 401) {
      sessionStorage.removeItem(TOKEN_KEY);
      return showLogin('Die Anmeldung ist abgelaufen. Bitte neu anmelden.');
    }
    show(
      h('p', { role: 'alert', class: 'hint' }, 'Die Abschnitte ließen sich nicht laden. Bitte gleich noch einmal versuchen.'),
      h('p', { class: 'actions' }, h('button', { type: 'button', click: () => openEditor() }, 'Neu laden'), logoutButton()),
    );
  }
}

function showNoAccess(login: string) {
  show(
    h('p', { role: 'alert', class: 'hint' }, `Dein GitHub-Konto „${login}“ hat keinen Zugriff auf den Bearbeitungsbereich. Freischalten kann Sebastian.`),
    h('p', {}, logoutButton()),
  );
}

const fieldId = (key: string, field: string) => `${key}-${field}`;
const isMissing = (key: string, field: MissingField['field']) => missing.some((entry) => entry.key === key && entry.field === field);

/** Markiert ein Feld als leer oder nicht, mit dem Hinweis „Bitte ausfüllen“ darunter (S13). */
function markField(input: HTMLElement, key: string, field: MissingField['field'], empty: boolean) {
  const hintId = `${fieldId(key, field)}-hinweis`;
  if (empty) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  input.parentElement?.querySelector(`#${CSS.escape(hintId)}`)?.remove();
  if (empty) {
    input.setAttribute('aria-describedby', hintId);
    input.after(h('p', { id: hintId, class: 'field-hint' }, 'Bitte ausfüllen'));
  } else input.removeAttribute('aria-describedby');
}

function onFieldInput(section: EditorSection, field: MissingField['field']) {
  return (event: Event) => {
    const input = event.target as HTMLInputElement | HTMLTextAreaElement;
    section[field] = input.value;
    if (input.value.trim() && isMissing(section.key, field)) {
      missing = missing.filter((entry) => !(entry.key === section.key && entry.field === field));
      markField(input, section.key, field, false);
    }
  };
}

function formatButton(label: string, textarea: () => HTMLTextAreaElement, section: EditorSection, apply: (edit: Edit) => Edit) {
  return h('button', {
    type: 'button',
    class: 'secondary small',
    click: () => {
      const field = textarea();
      const result = apply({ text: field.value, start: field.selectionStart, end: field.selectionEnd });
      field.value = result.text;
      section.body = result.text;
      field.focus();
      field.setSelectionRange(result.start, result.end);
      field.dispatchEvent(new Event('input'));
    },
  }, label);
}

function toolbar(section: EditorSection) {
  const textarea = () => document.getElementById(fieldId(section.key, 'body')) as HTMLTextAreaElement;
  return h(
    'div',
    { role: 'toolbar', 'aria-label': 'Gestaltung', class: 'toolbar' },
    formatButton('Fett', textarea, section, (edit) => wrapSelection(edit, '**', 'fett')),
    formatButton('Kursiv', textarea, section, (edit) => wrapSelection(edit, '_', 'kursiv')),
    formatButton('Link', textarea, section, insertLink),
    formatButton('Aufzählung', textarea, section, bulletLines),
  );
}

function update(next: EditorSection[]) {
  sections = next;
  renderEditor();
}

function cardActions(section: EditorSection) {
  if (section.id === 'bingo') return h('p', { class: 'note' }, 'Steht immer als letzter Abschnitt.');
  return h(
    'p',
    { class: 'actions' },
    h('button', { type: 'button', class: 'secondary small', disabled: !canMove(sections, section.key, -1), click: () => update(moveSection(sections, section.key, -1)) }, 'Nach oben'),
    h('button', { type: 'button', class: 'secondary small', disabled: !canMove(sections, section.key, 1), click: () => update(moveSection(sections, section.key, 1)) }, 'Nach unten'),
    h('button', { type: 'button', class: 'secondary small', click: () => update(removeSection(sections, section.key)) }, 'Löschen'),
  );
}

function card(section: EditorSection) {
  const titleInput = h('input', { id: fieldId(section.key, 'title'), type: 'text', input: onFieldInput(section, 'title') }) as HTMLInputElement;
  titleInput.value = section.title;
  const textArea = h('textarea', { id: fieldId(section.key, 'body'), rows: '8', input: onFieldInput(section, 'body') }) as HTMLTextAreaElement;
  textArea.value = section.body;
  const item = h(
    'li',
    { class: 'card' },
    h('label', { for: titleInput.id }, 'Überschrift'),
    titleInput,
    h('label', { for: textArea.id }, 'Text'),
    toolbar(section),
    textArea,
    cardActions(section),
  );
  markField(titleInput, section.key, 'title', isMissing(section.key, 'title'));
  markField(textArea, section.key, 'body', isMissing(section.key, 'body'));
  return item;
}

function pendingNote() {
  const pull = loaded?.pullRequest;
  if (!pull) return undefined;
  return h(
    'p',
    { class: 'note' },
    `Gespeicherte Änderungen sind noch nicht online: Sie warten als Vorschlag Nr. ${pull.number} auf die Übernahme. Du bearbeitest den Stand mit diesen Änderungen. `,
    h('a', { href: pull.url }, `Vorschlag Nr. ${pull.number} ansehen`),
  );
}

function renderEditor(message?: string) {
  if (!loaded) return;
  show(
    h('p', { class: 'account' }, `Angemeldet als ${loaded.login} `, logoutButton()),
    pendingNote(),
    h('p', { class: 'note' }, 'Gestaltung im Text: **fett**, _kursiv_, [Linktext](https://…). Zeilen mit „- “ am Anfang werden zur Aufzählung, eine leere Zeile beginnt einen neuen Absatz.'),
    h('ol', { 'aria-label': 'Abschnitte', class: 'cards' }, ...sections.map(card)),
    h('p', { class: 'actions' }, h('button', { type: 'button', class: 'secondary', click: () => update(addSection(sections)) }, 'Neuer Abschnitt')),
    h('p', { class: 'actions' }, h('button', { type: 'button', id: 'speichern', click: save }, 'Speichern')),
    h('p', { role: 'status', id: 'meldung' }, message ?? ''),
    h('div', { role: 'alert', id: 'warnung' }),
  );
}

function setMessage(text: string) {
  const status = document.getElementById('meldung');
  if (status) status.textContent = text;
}

function showConflict() {
  document.getElementById('warnung')?.replaceChildren(
    h('p', { class: 'hint' }, 'Jemand hat inzwischen gespeichert. Deine Änderungen sind nicht gespeichert. Lade neu, um den neuen Stand zu sehen; kopiere vorher, was du behalten willst.'),
    h('p', {}, h('button', { type: 'button', click: () => openEditor() }, 'Neu laden')),
  );
}

/** Meldung, wenn Speichern scheitert. Nach 8 Stunden läuft der Zugang ab; dann hilft nur neu anmelden (Befund 2). */
function saveFailedMessage(error: unknown) {
  if (error instanceof GitHubError && error.status === 401) {
    return 'Die Anmeldung ist abgelaufen. Deine Eingaben sind noch da: Kopiere, was du behalten willst, melde dich ab und wieder an und füge es dann ein.';
  }
  return 'Speichern hat nicht geklappt. Deine Eingaben sind noch da; bitte gleich noch einmal versuchen.';
}

/** Prüft die Pflichtfelder (S13) und speichert über einen Pull Request; bei veraltetem Stand ein Hinweis (S15). */
async function save() {
  if (!loaded) return;
  missing = findMissing(sections);
  if (missing.length > 0) {
    renderEditor('Bitte die markierten Felder ausfüllen.');
    document.getElementById(fieldId(missing[0].key, missing[0].field))?.focus();
    return;
  }
  const plan = planChanges(sections, loaded.files);
  if (plan.writes.length === 0 && plan.deletes.length === 0) return setMessage('Es gibt nichts zu speichern.');
  const button = document.getElementById('speichern') as HTMLButtonElement | null;
  if (button) button.disabled = true;
  setMessage('Speichere …');
  try {
    const result = await saveChanges(createApi(sessionStorage.getItem(TOKEN_KEY) ?? ''), loaded.base, plan, loaded.login);
    if (result.status === 'conflict') {
      setMessage('');
      return showConflict();
    }
    await openEditor(`Gespeichert. Die Änderung wartet als Vorschlag Nr. ${result.pullRequest.number} auf die Übernahme; erst dann ist sie online.`);
  } catch (error) {
    setMessage(saveFailedMessage(error));
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
}

/** Warnt vor dem Verlassen der Seite, solange etwas nicht gespeichert ist. */
function warnBeforeLeaving(event: BeforeUnloadEvent) {
  if (hasUnsavedChanges()) event.preventDefault();
}

/** Startet den Bearbeitungsbereich im Element `element`. */
export async function start(element: HTMLElement) {
  root = element;
  // Ersetzt den Satz „braucht JavaScript“, der ohne JavaScript stehen bleibt (S19).
  show(h('p', {}, 'Lade …'));
  window.addEventListener('beforeunload', warnBeforeLeaving);
  const params = new URLSearchParams(location.search);
  if (params.has('error')) {
    // Abgebrochen oder abgelehnt bei GitHub (unabhängige Prüfung zu #23, Befund 3).
    history.replaceState(null, '', '/redaktion');
    sessionStorage.removeItem(STATE_KEY);
    return showLogin('Die Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.');
  }
  if (params.has('code')) {
    const token = await finishLogin(params);
    if (!token) return showLogin('Die Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.');
  } else if (params.get('fehler') === 'einrichtung') {
    history.replaceState(null, '', '/redaktion');
    return showLogin('Die Anmeldung ist noch nicht eingerichtet. Sebastian richtet sie einmalig ein.');
  }
  await openEditor();
}
