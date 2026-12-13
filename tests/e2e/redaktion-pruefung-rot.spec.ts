// Rauchtests zum Hinweis in /redaktion, wenn der offene Vorschlag wegen einer roten Prüfung nicht online geht (Issue
// #60), mit WebKit in iPhone-Größe. Szenarien S1, S2, S7, S8, S10 und S11 aus #60, Kommentar „Szenarien (13.12.2026)“;
// wann das Programm „rot“ meldet (S3–S6, S9), prüft tests/unit/redaktion-pruefung-rot.test.ts. GitHub ist nachgebaut;
// Anna, Ben, Carla und alle Texte sind erfunden (#41).
import { expect, test, type Page } from '@playwright/test';
import { planChanges, sectionsFromFiles } from '../../src/lib/redaktion/editor.ts';
import { createApi, saveChanges } from '../../src/lib/redaktion/github.ts';
import { loadAs } from '../support/load-state.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { card, cards, expectTitles, openAs, repoFiles, save, startTitles, textField } from '../support/redaktion-page.ts';

// Wortlaut aus dem Text von #60, „Geklärt am 13.12.2026“, Nr. 2.
const HINT =
  'Die zuletzt gespeicherten Änderungen sind noch nicht online: Eine automatische Prüfung ist fehlgeschlagen. Bitte melde dich bei kontakt@scpisteundprosecco.de. Du kannst weiter bearbeiten; was du speicherst, kommt dazu und wird neu geprüft.';
const hintBox = (page: Page) => page.getByRole('region', { name: 'Prüfung fehlgeschlagen' });

/** Anna hat schon gespeichert (wie unter /redaktion); danach ist eine Prüfung ihres Vorschlags rot. */
async function redProposal(options: Parameters<typeof createFakeGitHub>[1] = {}) {
  const fake = createFakeGitHub(repoFiles(), options);
  const anna = createApi('token-anna', (input, init) => fake.handle(new Request(input, init)));
  const state = await loadAs(anna);
  const list = sectionsFromFiles(state.files);
  list[0].body = 'Annas Text.';
  const result = await saveChanges(anna, state.base, planChanges(list, state.files), state.login);
  if (result.status !== 'saved') throw new Error('Annas Vorschlag ließ sich nicht speichern');
  fake.addCheckRun(fake.openPulls()[0].head.ref, { name: 'pruefen', status: 'completed', conclusion: 'failure' });
  return fake;
}

test('S1: Ben öffnet /redaktion und sieht ganz oben, über allen Abschnitten, den Hinweis', async ({ page }) => {
  const fake = await redProposal();
  await openAs(page, fake, 'token-ben');
  await expectTitles(page, startTitles);
  await expect(hintBox(page)).toHaveText(HINT);
  const box = await hintBox(page).boundingBox();
  const account = await page.getByText('Angemeldet als ben-beispiel').boundingBox();
  const firstCard = await card(page, 0).boundingBox();
  expect(box && account && firstCard && box.y < account.y && box.y < firstCard.y).toBe(true);
  // Kein Name, wer gespeichert hat.
  await expect(hintBox(page)).not.toContainText('anna');
});

test('S2: Ben speichert erfolgreich, der Hinweis verschwindet', async ({ page }) => {
  const fake = await redProposal();
  await openAs(page, fake, 'token-ben');
  await expect(hintBox(page)).toBeVisible();
  await textField(card(page, 0)).fill('Bens Korrektur.');
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  await expect(hintBox(page)).toHaveCount(0);
});

test('S10: Schlägt das Speichern fehl, bleibt der Hinweis stehen', async ({ page }) => {
  const fake = await redProposal();
  await openAs(page, fake, 'token-ben');
  await expect(hintBox(page)).toBeVisible();
  // Danach eingerichtet, geht vor: Das Programm antwortet beim Speichern mit einem Fehler.
  await page.route(/\/redaktion\/speichern$/, (route) => route.fulfill({ status: 502, body: '{"error":"GitHub hat nicht geantwortet."}' }));
  await textField(card(page, 0)).fill('Bens Korrektur.');
  await save(page);
  await expect(page.getByRole('status')).toContainText('Speichern hat nicht geklappt');
  await expect(hintBox(page)).toHaveText(HINT);
});

test('S7: Hat die App das Recht nicht, kommt kein Hinweis; die Abschnitte stehen normal da', async ({ page }) => {
  const fake = await redProposal({ appPermissions: { contents: 'write', pull_requests: 'write', metadata: 'read' } });
  await openAs(page, fake, 'token-ben');
  await expectTitles(page, startTitles);
  await expect(textField(card(page, 0))).toHaveValue('Annas Text.');
  await expect(page.getByText('Eine automatische Prüfung ist fehlgeschlagen')).toHaveCount(0);
});

test('S8: Carla ist nicht freigeschaltet und sieht nur die bisherige Meldung, nie den Hinweis', async ({ page }) => {
  const fake: FakeGitHub = await redProposal();
  await openAs(page, fake, 'token-carla');
  await expect(page.getByRole('alert')).toContainText('nicht zum Bearbeiten freigeschaltet');
  await expect(page.getByText('Eine automatische Prüfung ist fehlgeschlagen')).toHaveCount(0);
  await expect(cards(page)).toHaveCount(0);
});

test('S11: Auf dem Handy passt der Hinweis ohne seitliches Scrollen, auch die Mail-Adresse', async ({ page }) => {
  const fake = await redProposal();
  await openAs(page, fake, 'token-ben');
  await expect(hintBox(page)).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await hintBox(page).boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
  const textOverflow = await hintBox(page).locator('p').evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(textOverflow).toBeLessThanOrEqual(0);
});
