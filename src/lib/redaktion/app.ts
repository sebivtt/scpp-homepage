/**
 * Oberfläche des Bearbeitungsbereichs /redaktion im Browser (SPT-02 Teil B, Issue #23): Anmeldung über GitHub,
 * Abschnitte bearbeiten und speichern, Bilder einfügen (#33), die Anmeldung zur Fahrt öffnen und schließen (#35),
 * Hinweise, wo die Fassung von der Seite den offenen Vorschlag ersetzt hat (#42), Rückfrage vor dem Löschen und Anzeige
 * beim Vorbereiten eines Fotos (#46) und ganz oben der Hinweis, wenn der offene Vorschlag wegen einer roten Prüfung nicht
 * online geht (#60; verschwindet erst mit dem Neuladen nach erfolgreichem Speichern). Während des Speicherns ist alles
 * gesperrt (#87). Die Regeln stehen in `editor.ts`,
 * `images.ts` und `registration.ts`, das Verkleinern der Bilder in `image-file.ts`, das Laden und Speichern in
 * `github.ts`, das Zusammenführen mit `main` in `proposal-merge.ts`. Laden und Speichern laufen seit #43 über das
 * Programm bei Cloudflare (`editor-client.ts`), das auch prüft, wer bearbeiten darf.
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
  sectionsOverImageLimit,
  sectionsWithMissingImages,
  type EditorSection,
  type ImageFiles,
  type MissingField,
} from './editor.ts';
import { bulletLines, insertLink, wrapSelection, type Edit } from './formatting.ts';
import { loadEditor, notUnlockedMessage, NotUnlockedError, saveEditor } from './editor-client.ts';
import { GitHubError, type EditorState } from './github.ts';
import { prepareImage, type PreparedImage } from './image-file.ts';
import { h, markField } from './dom.ts';
import { symbolButton, type ButtonSymbol } from './icons.ts';
import { insertImage, newImageName } from './images.ts';
import { checksFailedNotice, detachedNotice, noticeCopy, noticeHint } from './proposal-notices.ts';
import { registrationArea, type RegistrationArea } from './registration-area.ts';
import { planRegistration, registrationFromFile } from './registration.ts';
import { MAX_IMAGES_PER_SECTION, sectionImageNames } from '../section-images.ts';
import { lastSectionId } from '../sections.ts';

const TOKEN_KEY = 'redaktion-token';
/** Fehlen bei Cloudflare die Angaben der GitHub App (`docs/betrieb.md`, Schritt D), beim Anmelden wie beim Laden (#43). */
const SETUP_MISSING = 'Die Anmeldung ist noch nicht eingerichtet. Sebastian richtet sie einmalig ein.';
const STATE_KEY = 'redaktion-state';
/** Kennung des Rahmens um alle Felder und Knöpfe, der sich während des Speicherns sperren lässt (#87). */
const EDITOR_AREA = 'bearbeitung';

type Loaded = EditorState;

let root: HTMLElement;
let loaded: Loaded | undefined;
let sections: EditorSection[] = [];
let missing: MissingField[] = [];
/** Eingefügte, noch nicht gespeicherte Bilder: Dateiname → Inhalt in Base64 (#33). */
let pendingImages = new Map<string, string>();
/** Abschnitte mit mehr als 3 Bildern nach dem letzten Versuch zu speichern (S7). */
let tooManyImages: string[] = [];
/** Abschnitte mit einem Bild ohne Datei nach dem letzten Versuch zu speichern (Prüfung zu #33, Befund 1). */
let imagesWithoutFile: string[] = [];
/** Der Bereich „Anmeldung“ (#35) mit dem, was gerade in seinen Feldern steht. */
let registration: RegistrationArea | undefined;
/** Fotos, die gerade verkleinert werden (#46). Solange eins läuft, ist „Speichern“ ausgegraut. */
const preparingImages = new Set<Promise<PreparedImage | undefined>>();
/** Ob gerade gespeichert wird; dann ist der ganze Bearbeitungsbereich gesperrt (#87). */
let saving = false;

// Wortlaut aus der Klärung von #25 (Protokoll, Frage 6 und Ergänzungen der KI).
const TOO_MANY_IMAGES = `Höchstens ${MAX_IMAGES_PER_SECTION} Bilder je Abschnitt.`;
const UNUSABLE_IMAGE = 'Dieses Bild lässt sich nicht verwenden. Erlaubt sind Fotos im Format JPEG, PNG oder HEIC bis 20 MB.';
const NO_PERSON = 'Auf diesem Bild ist keine Person zu erkennen.';
// Wortlaut von Sebastian, Issue #33, Kommentar „Frage beim Umsetzen (06.12.2026)“.
const IMAGE_WITHOUT_FILE = 'Ein Bild in diesem Text fehlt. Bitte die Zeile mit dem Bild löschen und das Foto mit „Bild“ neu einfügen.';
// Wortlaut aus der Klärung von #46 (Akzeptanzkriterien 2 und 3).
const PREPARING_IMAGE = 'Foto wird vorbereitet …';
const DELETE_FINAL = 'Endgültig wird das erst beim Speichern.';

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

const imageFiles = (): ImageFiles => ({ existing: loaded?.images ?? [], pending: pendingImages });

/** Alles, was „Speichern“ schreiben würde: Abschnitte, Bilder und die Anmeldung (#35) in einem Vorschlag. */
function fullPlan(state: Loaded) {
  const plan = planChanges(sections, state.files, imageFiles());
  if (!registration) return plan;
  const extra = planRegistration(registration.value, sections, state.files, state.registration);
  return { writes: [...plan.writes, ...extra.writes], deletes: [...plan.deletes, ...extra.deletes] };
}

const hasUnsavedChanges = () => {
  if (!loaded) return false;
  const plan = fullPlan(loaded);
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
  // Ohne gültigen Inhalt (z. B. die Fehlerseite eines Zwischenservers mit Status 200) gilt die Anmeldung als gescheitert,
  // statt bei „Lade …“ stehen zu bleiben (#49).
  const answer = (response?.ok ? await response.json().catch(() => undefined) : undefined) as { token?: unknown } | null | undefined;
  const token = typeof answer?.token === 'string' && answer.token ? answer.token : undefined;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  return token;
}

/** Lädt den Stand von GitHub und zeigt ihn an; `message` erscheint danach als Meldung (z. B. „Gespeichert“). */
async function openEditor(message?: string) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return showLogin();
  show(h('p', {}, 'Lade die Abschnitte …'));
  try {
    const state = await loadEditor(token);
    loaded = state;
    sections = sectionsFromFiles(state.files);
    registration = registrationArea(registrationFromFile(state.registration, sections));
    missing = [];
    tooManyImages = [];
    imagesWithoutFile = [];
    pendingImages = new Map();
    renderEditor(message);
  } catch (error) {
    if (error instanceof NotUnlockedError) return showNoAccess(error.login);
    if (error instanceof GitHubError && error.status === 503) {
      return show(h('p', { role: 'alert', class: 'hint' }, SETUP_MISSING), h('p', {}, logoutButton()));
    }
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

/** Für alle, die nicht auf der Liste stehen (#43, S2): die Meldung statt der Texte. */
function showNoAccess(login: string) {
  show(h('p', { role: 'alert', class: 'hint' }, notUnlockedMessage(login)), h('p', {}, logoutButton()));
}

const fieldId = (key: string, field: string) => `${key}-${field}`;
const isMissing = (key: string, field: MissingField['field']) => missing.some((entry) => entry.key === key && entry.field === field);

/** Der Hinweis zu einem Feld eines Abschnitts nach dem letzten Versuch zu speichern, oder keiner. */
function fieldHint(section: EditorSection, field: MissingField['field']) {
  if (isMissing(section.key, field)) return 'Bitte ausfüllen';
  if (field !== 'body') return undefined;
  if (tooManyImages.includes(section.key)) return TOO_MANY_IMAGES;
  return imagesWithoutFile.includes(section.key) ? IMAGE_WITHOUT_FILE : undefined;
}

const markSectionField = (input: HTMLElement, section: EditorSection, field: MissingField['field']) =>
  markField(input, `${fieldId(section.key, field)}-hinweis`, fieldHint(section, field));

/** Nimmt die Hinweise zu Bildern eines Abschnitts weg, sobald sein Text wieder passt (S7, Prüfung zu #33, Befund 1). */
function refreshImageHints(section: EditorSection) {
  if (sectionImageNames(section.body).length <= MAX_IMAGES_PER_SECTION) tooManyImages = tooManyImages.filter((key) => key !== section.key);
  if (!sectionsWithMissingImages([section], imageFiles()).length) imagesWithoutFile = imagesWithoutFile.filter((key) => key !== section.key);
}

function onFieldInput(section: EditorSection, field: MissingField['field']) {
  return (event: Event) => {
    const input = event.target as HTMLInputElement | HTMLTextAreaElement;
    section[field] = input.value;
    const hadHint = fieldHint(section, field);
    if (!findMissing([section]).some((entry) => entry.field === field)) missing = missing.filter((entry) => !(entry.key === section.key && entry.field === field));
    if (field === 'body') refreshImageHints(section);
    // Die Wahl des Abschnitts in „Anmeldung“ zeigt Überschriften; eine neue soll dort gleich erscheinen (#35).
    else registration?.showSections(sections);
    if (hadHint !== fieldHint(section, field)) markSectionField(input, section, field);
  };
}

function formatButton(label: string, symbol: ButtonSymbol, textarea: () => HTMLTextAreaElement, section: EditorSection, apply: (edit: Edit) => Edit) {
  return symbolButton(label, symbol, {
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
  });
}

function toolbar(section: EditorSection) {
  const textarea = () => document.getElementById(fieldId(section.key, 'body')) as HTMLTextAreaElement;
  return h(
    'div',
    { role: 'toolbar', 'aria-label': 'Gestaltung', class: 'toolbar' },
    formatButton('Fett', 'bold', textarea, section, (edit) => wrapSelection(edit, '**', 'fett')),
    formatButton('Kursiv', 'italic', textarea, section, (edit) => wrapSelection(edit, '_', 'kursiv')),
    formatButton('Link', 'link', textarea, section, insertLink),
    formatButton('Aufzählung', 'list', textarea, section, bulletLines),
    symbolButton('Bild', 'image', { type: 'button', class: 'secondary small', click: () => openImagePanel(section) }),
  );
}

/** Setzt das Bild an die Schreibmarke im Text (S1) und merkt es sich bis zum Speichern. */
function placeImage(section: EditorSection, image: PreparedImage, description: string) {
  if (!loaded) return;
  const field = document.getElementById(fieldId(section.key, 'body')) as HTMLTextAreaElement;
  const name = newImageName(image.extension, [...loaded.images, ...pendingImages.keys()]);
  pendingImages.set(name, image.base64);
  const result = insertImage({ text: field.value, start: field.selectionStart, end: field.selectionEnd }, name, description);
  field.value = result.text;
  field.focus();
  field.setSelectionRange(result.start, result.end);
  field.dispatchEvent(new Event('input'));
}

/** Graut „Speichern“ aus, solange ein Foto vorbereitet wird (#46, S4), sonst nicht. */
function refreshSaveButton() {
  const button = document.getElementById('speichern') as HTMLButtonElement | null;
  if (button) button.disabled = preparingImages.size > 0;
}

/**
 * Sperrt den Bearbeitungsbereich während des Speicherns und gibt ihn danach frei (#87): Nach dem Speichern ersetzt der
 * gespeicherte Stand alle Felder; was in der Zwischenzeit eingegeben würde, ginge still verloren. Gesperrt wird der
 * Rahmen um alles, nicht jedes Feld einzeln: So bleibt danach ausgegraut, was es vorher schon war.
 */
function setSaving(next: boolean) {
  saving = next;
  const area = document.getElementById(EDITOR_AREA) as HTMLFieldSetElement | null;
  if (area) area.disabled = next;
}

/** Merkt sich ein Foto in Vorbereitung, bis es fertig oder gescheitert ist; so lange ist „Speichern“ ausgegraut. */
function trackPreparation(preparation: Promise<PreparedImage | undefined>) {
  preparingImages.add(preparation);
  refreshSaveButton();
  void preparation.finally(() => forgetPreparation(preparation));
}

function forgetPreparation(preparation?: Promise<PreparedImage | undefined>) {
  if (preparation && preparingImages.delete(preparation)) refreshSaveButton();
}

/**
 * Das Feld „Foto“ in „Bild einfügen“: Das Foto wird schon beim Wählen verkleinert, damit der Hinweis zu unbrauchbaren
 * Dateien (S8) sofort erscheint. Solange das läuft, steht „Foto wird vorbereitet …“ darunter und „Speichern“ ist
 * ausgegraut (#46, S4, S5). Wählt man ein anderes Foto, zählt nur noch das neue.
 */
function photoField(id: (part: string) => string) {
  let prepared: Promise<PreparedImage | undefined> | undefined;
  const file = h('input', { id: id('datei'), type: 'file', accept: 'image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif' }) as HTMLInputElement;
  // Der Bereich für die Anzeige steht von Anfang an da und bekommt nur Text: So lesen Bildschirmleser die Änderung
  // sicherer vor als bei einem neu eingesetzten Absatz (unabhängige Prüfung, Befund 3).
  const status = h('p', { id: id('vorbereitung'), role: 'status', class: 'note' });
  const showProblem = (problem?: string) => {
    document.getElementById(id('problem'))?.remove();
    if (problem) file.after(h('p', { id: id('problem'), role: 'alert', class: 'hint' }, problem));
  };
  const showPreparing = (preparing: boolean) => {
    status.textContent = preparing ? PREPARING_IMAGE : '';
  };
  file.addEventListener('change', () => {
    showProblem();
    forgetPreparation(prepared);
    const chosen = file.files?.[0];
    // Scheitert das Lesen unterwegs, gilt das Foto als unbrauchbar, statt dass die Anzeige stehen bleibt.
    const current = chosen ? prepareImage(chosen).catch(() => undefined) : undefined;
    prepared = current;
    showPreparing(Boolean(current));
    if (!current) return;
    trackPreparation(current);
    void current.then((image) => {
      if (prepared !== current) return;
      showPreparing(false);
      if (!image) showProblem(UNUSABLE_IMAGE);
    });
  });
  return { file, status, prepared: () => prepared, showProblem, forget: () => forgetPreparation(prepared) };
}

/**
 * Öffnet unter den Knöpfen „Bild einfügen“: Foto, freiwillige Beschreibung (S2) und das Häkchen, ohne das nichts
 * eingefügt wird (S6). Hat der Abschnitt schon 3 Bilder, kommt stattdessen der Hinweis (S7).
 */
function openImagePanel(section: EditorSection) {
  const slot = document.getElementById(fieldId(section.key, 'bild'));
  if (!slot) return;
  if (sectionImageNames(section.body).length >= MAX_IMAGES_PER_SECTION) {
    slot.replaceChildren(h('p', { role: 'alert', class: 'hint' }, TOO_MANY_IMAGES));
    return;
  }
  const id = (part: string) => fieldId(section.key, `bild-${part}`);
  const photo = photoField(id);
  const description = h('input', { id: id('beschreibung'), type: 'text' }) as HTMLInputElement;
  const confirmed = h('input', { id: id('ohne-personen'), type: 'checkbox', change: () => confirmed.checked && markField(confirmed, id('bestaetigen')) }) as HTMLInputElement;
  const insert = async () => {
    markField(confirmed, id('bestaetigen'), confirmed.checked ? undefined : 'Bitte bestätigen');
    if (!confirmed.checked) return;
    const prepared = photo.prepared();
    if (!prepared) return photo.showProblem('Bitte ein Foto wählen.');
    const image = await prepared;
    // Inzwischen abgebrochen oder schon eingefügt (zweimal getippt): dann nichts mehr tun (unabhängige Prüfung, Befund 1).
    if (!photo.file.isConnected) return;
    if (!image) return photo.showProblem(UNUSABLE_IMAGE);
    slot.replaceChildren();
    placeImage(section, image, description.value);
  };
  const cancel = () => {
    photo.forget();
    slot.replaceChildren();
  };
  slot.replaceChildren(
    h(
      'fieldset',
      { class: 'image-panel' },
      h('legend', {}, 'Bild einfügen'),
      h('label', { for: photo.file.id }, 'Foto'),
      photo.file,
      photo.status,
      h('label', { for: description.id }, 'Beschreibung (freiwillig)'),
      description,
      h('label', { class: 'check' }, confirmed, NO_PERSON),
      h(
        'p',
        { class: 'actions' },
        h('button', { type: 'button', class: 'small', click: () => void insert() }, 'Einfügen'),
        h('button', { type: 'button', class: 'secondary small', click: cancel }, 'Abbrechen'),
      ),
    ),
  );
  photo.file.focus();
}

function update(next: EditorSection[]) {
  sections = next;
  renderEditor();
}

/**
 * Löscht einen Abschnitt erst nach Rückfrage (#46, S2, S3, S6): „Löschen“ steht neben „Nach unten“, und ein Fehlgriff
 * ließe sich sonst nur durch Neuladen zurückholen, wobei alle anderen ungespeicherten Änderungen verloren gingen.
 */
function deleteAfterAsking(section: EditorSection) {
  const title = section.title.trim();
  const question = `${title ? `„${title}“` : 'Diesen Abschnitt'} löschen? ${DELETE_FINAL}`;
  if (confirm(question)) update(removeSection(sections, section.key));
}

function cardActions(section: EditorSection) {
  if (section.id === lastSectionId) return h('p', { class: 'note' }, 'Steht immer als letzter Abschnitt.');
  return h(
    'p',
    { class: 'actions' },
    symbolButton('Nach oben', 'up', { type: 'button', class: 'secondary small', disabled: !canMove(sections, section.key, -1), click: () => update(moveSection(sections, section.key, -1)) }),
    symbolButton('Nach unten', 'down', { type: 'button', class: 'secondary small', disabled: !canMove(sections, section.key, 1), click: () => update(moveSection(sections, section.key, 1)) }),
    h('button', { type: 'button', class: 'secondary small delete', click: () => deleteAfterAsking(section) }, 'Löschen'),
  );
}

/** Der Hinweis zu einem Abschnitt aus dem Laden (#42, S2–S4), falls es einen gibt. */
const sectionNotice = (section: EditorSection) =>
  loaded?.notices.find((notice) => notice.kind === 'section' && notice.id === section.id);

function card(section: EditorSection) {
  const notice = sectionNotice(section);
  const titleInput = h('input', { id: fieldId(section.key, 'title'), type: 'text', input: onFieldInput(section, 'title') }) as HTMLInputElement;
  titleInput.value = section.title;
  const textArea = h('textarea', { id: fieldId(section.key, 'body'), rows: '8', input: onFieldInput(section, 'body') }) as HTMLTextAreaElement;
  textArea.value = section.body;
  const item = h(
    'li',
    { class: 'card' },
    notice && noticeHint(notice),
    h('label', { for: titleInput.id }, 'Überschrift'),
    titleInput,
    h('label', { for: textArea.id }, 'Text'),
    toolbar(section),
    h('div', { id: fieldId(section.key, 'bild') }),
    textArea,
    cardActions(section),
    notice && noticeCopy(notice, fieldId(section.key, 'vorschlag')),
  );
  markSectionField(titleInput, section, 'title');
  markSectionField(textArea, section, 'body');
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

/** Hinweise zu Abschnitten, die nicht in der Liste stehen, z. B. weil sie auf der Seite gelöscht wurden (#42, S4). */
function detachedNotices(state: Loaded) {
  return state.notices
    .filter((notice) => notice.kind === 'section' && !sections.some((section) => section.id === notice.id))
    .map(detachedNotice);
}

function renderEditor(message?: string) {
  if (!loaded) return;
  // Neu gezeichnet ist jedes offene „Bild einfügen“ weg; ein Foto in Vorbereitung hält „Speichern“ nicht mehr auf.
  preparingImages.clear();
  const registrationNotice = loaded.notices.find((notice) => notice.kind === 'registration');
  const area = h(
    'fieldset',
    { id: EDITOR_AREA, class: 'editor-area', disabled: saving },
    loaded.checksFailed === true && checksFailedNotice(),
    h('p', { class: 'account' }, `Angemeldet als ${loaded.login} `, logoutButton()),
    pendingNote(),
    h('p', { class: 'note' }, `Gestaltung im Text: **fett**, _kursiv_, [Linktext](https://…). Zeilen mit „- “ am Anfang werden zur Aufzählung, eine leere Zeile beginnt einen neuen Absatz. „Bild“ fügt ein Foto ohne erkennbare Personen ein, höchstens ${MAX_IMAGES_PER_SECTION} je Abschnitt; nimmst du es aus dem Text, wird es beim Speichern gelöscht.`),
    ...detachedNotices(loaded),
    h('ol', { 'aria-label': 'Abschnitte', class: 'cards' }, ...sections.map(card)),
    h('p', { class: 'actions' }, h('button', { type: 'button', class: 'secondary', click: () => update(addSection(sections)) }, 'Neuer Abschnitt')),
    registrationNotice && noticeHint(registrationNotice),
    registration?.render(sections),
    registrationNotice && noticeCopy(registrationNotice, 'vorschlag-anmeldung'),
    h('p', { class: 'actions' }, h('button', { type: 'button', id: 'speichern', click: save }, 'Speichern')),
    h('p', { role: 'status', id: 'meldung' }, message ?? ''),
    h('div', { role: 'alert', id: 'warnung' }),
  );
  show(area);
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

/**
 * Meldung, wenn Speichern scheitert. Nach 8 Stunden läuft der Zugang ab; dann hilft nur neu anmelden (Befund 2). Wer
 * inzwischen von der Liste genommen wurde, sieht die Meldung dazu; die Eingaben bleiben stehen (#43, S5).
 */
function saveFailedMessage(error: unknown) {
  if (error instanceof NotUnlockedError) return notUnlockedMessage(error.login);
  if (error instanceof GitHubError && error.status === 401) {
    return 'Die Anmeldung ist abgelaufen. Deine Eingaben sind noch da: Kopiere, was du behalten willst, melde dich ab und wieder an und füge es dann ein.';
  }
  return 'Speichern hat nicht geklappt. Deine Eingaben sind noch da; bitte gleich noch einmal versuchen.';
}

const FILL_MARKED = 'Bitte die markierten Felder ausfüllen.';

/** Der erste Grund, warum sich die Abschnitte nicht speichern lassen, mit dem Feld dazu; markiert alle Felder. */
function sectionProblem(): { reason: string; focusId: string } | undefined {
  missing = findMissing(sections);
  tooManyImages = sectionsOverImageLimit(sections);
  imagesWithoutFile = sectionsWithMissingImages(sections, imageFiles());
  if (missing[0]) return { reason: FILL_MARKED, focusId: fieldId(missing[0].key, missing[0].field) };
  const imageProblem = tooManyImages[0] ?? imagesWithoutFile[0];
  if (!imageProblem) return undefined;
  return { reason: tooManyImages.length > 0 ? TOO_MANY_IMAGES : IMAGE_WITHOUT_FILE, focusId: fieldId(imageProblem, 'body') };
}

/**
 * Ob alle Pflichtfelder gefüllt (S13), nirgends mehr als 3 Bilder (#33, S7), zu jedem Bild eine Datei da ist
 * (Prüfung zu #33, Befund 1) und die offene Anmeldung vollständig ist (#35); sonst markiert es die Felder, setzt die
 * Schreibmarke ins erste und nennt den ersten Grund.
 */
function readyToSave(): boolean {
  const problem = sectionProblem();
  const registrationMissing = registration?.check(sections) ?? [];
  const first =
    problem ?? (registration && registrationMissing[0] ? { reason: FILL_MARKED, focusId: registration.fieldId(registrationMissing[0]) } : undefined);
  if (!first) return true;
  renderEditor(first.reason);
  document.getElementById(first.focusId)?.focus();
  return false;
}

/**
 * Prüft die Pflichtfelder (S13, #35) und die Zahl der Bilder (#33, S7) und speichert Texte, Bilder und die Anmeldung
 * zusammen über einen Pull Request; bei veraltetem Stand ein Hinweis (S15). Während ein Foto vorbereitet wird, nicht
 * (#46, S4): Sonst käme „Es gibt nichts zu speichern.“, obwohl gerade ein Foto eingefügt wird. Solange gespeichert
 * wird, ist alles gesperrt, danach in jedem Fall wieder frei (#87).
 */
async function save() {
  if (!loaded || saving || preparingImages.size > 0 || !readyToSave()) return;
  const plan = fullPlan(loaded);
  if (plan.writes.length === 0 && plan.deletes.length === 0) return setMessage('Es gibt nichts zu speichern.');
  setSaving(true);
  setMessage('Speichere …');
  try {
    const result = await saveEditor(sessionStorage.getItem(TOKEN_KEY) ?? '', loaded.base, plan);
    if (result.status === 'conflict') {
      setMessage('');
      return showConflict();
    }
    await openEditor(`Gespeichert. Die Änderung wartet als Vorschlag Nr. ${result.pullRequest.number} auf die Übernahme; erst dann ist sie online.`);
  } catch (error) {
    setMessage(saveFailedMessage(error));
  } finally {
    setSaving(false);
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
    return showLogin(SETUP_MISSING);
  }
  await openEditor();
}
