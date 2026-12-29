// Rauchtests: Während /redaktion speichert, ist alles gesperrt, damit nichts eingegeben wird, was danach still verloren
// ginge (SPT-02, Issue #87), mit WebKit in iPhone-Größe. Szenarien S1–S6 aus #87, Kommentar „Szenarien (21.12.2026)“.
// GitHub ist nachgebaut; Anna, Ben, Carla, Daniel, Emil, Fritzi und alle Texte sind erfunden (#41).
import { expect, test, type Page } from '@playwright/test';
import { createFakeGitHub } from '../support/fake-github.ts';
import { card, expectTitles, openAs, repoFiles, save, savedFiles, startTitles, textField, titleField } from '../support/redaktion-page.ts';
import { sectionFile, testPng } from '../support/site-copy.ts';

const WILLKOMMEN = 'src/content/sections/willkommen.md';
const message = (page: Page) => page.getByRole('status').and(page.locator('#meldung'));
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Hält jedes Speichern an, bis `release` aufgerufen wird; so bleibt „Speichere …“ stehen wie bei langsamem Netz. */
async function holdSaving(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/redaktion\/speichern$/, async (route) => {
    await held;
    await route.fallback();
  });
  return () => release();
}

/** Alle Felder und Knöpfe im Bearbeitungsbereich, die sich gerade bedienen lassen, mit ihrem Namen oder ihrer Kennung im Dokument. */
const usable = (page: Page) =>
  page.getByRole('main').evaluate((main) =>
    [...main.querySelectorAll('input, textarea, select, button')]
      .filter((element) => !element.matches(':disabled'))
      .map((element) => element.getAttribute('aria-label') || element.id || element.textContent),
  );

test('S1: Anna speichert: Solange „Speichere …“ steht, ist alles ausgegraut, auch „Abmelden“; danach geht alles wieder', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-anna');
  await expectTitles(page, startTitles);
  const before = await usable(page);
  // „Bild einfügen“ steht offen, damit auch seine Felder geprüft sind.
  await button(page, 'Bild').first().click();
  const release = await holdSaving(page);
  await textField(card(page, 0)).fill('Annas neuer Text.');
  await save(page);
  await expect(message(page)).toHaveText('Speichere …');
  expect(await usable(page)).toEqual([]);
  await expect(button(page, 'Abmelden')).toBeDisabled();
  await expect(textField(card(page, 0))).toHaveCSS('opacity', '0.45');
  release();
  await expect(message(page)).toContainText('Gespeichert');
  await expect(textField(card(page, 0))).toHaveValue('Annas neuer Text.');
  await expect.poll(() => usable(page)).toEqual(before);
});

test('S2: Ben schreibt während „Speichere …“ im selben Feld weiter: Es erscheint nichts, danach steht genau das Gespeicherte da', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-ben');
  const field = textField(card(page, 0));
  await field.fill('Bens Text.');
  const release = await holdSaving(page);
  // Wie auf dem iPhone: Der Tipp auf „Speichern“ lässt die Schreibmarke im Textfeld stehen.
  await button(page, 'Speichern').dispatchEvent('click');
  await expect(message(page)).toHaveText('Speichere …');
  await page.keyboard.type(' Und noch etwas.');
  await expect(field).toHaveValue('Bens Text.');
  release();
  await expect(message(page)).toContainText('Gespeichert');
  await expect(field).toHaveValue('Bens Text.');
  expect(savedFiles(fake)[WILLKOMMEN]).toContain('Bens Text.\n');
});

test('S3: Carla will während „Speichere …“ ein Foto einfügen, verschieben oder sich abmelden: Nichts passiert', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  // Carla ist hier freigeschaltet; das nachgebaute GitHub kennt sie sonst als Konto ohne Freischaltung (#43).
  await openAs(page, fake, 'token-carla', 'carla-beispiel');
  const first = card(page, 0);
  await button(page, 'Bild').first().click();
  const panel = first.getByRole('group', { name: 'Bild einfügen' });
  await panel.getByLabel('Foto').setInputFiles({ name: 'berg.png', mimeType: 'image/png', buffer: testPng(400, 300) });
  await panel.getByLabel('Auf diesem Bild ist keine Person zu erkennen.').check();
  await expect(button(page, 'Speichern')).toBeEnabled();
  await textField(first).fill('Carlas Text.');
  const release = await holdSaving(page);
  await save(page);
  await expect(message(page)).toHaveText('Speichere …');
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs += 1;
    void dialog.accept();
  });
  // `force`: tippt trotzdem auf die Stelle, obwohl der Knopf ausgegraut ist.
  await panel.getByRole('button', { name: 'Einfügen' }).click({ force: true });
  await first.getByRole('button', { name: 'Nach unten' }).click({ force: true });
  await button(page, 'Abmelden').click({ force: true });
  await expect(textField(first)).toHaveValue('Carlas Text.');
  await expectTitles(page, startTitles);
  expect(dialogs).toBe(0);
  release();
  await expect(message(page)).toContainText('Gespeichert');
  await expectTitles(page, startTitles);
  await expect(textField(first)).toHaveValue('Carlas Text.');
});

test('S4: Speichern scheitert: Meldung wie bisher, danach geht alles wieder, und Daniels Eingaben stehen noch da', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-dirk');
  await expectTitles(page, startTitles);
  const before = await usable(page);
  const release = await holdSaving(page);
  await titleField(card(page, 0)).fill('Daniels Überschrift');
  await textField(card(page, 0)).fill('Daniels Text.');
  fake.setBeforeRequest(() => {
    throw new Error('Verbindung abgebrochen');
  });
  await save(page);
  await expect(message(page)).toHaveText('Speichere …');
  expect(await usable(page)).toEqual([]);
  release();
  await expect(message(page)).toContainText('Speichern hat nicht geklappt.');
  // Auch danach bleibt ausgegraut, was es vorher schon war, z. B. „Nach oben“ beim ersten Abschnitt.
  await expect.poll(() => usable(page)).toEqual(before);
  await expect(titleField(card(page, 0))).toHaveValue('Daniels Überschrift');
  await expect(textField(card(page, 0))).toHaveValue('Daniels Text.');
});

test('S5: Inzwischen hat jemand anderes gespeichert: Hinweis mit „Neu laden“ wie bisher, danach geht alles wieder, Emils Eingaben stehen noch da', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-erika');
  await expectTitles(page, startTitles);
  const before = await usable(page);
  const release = await holdSaving(page);
  await textField(card(page, 0)).fill('Emils Text.');
  fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von jemand anderem.'));
  await save(page);
  await expect(message(page)).toHaveText('Speichere …');
  expect(await usable(page)).toEqual([]);
  release();
  await expect(page.getByRole('alert')).toContainText('Jemand hat inzwischen gespeichert.');
  await expect.poll(() => usable(page)).toEqual([...before, 'Neu laden']);
  await expect(textField(card(page, 0))).toHaveValue('Emils Text.');
});

test('S6: Fritzi tippt „Speichern“ ohne Änderung: „Es gibt nichts zu speichern.“, und nichts wird gesperrt', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-anna');
  await expectTitles(page, startTitles);
  const before = await usable(page);
  await save(page);
  await expect(message(page)).toHaveText('Es gibt nichts zu speichern.');
  expect(await usable(page)).toEqual(before);
});
