// Hilfen für die Rauchtests des Bearbeitungsbereichs /redaktion (#23, #33, #43): nachgebautes GitHub hinter dem Programm bei Cloudflare,
// Anmelden und die Felder der Abschnitte. Genutzt von tests/e2e/redaktion.spec.ts und redaktion-bilder.spec.ts.
import { expect, type Locator, type Page } from '@playwright/test';
import { createWorker } from '../../src/worker.ts';
import type { FakeGitHub } from './fake-github.ts';
import { testSectionFiles, testTitles } from './site-copy.ts';
import { TEST_APP_CLIENT_ID, TEST_APP_CLIENT_SECRET, TEST_APP_PRIVATE_KEY } from './test-app-key.ts';

/**
 * Dateien im nachgebauten GitHub: die erfundenen Abschnitte mit ihren Bildern (#41), die geschlossene Anmeldung (#35)
 * und eine Datei außerhalb der Abschnitte, die der Bearbeitungsbereich nie zeigen darf.
 */
export const repoFiles = (): Record<string, string | Uint8Array> => ({
  ...Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content])),
  'src/content/registration.json': '{\n  "open": false\n}\n',
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});
/** Überschriften der erfundenen Abschnitte in der Reihenfolge der Startseite, wie `/redaktion` sie nach dem Laden zeigt. */
export const startTitles = testTitles;

/** Wer in den Rauchtests auf der Liste der Mitpflegenden steht (#43); Carla nicht, Sebastian muss nicht. */
export const TEST_EDITORS = 'anna-beispiel, dirk-beispiel, erika-beispiel, ben-beispiel';

/**
 * Leitet Laden und Speichern des Browsers an das echte Programm bei Cloudflare (`src/worker.ts`, #43) weiter, das
 * hier im Test läuft und GitHub nur als nachgebautes erreicht. Mit `setEditors` ändert ein Test die Liste, wie nach
 * dem nächsten Veröffentlichen (S5).
 */
export async function routeGitHub(page: Page, fake: FakeGitHub, editors = TEST_EDITORS) {
  const settings = {
    ASSETS: { fetch: async () => new Response('', { status: 404 }) },
    GITHUB_CLIENT_ID: TEST_APP_CLIENT_ID,
    GITHUB_CLIENT_SECRET: TEST_APP_CLIENT_SECRET,
    GITHUB_APP_PRIVATE_KEY: TEST_APP_PRIVATE_KEY,
    REDAKTION_EDITORS: editors,
  };
  const worker = createWorker({ editorFetch: (input, init) => fake.handle(new Request(input, init)) });
  await page.route(/\/redaktion\/(laden|speichern)$/, async (route) => {
    const request = route.request();
    const response = await worker.fetch(
      new Request(request.url(), { method: request.method(), headers: await request.allHeaders(), body: request.postData() ?? undefined }),
      settings as unknown as Parameters<typeof worker.fetch>[1],
    );
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
  return {
    setEditors: (list: string) => {
      settings.REDAKTION_EDITORS = list;
    },
  };
}

/** Öffnet /redaktion als angemeldete Person: Der Zugang liegt schon im Browser, wie nach der Anmeldung bei GitHub. */
export async function openAs(page: Page, fake: FakeGitHub, token: string, editors = TEST_EDITORS) {
  const routing = await routeGitHub(page, fake, editors);
  await page.addInitScript((value) => sessionStorage.setItem('redaktion-token', value), token);
  await page.goto('/redaktion');
  return routing;
}

/** Alle Abschnitte in der Liste „Abschnitte“, wie die Seite sie über die Barrierefreiheit beschreibt (nicht über CSS-Klassen). */
export const cards = (page: Page) => page.getByRole('list', { name: 'Abschnitte' }).getByRole('listitem');
/** Der Abschnitt an Stelle `index` (ab 0) in der Liste. */
export const card = (page: Page, index: number) => cards(page).nth(index);
/** Das Feld „Überschrift“ eines Abschnitts. */
export const titleField = (item: Locator) => item.getByLabel('Überschrift');
/** Das Feld „Text“ eines Abschnitts; `exact`, damit nicht auch „Alternativtext“ o. Ä. passt. */
export const textField = (item: Locator) => item.getByLabel('Text', { exact: true });

/** Prüft, dass genau diese Überschriften in dieser Reihenfolge in der Liste stehen. */
export async function expectTitles(page: Page, titles: string[]) {
  await expect(cards(page)).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) await expect(titleField(card(page, index))).toHaveValue(title);
}

/** Löscht einen Abschnitt mit „Löschen“ und bestätigt die Rückfrage mit „OK“ (#46). */
export async function deleteSection(item: Locator) {
  item.page().once('dialog', (dialog) => void dialog.accept());
  await item.getByRole('button', { name: 'Löschen' }).click();
}

/** Klickt „Speichern“; ob es geklappt hat, prüft der Test danach selbst (Meldung oder `savedFiles`). */
export async function save(page: Page) {
  await page.getByRole('button', { name: 'Speichern' }).click();
}

/**
 * Die Dateien auf dem Zweig des ersten offenen Pull Requests im nachgebauten GitHub, also das, was gespeichert wurde.
 * Ohne offenen Pull Request ein Zweig, den es nicht gibt, damit der Test dann sichtbar fehlschlägt.
 */
export const savedFiles = (fake: FakeGitHub) => fake.filesOn(fake.openPulls()[0]?.head.ref ?? 'kein-pull-request');
