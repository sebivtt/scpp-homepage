// Rauchtests zum Hinweis in /redaktion, wenn der offene Vorschlag nicht mehr zu main passt (Issue #42), mit WebKit in
// iPhone-Größe. Szenarien S2–S4 aus #42, Kommentar „Szenarien (07.12.2026)“; die Regeln dahinter prüft
// tests/unit/redaktion-vorschlag.test.ts. GitHub ist nachgebaut; Anna, Dirk und alle Texte sind erfunden (#41).
import { expect, test, type Locator, type Page } from '@playwright/test';
import { planChanges, sectionsFromFiles, type EditorSection } from '../../src/lib/redaktion/editor.ts';
import { createApi, saveChanges } from '../../src/lib/redaktion/github.ts';
import { loadAs } from '../support/load-state.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { card, expectTitles, openAs, repoFiles, save, savedFiles, textField } from '../support/redaktion-page.ts';
import { sectionFile } from '../support/site-copy.ts';

const WILLKOMMEN = 'src/content/sections/willkommen.md';
const TESTFAHRT = 'src/content/sections/testfahrt.md';
/** Der Hinweis zur ganzen Fassung; bei einzelnen Angaben nennt er sie seit #89 (redaktion-widerspruch.spec.ts). */
const hint = (title: string) =>
  `„${title}“ wurde inzwischen auf der Seite geändert. Die Änderung aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Fassung von der Seite. Den Text aus dem Vorschlag kannst du unten kopieren.`;
const copyField = (scope: Locator | Page) => scope.getByLabel('Text aus dem Vorschlag');

/** Anna hat schon gespeichert (wie unter /redaktion); ihr Vorschlag ist offen. */
async function annaProposal(fake: FakeGitHub, change: (list: EditorSection[]) => void) {
  const anna = createApi('token-anna', (input, init) => fake.handle(new Request(input, init)));
  const state = await loadAs(anna);
  const list = sectionsFromFiles(state.files);
  change(list);
  const result = await saveChanges(anna, state.base, planChanges(list, state.files), state.login);
  if (result.status !== 'saved') throw new Error('Annas Vorschlag ließ sich nicht speichern');
}

test('S2 und S3: Dirk sieht die Fassung von der Seite, darüber den Hinweis, darunter Annas Text; angepasst gespeichert kommt er in den Vorschlag', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await annaProposal(fake, (list) => {
    list[0].body = 'Annas Text.';
  });
  fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von der Seite.'));
  await openAs(page, fake, 'token-dirk');
  const first = card(page, 0);
  await expect(textField(first)).toHaveValue('Text von der Seite.');
  await expect(first).toContainText(
    '„Willkommen“ wurde inzwischen auf der Seite geändert. Der Text aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt der Text von der Seite. Den Text aus dem Vorschlag kannst du unten kopieren.',
  );
  await expect(copyField(first)).toHaveValue('Annas Text.');
  await expect(copyField(first)).toHaveAttribute('readonly');
  await expect(copyField(page)).toHaveCount(1);
  await textField(first).fill('Annas Text, von Dirk angepasst.');
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  expect(fake.openPulls()).toHaveLength(1);
  expect(savedFiles(fake)[WILLKOMMEN]).toContain('Annas Text, von Dirk angepasst.');
});

test('S4: Online gelöscht: Der Abschnitt fehlt, über den Abschnitten steht der Hinweis mit Annas Text', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await annaProposal(fake, (list) => {
    list[1].body = 'Annas Fahrt.';
  });
  fake.changeMain(TESTFAHRT, undefined);
  await openAs(page, fake, 'token-dirk');
  await expectTitles(page, ['Willkommen', 'Testspiel']);
  const notice = page.getByRole('region', { name: 'Testfahrt 2099' });
  await expect(notice).toContainText(hint('Testfahrt 2099'));
  await expect(copyField(notice)).toHaveValue('Annas Fahrt.');
});

test('S4: Im Vorschlag gelöscht, online geändert: Der Abschnitt ist wieder da, mit Hinweis, ohne Text zum Kopieren', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await annaProposal(fake, (list) => {
    list.splice(1, 1);
  });
  fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
  await openAs(page, fake, 'token-dirk');
  const second = card(page, 1);
  await expect(textField(second)).toHaveValue('Neuer Text von der Seite.');
  await expect(second).toContainText(
    '„Testfahrt 2099“ wurde inzwischen auf der Seite geändert. Die Änderung aus dem offenen Vorschlag passt nicht mehr dazu; hier steht jetzt die Fassung von der Seite.',
  );
  await expect(second).not.toContainText('kopieren');
  await expect(copyField(page)).toHaveCount(0);
});
