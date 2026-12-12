// Hilfen für die Rauchtests des Bearbeitungsbereichs /redaktion (#23, #33): nachgebautes GitHub im Browser,
// Anmelden und die Felder der Abschnitte. Genutzt von tests/e2e/redaktion.spec.ts und redaktion-bilder.spec.ts.
import { expect, type Locator, type Page } from '@playwright/test';
import type { FakeGitHub } from './fake-github.ts';
import { testSectionFiles, testTitles } from './site-copy.ts';

/**
 * Dateien im nachgebauten GitHub: die erfundenen Abschnitte mit ihren Bildern (#41), die geschlossene Anmeldung (#35)
 * und eine Datei außerhalb der Abschnitte, die der Bearbeitungsbereich nie zeigen darf.
 */
export const repoFiles = (): Record<string, string | Uint8Array> => ({
  ...Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content])),
  'src/content/registration.json': '{\n  "open": false\n}\n',
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});
export const startTitles = testTitles;

/** Leitet die Anfragen des Browsers an GitHub zum nachgebauten GitHub um. */
export async function routeGitHub(page: Page, fake: FakeGitHub) {
  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request();
    const response = await fake.handle(
      new Request(request.url(), { method: request.method(), headers: request.headers(), body: request.postData() ?? undefined }),
    );
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
}

/** Öffnet /redaktion als angemeldete Person: Der Zugang liegt schon im Browser, wie nach der Anmeldung bei GitHub. */
export async function openAs(page: Page, fake: FakeGitHub, token: string) {
  await routeGitHub(page, fake);
  await page.addInitScript((value) => sessionStorage.setItem('redaktion-token', value), token);
  await page.goto('/redaktion');
}

export const cards = (page: Page) => page.getByRole('list', { name: 'Abschnitte' }).getByRole('listitem');
export const card = (page: Page, index: number) => cards(page).nth(index);
export const titleField = (item: Locator) => item.getByLabel('Überschrift');
export const textField = (item: Locator) => item.getByLabel('Text', { exact: true });

export async function expectTitles(page: Page, titles: string[]) {
  await expect(cards(page)).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) await expect(titleField(card(page, index))).toHaveValue(title);
}

/** Löscht einen Abschnitt mit „Löschen“ und bestätigt die Rückfrage mit „OK“ (#46). */
export async function deleteSection(item: Locator) {
  item.page().once('dialog', (dialog) => void dialog.accept());
  await item.getByRole('button', { name: 'Löschen' }).click();
}

export async function save(page: Page) {
  await page.getByRole('button', { name: 'Speichern' }).click();
}

export const savedFiles = (fake: FakeGitHub) => fake.filesOn(fake.openPulls()[0]?.head.ref ?? 'kein-pull-request');
