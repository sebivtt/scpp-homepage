// Bereich „Anmeldung“ im Bearbeitungsbereich /redaktion (SPT-01 Teil B, Issue #35). Szenarien S5 und S6 aus #8,
// Kommentar „Szenarien (06.12.2026)“; Pflichtangaben aus den Akzeptanzkriterien von #35. Welcher Abschnitt den Knopf
// „Jetzt anmelden“ bekommt, ist die vierte Einstellung (docs/entscheidungen.md, Eintrag zu #34, Nr. 7).
// Geprüft werden die Regeln und das Speichern gegen ein nachgebautes GitHub; Dirk und Anna sind erfunden, ebenso die
// Abschnitte (#41). Ob die gespeicherte Datei Knopf und Formular online bringt, prüfen die Tests zu #34 mit
// readRegistrationSettings, auf das sich hier jeder Test stützt.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addSection, planChanges, removeSection, sectionsFromFiles, type ChangePlan, type EditorSection } from '../../src/lib/redaktion/editor.ts';
import { createApi, loadState, saveChanges } from '../../src/lib/redaktion/github.ts';
import {
  findMissingRegistration,
  planRegistration,
  registrationFromFile,
  REGISTRATION_PATH,
  type EditorRegistration,
} from '../../src/lib/redaktion/registration.ts';
import { readRegistrationSettings } from '../../src/lib/registration/settings.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { testSectionFiles } from '../support/site-copy.ts';

const CLOSED = { open: false };
const OPEN_2099 = { open: true, trip: 'Testfahrt 2099', deadline: '2099-09-30', section: 'testfahrt' };

/** Die erfundenen Abschnitte und die Einstellungen der Anmeldung, wie sie auf `main` liegen. */
const repoFiles = (registration: object | undefined = CLOSED): Record<string, string | Uint8Array> => ({
  ...Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content])),
  ...(registration ? { [REGISTRATION_PATH]: `${JSON.stringify(registration, null, 2)}\n` } : {}),
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});

const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));
const keyOf = (list: EditorSection[], title: string) => list.find((section) => section.title === title)?.key ?? '';
const join = (...plans: ChangePlan[]): ChangePlan => ({ writes: plans.flatMap((plan) => plan.writes), deletes: plans.flatMap((plan) => plan.deletes) });

/** Lädt als `token`, lässt `change` Abschnitte und Anmeldung ändern und speichert beides zusammen, wie „Speichern“. */
async function editAndSave(fake: FakeGitHub, token: string, change: (registration: EditorRegistration, list: EditorSection[]) => EditorSection[] | void) {
  const github = api(fake, token);
  const state = await loadState(github);
  assert.ok(state.access);
  let list = sectionsFromFiles(state.files);
  const registration = registrationFromFile(state.registration, list);
  list = change(registration, list) ?? list;
  const plan = join(planChanges(list, state.files), planRegistration(registration, list, state.files, state.registration));
  return { result: await saveChanges(github, state.base, plan, state.login), plan };
}

/** Die Einstellungen der Anmeldung im offenen Vorschlag aus /redaktion. */
const savedRegistration = (fake: FakeGitHub) => JSON.parse(fake.filesOn(fake.openPulls()[0].head.ref)[REGISTRATION_PATH]) as unknown;

describe('S5: Dirk öffnet die Anmeldung in /redaktion', () => {
  it('Dirk sieht die Anmeldung geschlossen und ohne Angaben, wie sie gerade auf der Seite steht', async () => {
    const state = await loadState(api(createFakeGitHub(repoFiles()), 'token-dirk'));
    assert.ok(state.access);
    assert.deepEqual(registrationFromFile(state.registration, sectionsFromFiles(state.files)), { open: false, trip: '', deadline: '', section: '' });
  });

  it('S5: „Fahrt 2028“, Anmeldeschluss 30.09.2027, Knopf bei „Testfahrt 2099“, offen: kommt als Vorschlag, main bleibt', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { result } = await editAndSave(fake, 'token-dirk', (registration, list) => {
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: keyOf(list, 'Testfahrt 2099') });
    });
    assert.equal(result.status, 'saved');
    assert.deepEqual(savedRegistration(fake), { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'testfahrt' });
    // So, wie die Seite sie beim Bau liest: Knopf und Formular gehen damit online (#34).
    assert.deepEqual(readRegistrationSettings(savedRegistration(fake)), { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'testfahrt' });
    assert.deepEqual(JSON.parse(String(fake.filesOn('main')[REGISTRATION_PATH])), CLOSED);
  });

  it('S5: die Datei bleibt lesbar wie bisher, eine Angabe je Zeile', async () => {
    const fake = createFakeGitHub(repoFiles());
    await editAndSave(fake, 'token-dirk', (registration, list) => {
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: keyOf(list, 'Willkommen') });
    });
    assert.equal(
      fake.filesOn(fake.openPulls()[0].head.ref)[REGISTRATION_PATH],
      '{\n  "open": true,\n  "trip": "Fahrt 2028",\n  "deadline": "2027-09-30",\n  "section": "willkommen"\n}\n',
    );
  });

  it('S5: Dirk legt den Abschnitt der Fahrt neu an und hängt den Knopf gleich daran; beides kommt in einen Vorschlag', async () => {
    const fake = createFakeGitHub(repoFiles());
    const { result } = await editAndSave(fake, 'token-dirk', (registration, list) => {
      const next = addSection(list);
      const added = next.find((section) => !section.id) as EditorSection;
      Object.assign(added, { title: 'Fahrt 2028', body: 'Erfundener Text zur Fahrt.' });
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: added.key });
      return next;
    });
    assert.equal(result.status, 'saved');
    const files = fake.filesOn(fake.openPulls()[0].head.ref);
    assert.match(String(files['src/content/sections/fahrt-2028.md']), /Erfundener Text zur Fahrt\./);
    assert.equal((savedRegistration(fake) as { section: string }).section, 'fahrt-2028');
  });

  it('S5: Abschnitte und Anmeldung zusammen geändert ergeben einen Vorschlag, nicht zwei', async () => {
    const fake = createFakeGitHub(repoFiles());
    await editAndSave(fake, 'token-dirk', (registration, list) => {
      list[0].body = 'Neuer erfundener Text.';
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: list[1].key });
    });
    assert.equal(fake.openPulls().length, 1);
    assert.match(String(fake.filesOn(fake.openPulls()[0].head.ref)['src/content/sections/willkommen.md']), /Neuer erfundener Text\./);
  });

  it('ohne Änderung an der Anmeldung wird ihre Datei nicht geschrieben', async () => {
    for (const registration of [CLOSED, OPEN_2099]) {
      const fake = createFakeGitHub(repoFiles(registration));
      const state = await loadState(api(fake, 'token-dirk'));
      assert.ok(state.access);
      const list = sectionsFromFiles(state.files);
      assert.deepEqual(planRegistration(registrationFromFile(state.registration, list), list, state.files, state.registration), { writes: [], deletes: [] });
    }
  });
  it('steht dasselbe in anderer Reihenfolge in der Datei, gilt sie als unverändert (unabhängige Prüfung, Befund 3)', async () => {
    const handWritten = '{"trip": "Testfahrt 2099", "open": false, "deadline": "2099-09-30", "section": "testfahrt"}\n';
    const fake = createFakeGitHub({ ...repoFiles(), [REGISTRATION_PATH]: handWritten });
    const state = await loadState(api(fake, 'token-dirk'));
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    assert.deepEqual(planRegistration(registrationFromFile(state.registration, list), list, state.files, state.registration), { writes: [], deletes: [] });
  });
});

describe('S6: Dirk schaltet die Anmeldung ab', () => {
  it('Dirk sieht die offene Anmeldung mit Fahrt, Anmeldeschluss und Abschnitt', async () => {
    const state = await loadState(api(createFakeGitHub(repoFiles(OPEN_2099)), 'token-dirk'));
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    assert.deepEqual(registrationFromFile(state.registration, list), {
      open: true,
      trip: 'Testfahrt 2099',
      deadline: '2099-09-30',
      section: keyOf(list, 'Testfahrt 2099'),
    });
  });

  it('S6: „offen“ aus und speichern: Die Seite liest die Anmeldung als geschlossen', async () => {
    const fake = createFakeGitHub(repoFiles(OPEN_2099));
    const { result } = await editAndSave(fake, 'token-dirk', (registration) => {
      registration.open = false;
    });
    assert.equal(result.status, 'saved');
    assert.deepEqual(readRegistrationSettings(savedRegistration(fake)), { open: false });
  });

  it('S6: Fahrt, Anmeldeschluss und Abschnitt bleiben gespeichert, damit Dirk später nur wieder einschalten muss', async () => {
    const fake = createFakeGitHub(repoFiles(OPEN_2099));
    await editAndSave(fake, 'token-dirk', (registration) => {
      registration.open = false;
    });
    assert.deepEqual(savedRegistration(fake), { ...OPEN_2099, open: false });
  });
});

describe('Pflichtangaben: Ist „offen“ an, sind Name, Anmeldeschluss und Abschnitt Pflicht', () => {
  const list = () => sectionsFromFiles(Object.entries(testSectionFiles()).flatMap(([name, text]) => (name.endsWith('.md') ? [{ id: name.slice(0, -3), text: String(text) }] : [])));
  const registration = (values: Partial<EditorRegistration>, sections: EditorSection[]): EditorRegistration => ({
    open: true,
    trip: 'Fahrt 2028',
    deadline: '2027-09-30',
    section: sections[1].key,
    ...values,
  });

  it('mit allen Angaben fehlt nichts', () => {
    const sections = list();
    assert.deepEqual(findMissingRegistration(registration({}, sections), sections), []);
  });

  it('ohne Name, Anmeldeschluss und Abschnitt fehlen alle drei, in der Reihenfolge auf dem Bildschirm', () => {
    const sections = list();
    assert.deepEqual(findMissingRegistration(registration({ trip: '', deadline: '', section: '' }, sections), sections), ['trip', 'deadline', 'section']);
  });

  it('nur Leerzeichen als Name der Fahrt zählen nicht', () => {
    const sections = list();
    assert.deepEqual(findMissingRegistration(registration({ trip: '   ' }, sections), sections), ['trip']);
  });

  it('ein Datum, das es nicht gibt, gilt als fehlender Anmeldeschluss', () => {
    const sections = list();
    assert.deepEqual(findMissingRegistration(registration({ deadline: '2027-02-30' }, sections), sections), ['deadline']);
    // Unmöglicher Monat aus einer von Hand bearbeiteten Datei: „fehlt“ statt Abbruch (unabhängige Prüfung, Befund 2).
    assert.deepEqual(findMissingRegistration(registration({ deadline: '2027-13-01' }, sections), sections), ['deadline']);
  });

  it('löscht Dirk den Abschnitt mit dem Knopf, fehlt der Abschnitt; sonst bräche der Bau ab', () => {
    const sections = list();
    const open = registration({}, sections);
    const fewer = removeSection(sections, open.section);
    assert.deepEqual(findMissingRegistration(open, fewer), ['section']);
  });

  it('ist die Anmeldung geschlossen, ist nichts Pflicht', () => {
    const sections = list();
    assert.deepEqual(findMissingRegistration({ open: false, trip: '', deadline: '', section: '' }, sections), []);
  });

  it('geschlossen und der Abschnitt gelöscht: Gespeichert wird ohne Abschnitt, damit der Bau nicht abbricht', async () => {
    const fake = createFakeGitHub(repoFiles({ ...OPEN_2099, open: false }));
    const { result } = await editAndSave(fake, 'token-dirk', (_registration, sections) => removeSection(sections, keyOf(sections, 'Testfahrt 2099')));
    assert.equal(result.status, 'saved');
    assert.deepEqual(savedRegistration(fake), { open: false, trip: 'Testfahrt 2099', deadline: '2099-09-30' });
  });

  it('steht in der Datei ein Abschnitt, den es nicht mehr gibt, ist kein Abschnitt gewählt', async () => {
    const state = await loadState(api(createFakeGitHub(repoFiles({ ...OPEN_2099, section: 'gibt-es-nicht' })), 'token-dirk'));
    assert.ok(state.access);
    assert.equal(registrationFromFile(state.registration, sectionsFromFiles(state.files)).section, '');
  });

  it('eine fehlende oder kaputte Datei zeigt die Anmeldung geschlossen statt den Bearbeitungsbereich zu sperren', () => {
    const sections = list();
    for (const text of [undefined, '', '{ kaputt', '[]', 'null']) {
      assert.deepEqual(registrationFromFile(text, sections), { open: false, trip: '', deadline: '', section: '' }, String(text));
    }
  });
});

describe('Speichern der Anmeldung über GitHub', () => {
  it('Carla ohne Schreibrecht kann die Anmeldung nicht öffnen', async () => {
    const fake = createFakeGitHub(repoFiles());
    const dirk = await loadState(api(fake, 'token-dirk'));
    assert.ok(dirk.access);
    const plan = { writes: [{ path: REGISTRATION_PATH, content: `${JSON.stringify(OPEN_2099)}\n` }], deletes: [] };
    await assert.rejects(saveChanges(api(fake, 'token-carla'), dirk.base, plan, 'carla-beispiel'));
    assert.deepEqual(fake.openPulls(), []);
  });

  it('andere Dateien neben den Einstellungen der Anmeldung bleiben gesperrt', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-dirk');
    const state = await loadState(github);
    assert.ok(state.access);
    for (const path of ['src/content/andere.json', 'src/content.config.ts', 'src/content/sections/registration.json', 'registration.json']) {
      await assert.rejects(saveChanges(github, state.base, { writes: [{ path, content: '{}' }], deletes: [] }, state.login), /Abschnitt|Anmeldung/, path);
    }
    // Die Einstellungen der Anmeldung lassen sich ändern, aber nie löschen.
    await assert.rejects(saveChanges(github, state.base, { writes: [], deletes: [REGISTRATION_PATH] }, state.login), /Abschnitt|Anmeldung/);
    assert.deepEqual(fake.openPulls(), []);
  });

  it('ändert Sebastian die Anmeldung auf main, nachdem Dirk geladen hat, gibt es den Hinweis statt still zu überschreiben (wie S15)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-dirk');
    const state = await loadState(github);
    assert.ok(state.access);
    fake.changeMain(REGISTRATION_PATH, `${JSON.stringify(OPEN_2099, null, 2)}\n`);
    const list = sectionsFromFiles(state.files);
    const registration = registrationFromFile(state.registration, list);
    Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: list[0].key });
    const plan = planRegistration(registration, list, state.files, state.registration);
    assert.deepEqual(await saveChanges(github, state.base, plan, state.login), { status: 'conflict' });
    assert.deepEqual(fake.openPulls(), []);
  });

  it('Anna speichert einen Text, Dirk danach auf dem alten Stand die Anmeldung: Hinweis, Annas Text bleibt (S15)', async () => {
    const fake = createFakeGitHub(repoFiles());
    const dirkState = await loadState(api(fake, 'token-dirk'));
    assert.ok(dirkState.access);
    await editAndSave(fake, 'token-anna', (_registration, list) => {
      list[0].body = 'Annas Text.';
    });
    const list = sectionsFromFiles(dirkState.files);
    const registration = registrationFromFile(dirkState.registration, list);
    Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: list[0].key });
    const plan = planRegistration(registration, list, dirkState.files, dirkState.registration);
    assert.deepEqual(await saveChanges(api(fake, 'token-dirk'), dirkState.base, plan, 'dirk-beispiel'), { status: 'conflict' });
    assert.deepEqual(readRegistrationSettings(savedRegistration(fake)), { open: false });
  });

  it('ändert sich auf main nur Code, speichert Dirk die Anmeldung ohne Hinweis', async () => {
    const fake = createFakeGitHub(repoFiles());
    const github = api(fake, 'token-dirk');
    const state = await loadState(github);
    assert.ok(state.access);
    fake.changeMain('src/pages/impressum.astro', '<h1>Impressum neu</h1>');
    const list = sectionsFromFiles(state.files);
    const registration = registrationFromFile(state.registration, list);
    Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: list[0].key });
    const result = await saveChanges(github, state.base, planRegistration(registration, list, state.files, state.registration), state.login);
    assert.equal(result.status, 'saved');
  });

  it('der Vorschlag sagt, dass er auch die Anmeldung ändern kann und trotzdem automatisch online geht', async () => {
    const fake = createFakeGitHub(repoFiles());
    await editAndSave(fake, 'token-dirk', (registration, list) => {
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: list[0].key });
    });
    const body = fake.pullBody(fake.openPulls()[0].number);
    assert.ok(body.includes(REGISTRATION_PATH), body);
    assert.match(body, /automatisch übernommen/);
  });
});

describe('S5, S6: Speichern und dann neu laden', () => {
  it('nach dem Speichern sieht Dirk die Anmeldung so, wie er sie gespeichert hat', async () => {
    const fake = createFakeGitHub(repoFiles());
    await editAndSave(fake, 'token-dirk', (registration, list) => {
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: keyOf(list, 'Testfahrt 2099') });
    });
    const state = await loadState(api(fake, 'token-dirk'));
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    assert.deepEqual(registrationFromFile(state.registration, list), {
      open: true,
      trip: 'Fahrt 2028',
      deadline: '2027-09-30',
      section: keyOf(list, 'Testfahrt 2099'),
    });
  });
});

describe('Speichern nach der automatischen Übernahme (#29) mit der Anmeldung', () => {
  it('Dirks Vorschlag mit der Anmeldung ist online, er ändert sie noch einmal: neuer Vorschlag, kein Hinweis', async () => {
    const fake = createFakeGitHub(repoFiles());
    await editAndSave(fake, 'token-dirk', (registration, list) => {
      Object.assign(registration, { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: list[1].key });
    });
    const github = api(fake, 'token-dirk');
    const state = await loadState(github);
    assert.ok(state.access && state.pullRequest);
    const first = state.pullRequest.number;
    fake.mergePull(first, { deleteBranch: true });
    const list = sectionsFromFiles(state.files);
    const registration = registrationFromFile(state.registration, list);
    registration.trip = 'Fahrt 2028 (verschoben)';
    const result = await saveChanges(github, state.base, planRegistration(registration, list, state.files, state.registration), state.login);
    assert.equal(result.status, 'saved');
    assert.notEqual(fake.openPulls()[0].number, first);
    assert.equal((savedRegistration(fake) as { trip: string }).trip, 'Fahrt 2028 (verschoben)');
  });
});
