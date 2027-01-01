/**
 * Der Bereich „Anmeldung“ im Bearbeitungsbereich /redaktion (SPT-01 Teil B, Issue #35, Szenarien S5 und S6 aus #8):
 * offen ja/nein, Name der Fahrt, Anmeldeschluss und der Abschnitt, an dessen Ende der Knopf „Jetzt anmelden“ steht.
 * Unter „Anmeldung offen“ erinnert ein fester Hinweis daran, den Text des Abschnitts selbst anzupassen (#148).
 * Gespeichert wird mit demselben Knopf „Speichern“ wie die Abschnitte (`app.ts`); die Regeln stehen in `registration.ts`.
 */
import { h, markField } from './dom.ts';
import type { EditorSection } from './editor.ts';
import { findMissingRegistration, type EditorRegistration, type RegistrationField } from './registration.ts';

/** Der Bereich mit dem, was gerade in seinen Feldern steht, und den Hinweisen nach dem letzten Versuch zu speichern. */
export interface RegistrationArea {
  /** Was in den Feldern steht; ändert sich beim Tippen mit. */
  readonly value: EditorRegistration;
  /** Baut den Bereich neu; die Wahl des Abschnitts zeigt die Überschriften aus `sections`. */
  render(sections: EditorSection[]): HTMLElement;
  /** Zeigt in der Wahl des Abschnitts die aktuellen Überschriften, z. B. während jemand eine tippt. */
  showSections(sections: EditorSection[]): void;
  /** Prüft vor dem Speichern die Pflichtangaben, markiert, was fehlt, und gibt es zurück (leer: alles da). */
  check(sections: EditorSection[]): RegistrationField[];
  /** Kennung des Eingabefelds zu einer Angabe, um die Schreibmarke hineinzusetzen. */
  fieldId(field: RegistrationField): string;
}

const IDS: Record<RegistrationField, string> = { trip: 'registration-trip', deadline: 'registration-deadline', section: 'registration-section' };
const FILL = 'Bitte ausfüllen';
const TEXT_REMINDER_ID = 'registration-open-note';
const TEXT_REMINDER =
  'Der Text des Abschnitts mit dem Knopf ändert sich nicht mit. Pass ihn beim Öffnen und Schließen selbst an. Bei offener Anmeldung gehören Termin, Ort und Kosten hinein. Schreib am besten „Anmeldung bis 30. September“, dann stimmt der Text auch nach dem Anmeldeschluss.';
const NO_TITLE = 'Neuer Abschnitt ohne Überschrift';

/** Füllt die Wahl des Abschnitts mit den Überschriften; gibt es den gewählten nicht mehr, steht „Bitte wählen“ da. */
function fillOptions(select: HTMLSelectElement, sections: EditorSection[], chosen: string) {
  select.replaceChildren(
    h('option', { value: '' }, 'Bitte wählen'),
    ...sections.map((section) => h('option', { value: section.key }, section.title.trim() || NO_TITLE)),
  );
  select.value = sections.some((section) => section.key === chosen) ? chosen : '';
}

/** Ein Eingabefeld, das bei jeder Änderung `onChange` mit dem neuen Wert aufruft. */
function input(tag: 'input' | 'select', props: Record<string, string>, event: 'input' | 'change', onChange: (value: string) => void) {
  const element = h(tag, props) as HTMLInputElement | HTMLSelectElement;
  element.addEventListener(event, () => onChange(element.value));
  return element;
}

/** Die Felder des Bereichs, gefüllt mit `value`; jede Änderung landet in `value` und ruft danach `changed` auf. */
function buildFields(value: EditorRegistration, sections: EditorSection[], changed: () => void) {
  const open = h('input', { id: 'registration-open', type: 'checkbox', 'aria-describedby': TEXT_REMINDER_ID }) as HTMLInputElement;
  open.checked = value.open;
  open.addEventListener('change', () => {
    value.open = open.checked;
    changed();
  });
  const set = (name: RegistrationField) => (next: string) => {
    value[name] = next;
    changed();
  };
  const trip = input('input', { id: IDS.trip, type: 'text' }, 'input', set('trip'));
  trip.value = value.trip;
  const deadline = input('input', { id: IDS.deadline, type: 'date' }, 'input', set('deadline'));
  deadline.value = value.deadline;
  const section = input('select', { id: IDS.section }, 'change', set('section')) as HTMLSelectElement;
  fillOptions(section, sections, value.section);
  return { open, trip, deadline, section };
}

/** Baut den Bereich „Anmeldung“ zu den Einstellungen `value` (aus `registrationFromFile`). */
export function registrationArea(value: EditorRegistration): RegistrationArea {
  let missing: RegistrationField[] = [];
  let current: EditorSection[] = [];

  const mark = (name: RegistrationField, element = document.getElementById(IDS[name])) => {
    if (element) markField(element, `${IDS[name]}-hint`, missing.includes(name) ? FILL : undefined);
  };
  /** Nimmt beim Tippen Hinweise weg, die nicht mehr stimmen; neue kommen erst beim nächsten Speichern dazu. */
  const refresh = () => {
    const still = findMissingRegistration(value, current);
    const gone = missing.filter((name) => !still.includes(name));
    missing = missing.filter((name) => still.includes(name));
    for (const name of gone) mark(name);
  };

  function render(sections: EditorSection[]) {
    current = sections;
    const fields = buildFields(value, sections, refresh);
    const area = h(
      'fieldset',
      { class: 'registration-panel' },
      h('legend', {}, 'Anmeldung'),
      h('label', { class: 'check' }, fields.open, 'Anmeldung offen'),
      h('p', { id: TEXT_REMINDER_ID, class: 'note' }, TEXT_REMINDER),
      h('label', { for: IDS.trip }, 'Name der Fahrt'),
      fields.trip,
      h('label', { for: IDS.deadline }, 'Anmeldeschluss'),
      fields.deadline,
      h('label', { for: IDS.section }, 'Abschnitt mit dem Knopf „Jetzt anmelden“'),
      fields.section,
      h('p', { class: 'note' }, 'Ist die Anmeldung offen, steht der Knopf am Ende dieses Abschnitts. Nach dem Anmeldeschluss schließt sie von selbst.'),
    );
    for (const name of ['trip', 'deadline', 'section'] as const) mark(name, fields[name]);
    return area;
  }

  return {
    value,
    render,
    showSections(sections) {
      current = sections;
      const select = document.getElementById(IDS.section);
      if (select instanceof HTMLSelectElement) fillOptions(select, sections, value.section);
    },
    check(sections) {
      current = sections;
      missing = findMissingRegistration(value, sections);
      return missing;
    },
    fieldId: (name) => IDS[name],
  };
}
