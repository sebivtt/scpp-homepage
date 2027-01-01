// Rauchtests für den Bereich „Anmeldung“ in /redaktion (SPT-01 Teil B, Issue #35) mit WebKit in iPhone-Größe.
// Szenarien S5 und S6 aus #8, Kommentar „Szenarien (06.12.2026)“; Pflichtangaben aus den Akzeptanzkriterien von #35.
// Mit „#148“ davor: die Szenarien aus #148, Kommentar „Szenarien (01.01.2027)“ (S4 bei offener Anmeldung steht in
// tests/e2e/anmeldung.spec.ts).
// GitHub ist nachgebaut (tests/support/fake-github.ts); Dirk und die Abschnitte sind erfunden (#41).
import { expect, test, type Page } from '@playwright/test';
import { contrastProblems } from '../support/contrast.ts';
import { createFakeGitHub } from '../support/fake-github.ts';
import { card, deleteSection, expectTitles, openAs, repoFiles, save, savedFiles, startTitles, titleField } from '../support/redaktion-page.ts';

const REGISTRATION = 'src/content/registration.json';
const OPEN_2099 = { open: true, trip: 'Testfahrt 2099', deadline: '2099-09-30', section: 'testfahrt' };

// Wortlaut aus #148; „30. September“ ist ein festes Beispiel.
const TEXT_REMINDER =
  'Der Text des Abschnitts mit dem Knopf ändert sich nicht mit. Pass ihn beim Öffnen und Schließen selbst an. Bei offener Anmeldung gehören Termin, Ort und Kosten hinein. Schreib am besten „Anmeldung bis 30. September“, dann stimmt der Text auch nach dem Anmeldeschluss.';
const END_NOTE = 'Ist die Anmeldung offen, steht der Knopf am Ende dieses Abschnitts. Nach dem Anmeldeschluss schließt sie von selbst.';

const area = (page: Page) => page.getByRole('group', { name: 'Anmeldung' });
const openBox = (page: Page) => area(page).getByLabel('Anmeldung offen');
const tripField = (page: Page) => area(page).getByLabel('Name der Fahrt');
const deadlineField = (page: Page) => area(page).getByLabel('Anmeldeschluss');
const sectionField = (page: Page) => area(page).getByLabel('Abschnitt mit dem Knopf „Jetzt anmelden“');
const reminder = (page: Page) => area(page).getByText(TEXT_REMINDER, { exact: true });

/** Der Hinweis aus #148 ist zu sehen, steht zwischen „Anmeldung offen“ und „Name der Fahrt“ und wird beim Häkchen vorgelesen. */
async function expectReminder(page: Page) {
  await expect(reminder(page)).toBeVisible();
  await expect(openBox(page)).toHaveAccessibleDescription(TEXT_REMINDER);
  const [box, note, trip] = [await openBox(page).boundingBox(), await reminder(page).boundingBox(), await tripField(page).boundingBox()];
  if (!box || !note || !trip) throw new Error('Häkchen, Hinweis oder „Name der Fahrt“ ist nicht zu sehen.');
  expect(note.y).toBeGreaterThanOrEqual(box.y + box.height);
  expect(note.y + note.height).toBeLessThanOrEqual(trip.y);
}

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
  await deleteSection(card(page, 1));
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

test('#148 S1: Der Hinweis zum Text steht schon vor dem Öffnen unter „Anmeldung offen“ und bleibt danach stehen', async ({ page }) => {
  await openAs(page, createFakeGitHub(repoFiles()), 'token-dirk');
  await expect(openBox(page)).not.toBeChecked();
  await expectReminder(page);
  await openBox(page).check();
  await expectReminder(page);
});

test('#148 S2: Bei offener Anmeldung steht derselbe Hinweis da und bleibt nach dem Schließen stehen', async ({ page }) => {
  await openAs(page, createFakeGitHub(withRegistration(OPEN_2099)), 'token-dirk');
  await expect(openBox(page)).toBeChecked();
  await expectReminder(page);
  await openBox(page).uncheck();
  await expectReminder(page);
});

test('#148: Der bisherige Hinweis steht unverändert am Ende des Bereichs und sieht aus wie der neue', async ({ page }) => {
  await openAs(page, createFakeGitHub(repoFiles()), 'token-dirk');
  const endNote = area(page).getByText(END_NOTE, { exact: true });
  const [note, section] = [await endNote.boundingBox(), await sectionField(page).boundingBox()];
  if (!note || !section) throw new Error('Hinweis oder Auswahl des Abschnitts ist nicht zu sehen.');
  expect(note.y).toBeGreaterThanOrEqual(section.y + section.height);
  const look = (element: Element) => {
    const { fontSize, fontWeight, color } = getComputedStyle(element);
    return { fontSize, fontWeight, color };
  };
  expect(await reminder(page).evaluate(look)).toEqual(await endNote.evaluate(look));
});

test('#148 S3: Dirk öffnet die Anmeldung, lässt den Text, wie er ist, und speichert ohne Rückfrage', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  const dialogs: string[] = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    void dialog.accept();
  });
  await openAs(page, fake, 'token-dirk');
  await expectReminder(page);
  await openBox(page).check();
  await tripField(page).fill('Fahrt 2028');
  await deadlineField(page).fill('2027-09-30');
  await sectionField(page).selectOption({ label: startTitles[1] });
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  expect(dialogs).toEqual([]);
  // Gespeichert ist nur die Anmeldung; die Abschnitte sind Datei für Datei gleich.
  expect(savedRegistration(fake)).toEqual({ open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'testfahrt' });
  const withoutRegistration = (files: Record<string, string>) => ({ ...files, [REGISTRATION]: '' });
  expect(withoutRegistration(savedFiles(fake))).toEqual(withoutRegistration(fake.filesOn('main')));
  await expectReminder(page);
});

for (const path of ['/', '/anmeldung']) {
  test(`#148 S4: Anna sieht den Hinweis auf ${path} bei geschlossener Anmeldung nirgends`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await expect(page.locator('body')).not.toContainText('Pass ihn beim Öffnen und Schließen selbst an');
  });
}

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

    test('#148 S5: Der Hinweis zum Text passt auf den Bildschirm und ist gut lesbar, auch wenn darunter „Bitte ausfüllen“ steht', async ({ page }) => {
      await openAs(page, createFakeGitHub(repoFiles()), 'token-dirk');
      await openBox(page).check();
      await save(page);
      await expect(tripField(page)).toHaveAccessibleDescription('Bitte ausfüllen');
      await expectReminder(page);
      const box = await reminder(page).boundingBox();
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      expect(await contrastProblems(page)).toEqual([]);
    });
  });
}
