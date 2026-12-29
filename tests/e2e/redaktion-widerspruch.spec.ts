// Rauchtests zum Hinweis und zum Kopierfeld in /redaktion, wenn nur ein Teil eines Abschnitts ersetzt wurde (Issue #89),
// mit WebKit in iPhone-Größe. Szenarien S1–S6 aus #89, Kommentar „Szenarien (21.12.2026)“; die Regel dahinter und alle
// Fassungen des Wortlauts prüft tests/unit/redaktion-widerspruch.test.ts. GitHub ist nachgebaut, alle Texte sind erfunden.
import { expect, test, type Locator } from '@playwright/test';
import { moveSection, planChanges, sectionsFromFiles, type EditorSection } from '../../src/lib/redaktion/editor.ts';
import { createApi, saveChanges } from '../../src/lib/redaktion/github.ts';
import { createFakeGitHub } from '../support/fake-github.ts';
import { loadAs } from '../support/load-state.ts';
import { card, expectTitles, openAs, repoFiles, textField, titleField } from '../support/redaktion-page.ts';
import { sectionFile } from '../support/site-copy.ts';

const WILLKOMMEN = 'src/content/sections/willkommen.md';
const TESTFAHRT = 'src/content/sections/testfahrt.md';
const REGISTRATION = 'src/content/registration.json';
const OLD_TEXT = 'Wir sind ein erfundener Club für die Tests.\n\nMitfahren kann, wer eingeladen wird.';

/** Felder zum Kopieren mit ihrer Beschriftung; die Eingabefelder heißen anders. */
const copyFields = (scope: Locator) => scope.getByLabel(/aus dem Vorschlag$/);

/** Nachgebautes GitHub mit Annas offenem Vorschlag, danach mit Bens Änderung auf der Seite. */
async function conflict(anna: (list: EditorSection[]) => EditorSection[], ben: Record<string, string>, extra: { path: string; content: string }[] = []) {
  const fake = createFakeGitHub(repoFiles());
  const github = createApi('token-anna', (input, init) => fake.handle(new Request(input, init)));
  const state = await loadAs(github);
  const plan = planChanges(anna(sectionsFromFiles(state.files)), state.files);
  const result = await saveChanges(github, state.base, { ...plan, writes: [...plan.writes, ...extra] }, state.login);
  if (result.status !== 'saved') throw new Error('Annas Vorschlag ließ sich nicht speichern');
  for (const [path, content] of Object.entries(ben)) fake.changeMain(path, content);
  return fake;
}

const changeFirst = (next: Partial<EditorSection>) => (list: EditorSection[]) => [{ ...list[0], ...next }, ...list.slice(1)];

test('S1: Der Text widerspricht, die Reihenfolge bleibt: Bens Text an Annas Stelle, darunter Annas Text zum Kopieren', async ({ page }) => {
  const fake = await conflict((list) => moveSection(changeFirst({ body: 'Annas Text.' })(list), list[0].key, 1), {
    [WILLKOMMEN]: sectionFile('Willkommen', 10, 'Bens Text.'),
  });
  await openAs(page, fake, 'token-anna');
  await expectTitles(page, ['Testfahrt 2099', 'Willkommen', 'Testspiel']);
  const second = card(page, 1);
  await expect(textField(second)).toHaveValue('Bens Text.');
  await expect(second).toContainText('hier steht jetzt der Text von der Seite. Deine übrigen Änderungen an diesem Abschnitt sind geblieben. Den Text aus');
  await expect(copyFields(second)).toHaveCount(1);
  await expect(second.getByLabel('Text aus dem Vorschlag', { exact: true })).toHaveValue('Annas Text.');
});

test('S2: Nur die Reihenfolge widerspricht: Hinweis ohne Kopierfeld, Annas Text bleibt', async ({ page }) => {
  const fake = await conflict((list) => moveSection(list.map((entry, index) => (index === 1 ? { ...entry, body: 'Annas Fahrt.' } : entry)), list[1].key, -1), {
    [TESTFAHRT]: String(repoFiles()[TESTFAHRT]).replace('position: 20', 'position: 40'),
  });
  await openAs(page, fake, 'token-anna');
  await expectTitles(page, ['Willkommen', 'Testfahrt 2099', 'Testspiel']);
  const second = card(page, 1);
  await expect(textField(second)).toHaveValue('Annas Fahrt.');
  await expect(second).toContainText('hier steht jetzt die Reihenfolge von der Seite. Deine übrigen Änderungen an diesem Abschnitt sind geblieben.');
  await expect(second).not.toContainText('kopieren');
  await expect(copyFields(page.getByRole('main'))).toHaveCount(0);
});

test('S3: Nur die Überschrift widerspricht: Bens Überschrift mit Annas Text, Annas Überschrift zum Kopieren', async ({ page }) => {
  const fake = await conflict(changeFirst({ title: 'Wer wir sind', body: 'Annas Text.' }), { [WILLKOMMEN]: sectionFile('Unser Verein', 10, OLD_TEXT) });
  await openAs(page, fake, 'token-anna');
  const first = card(page, 0);
  await expect(titleField(first).first()).toHaveValue('Unser Verein');
  await expect(textField(first)).toHaveValue('Annas Text.');
  await expect(first).toContainText('„Unser Verein“ wurde inzwischen auf der Seite geändert. Die Überschrift aus dem offenen Vorschlag passt nicht mehr dazu;');
  await expect(copyFields(first)).toHaveCount(1);
  await expect(first.getByLabel('Überschrift aus dem Vorschlag', { exact: true })).toHaveValue('Wer wir sind');
});

test('S4: Überschrift und Text widersprechen: Alles von der Seite, beides zum Kopieren', async ({ page }) => {
  const fake = await conflict(changeFirst({ title: 'Wer wir sind', body: 'Annas Text.' }), { [WILLKOMMEN]: sectionFile('Unser Verein', 10, 'Bens Text.') });
  await openAs(page, fake, 'token-anna');
  const first = card(page, 0);
  await expect(titleField(first).first()).toHaveValue('Unser Verein');
  await expect(textField(first)).toHaveValue('Bens Text.');
  await expect(first).toContainText('hier stehen jetzt Überschrift und Text von der Seite. Überschrift und Text aus dem Vorschlag kannst du unten kopieren.');
  await expect(copyFields(first)).toHaveCount(1);
  await expect(first.getByLabel('Überschrift und Text aus dem Vorschlag', { exact: true })).toHaveValue('Wer wir sind\n\nAnnas Text.');
});

test('S5: Beide haben nur den Text geändert: Bens Text, Hinweis im neuen Wortlaut, Annas Text zum Kopieren', async ({ page }) => {
  const fake = await conflict(changeFirst({ body: 'Annas Text.' }), { [WILLKOMMEN]: sectionFile('Willkommen', 10, 'Bens Text.') });
  await openAs(page, fake, 'token-anna');
  const first = card(page, 0);
  await expect(textField(first)).toHaveValue('Bens Text.');
  await expect(first).toContainText('hier steht jetzt der Text von der Seite. Den Text aus dem Vorschlag kannst du unten kopieren.');
  await expect(first).not.toContainText('Deine übrigen Änderungen');
  await expect(first.getByLabel('Text aus dem Vorschlag', { exact: true })).toHaveValue('Annas Text.');
});

test('S6: Anmeldung: alle Angaben von der Seite, Hinweis und Angaben zum Kopieren wie bisher', async ({ page }) => {
  const settings = (trip: string, deadline: string) => `${JSON.stringify({ open: false, trip, deadline }, null, 2)}\n`;
  const fake = await conflict((list) => list, { [REGISTRATION]: settings('Bens Fahrt', '2099-10-31') }, [{ path: REGISTRATION, content: settings('Annas Fahrt', '2099-09-30') }]);
  await openAs(page, fake, 'token-anna');
  await expect(page.getByLabel('Name der Fahrt')).toHaveValue('Bens Fahrt');
  await expect(page.getByLabel('Anmeldeschluss')).toHaveValue('2099-10-31');
  await expect(page.getByRole('main')).toContainText(
    '„Anmeldung“ wurde inzwischen auf der Seite geändert. Die Änderung aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Fassung von der Seite. Den Text aus dem Vorschlag kannst du unten kopieren.',
  );
  await expect(page.getByLabel('Text aus dem Vorschlag', { exact: true })).toHaveValue('Anmeldung offen: nein\nName der Fahrt: Annas Fahrt\nAnmeldeschluss: 2099-09-30');
});
