// Rauchtests für den Bereich „Anmeldung“ in /redaktion (SPT-01 Teil B, Issue #35) mit WebKit in iPhone-Größe.
// Szenarien S5 und S6 aus #8, Kommentar „Szenarien (06.12.2026)“; Pflichtangaben aus den Akzeptanzkriterien von #35.
// GitHub ist nachgebaut (tests/support/fake-github.ts); Dirk und die Abschnitte sind erfunden (#41).
import { expect, test, type Page } from '@playwright/test';
import { contrastProblems } from '../support/contrast.ts';
import { createFakeGitHub } from '../support/fake-github.ts';
import { card, expectTitles, openAs, repoFiles, save, savedFiles, startTitles, titleField } from '../support/redaktion-page.ts';

const REGISTRATION = 'src/content/registration.json';
const OPEN_2099 = { open: true, trip: 'Testfahrt 2099', deadline: '2099-09-30', section: 'testfahrt' };

const area = (page: Page) => page.getByRole('group', { name: 'Anmeldung' });
const openBox = (page: Page) => area(page).getByLabel('Anmeldung offen');
const tripField = (page: Page) => area(page).getByLabel('Name der Fahrt');
const deadlineField = (page: Page) => area(page).getByLabel('Anmeldeschluss');
const sectionField = (page: Page) => area(page).getByLabel('Abschnitt mit dem Knopf „Jetzt anmelden“');

/** Die Dateien mit einer bestimmten Anmeldung auf `main`. */
const withRegistration = (registration: object) => ({ ...repoFiles(), [REGISTRATION]: `${JSON.stringify(registration, null, 2)}\n` });
const savedRegistration = (fake: ReturnType<typeof createFakeGitHub>) => JSON.parse(savedFiles(fake)[REGISTRATION] ?? 'null') as unknown;

test('Dirk sieht den Bereich „Anmeldung“ mit geschlossener Anmeldung und allen Abschnitten zur Wahl', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-dirk');
  await expectTitles(page, startTitles);
  await expect(openBox(page)).not.toBeChecked();
  await expect(tripField(page)).toHaveValue('');
  await expect(deadlineField(page)).toHaveValue('');
  await expect(sectionField(page).getByRole('option')).toHaveText(['Bitte wählen', ...startTitles]);
});

test('S5: Dirk trägt „Fahrt 2028“ mit Anmeldeschluss 30.09.2027 ein, schaltet „offen“ ein und speichert', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-dirk');
  await tripField(page).fill('Fahrt 2028');
  await deadlineField(page).fill('2027-09-30');
  await sectionField(page).selectOption({ label: startTitles[1] });
  await openBox(page).check();
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  expect(savedRegistration(fake)).toEqual({ open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'testfahrt' });
  // Nach dem Speichern steht die Anmeldung so da, wie Dirk sie gespeichert hat.
  await expect(openBox(page)).toBeChecked();
  await expect(tripField(page)).toHaveValue('Fahrt 2028');
  await expect(deadlineField(page)).toHaveValue('2027-09-30');
  await expect(sectionField(page)).toHaveValue(/testfahrt/);
});

test('S5: ein neuer Abschnitt steht mit seiner Überschrift zur Wahl, sobald Dirk sie tippt', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-dirk');
  await page.getByRole('button', { name: 'Neuer Abschnitt' }).click();
  await titleField(card(page, 2)).fill('Fahrt 2028');
  await card(page, 2).getByLabel('Text', { exact: true }).fill('Erfundener Text zur Fahrt.');
  await sectionField(page).selectOption({ label: 'Fahrt 2028' });
  await tripField(page).fill('Fahrt 2028');
  await deadlineField(page).fill('2027-09-30');
  await openBox(page).check();
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  expect(savedRegistration(fake)).toEqual({ open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'fahrt-2028' });
});

test('S6: Dirk schaltet die offene Anmeldung ab und speichert', async ({ page }) => {
  const fake = createFakeGitHub(withRegistration(OPEN_2099));
  await openAs(page, fake, 'token-dirk');
  await expect(openBox(page)).toBeChecked();
  await expect(tripField(page)).toHaveValue('Testfahrt 2099');
  await expect(deadlineField(page)).toHaveValue('2099-09-30');
  await expect(sectionField(page).locator('option:checked')).toHaveText(startTitles[1]);
  await openBox(page).uncheck();
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  expect(savedRegistration(fake)).toEqual({ ...OPEN_2099, open: false });
});

test('Ist „offen“ an, sind Name, Anmeldeschluss und Abschnitt Pflicht: „Bitte ausfüllen“, nichts wird gespeichert', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-dirk');
  await openBox(page).check();
  await save(page);
  for (const field of [tripField(page), deadlineField(page), sectionField(page)]) {
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription('Bitte ausfüllen');
  }
  await expect(tripField(page)).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('Bitte die markierten Felder ausfüllen.');
  expect(fake.openPulls()).toEqual([]);
  // Sobald ein Feld gefüllt ist, verschwindet sein Hinweis.
  await tripField(page).fill('Fahrt 2028');
  await expect(tripField(page)).not.toHaveAttribute('aria-invalid', 'true');
});

test('Löscht Dirk den Abschnitt mit dem Knopf bei offener Anmeldung, fehlt der Abschnitt und nichts wird gespeichert', async ({ page }) => {
  const fake = createFakeGitHub(withRegistration(OPEN_2099));
  await openAs(page, fake, 'token-dirk');
  await card(page, 1).getByRole('button', { name: 'Löschen' }).click();
  await expect(sectionField(page).getByRole('option')).toHaveText(['Bitte wählen', startTitles[0], startTitles[2]]);
  await save(page);
  await expect(sectionField(page)).toHaveAccessibleDescription('Bitte ausfüllen');
  expect(fake.openPulls()).toEqual([]);
});

test('Nur die Anmeldung geändert und nicht gespeichert: Vor dem Abmelden kommt die Rückfrage', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-dirk');
  await tripField(page).fill('Fahrt 2028');
  let asked = '';
  page.once('dialog', (dialog) => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await page.getByRole('button', { name: 'Abmelden' }).click();
  expect(asked).toContain('noch nicht gespeichert');
});

test('Ohne Änderung an Abschnitten und Anmeldung gibt es nichts zu speichern', async ({ page }) => {
  const fake = createFakeGitHub(withRegistration(OPEN_2099));
  await openAs(page, fake, 'token-dirk');
  await expect(openBox(page)).toBeChecked();
  await save(page);
  await expect(page.getByRole('status')).toHaveText('Es gibt nichts zu speichern.');
  expect(fake.openPulls()).toEqual([]);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('der Bereich „Anmeldung“ passt auf den Bildschirm und ist gut lesbar, auch mit Hinweisen', async ({ page }) => {
      const fake = createFakeGitHub(repoFiles());
      await openAs(page, fake, 'token-dirk');
      await openBox(page).check();
      await save(page);
      await expect(sectionField(page)).toHaveAccessibleDescription('Bitte ausfüllen');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      expect(await contrastProblems(page)).toEqual([]);
    });
  });
}
