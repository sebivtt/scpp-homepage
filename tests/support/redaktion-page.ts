// Hilfen für die Rauchtests des Bearbeitungsbereichs /redaktion (#23, #33): nachgebautes GitHub im Browser,
// Anmelden und die Felder der Abschnitte. Genutzt von tests/e2e/redaktion.spec.ts und redaktion-bilder.spec.ts.
import { expect, type Locator, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FakeGitHub } from './fake-github.ts';

const sectionsDir = join(import.meta.dirname, '..', '..', 'src', 'content', 'sections');
export const repoFiles = () => ({
  ...Object.fromEntries(
    readdirSync(sectionsDir)
      .filter((name) => name.endsWith('.md'))
      .map((name) => [`src/content/sections/${name}`, readFileSync(join(sectionsDir, name), 'utf8')]),
  ),
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});
export const startTitles = ['Über uns', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo'];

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

export async function save(page: Page) {
  await page.getByRole('button', { name: 'Speichern' }).click();
}

export const savedFiles = (fake: FakeGitHub) => fake.filesOn(fake.openPulls()[0]?.head.ref ?? 'kein-pull-request');
