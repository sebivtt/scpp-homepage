// Rauchtests zu Bildern in Abschnitten der Startseite (Issue #32, Teil A von #25) mit WebKit in iPhone-Größe.
// Szenarien aus #25, Kommentar „Szenarien (05.12.2026)“: S1 (Anzeige), S10, S11, S13.
// Die echten Inhalte haben (noch) kein Bild. Deshalb baut dieser Test eine Kopie der Seite mit einem erfundenen
// Abschnitt und selbst erzeugten Testbildern (tests/support/site-copy.ts) und liefert sie unter einer Test-Adresse
// aus, die nur im Browser des Tests besteht.
import { expect, test, type Page } from '@playwright/test';
import { existsSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { buildCopy, sectionFile, testPng, type CopyBuild } from '../support/site-copy.ts';

const ORIGIN = 'http://bilder.test';
const TITLE = 'Bergtour mit Bildern';
const DESCRIPTION = 'Bergpanorama mit verschneiten Gipfeln';

let build: CopyBuild;

test.beforeAll(() => {
  test.setTimeout(180_000);
  const text = [
    'Erster Absatz vor dem Bild.',
    '',
    `![${DESCRIPTION}](bilder/panorama.png)`,
    '',
    'Zweiter Absatz, danach ein Foto im Hochformat ohne Beschreibung.',
    '',
    '![](bilder/hochformat.png)',
  ].join('\n');
  build = buildCopy({
    'bergtour.md': sectionFile(TITLE, 1, text),
    'bilder/panorama.png': testPng(1600, 900),
    'bilder/hochformat.png': testPng(900, 1600, [200, 160, 120]),
  });
  if (build.status !== 0) throw new Error(`Bau der Kopie fehlgeschlagen:\n${build.output}`);
});

test.afterAll(() => build?.remove());

/**
 * Liefert die gebaute Kopie unter der Test-Adresse aus. Anfragen an jede andere Adresse werden gesammelt und
 * abgebrochen, damit der Test nie wirklich fremde Server fragt.
 */
async function serveCopy(page: Page): Promise<string[]> {
  const foreign: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) {
      if (url.protocol !== 'data:') foreign.push(url.href);
      return route.abort();
    }
    const relative = url.pathname === '/' ? 'index.html' : normalize(decodeURIComponent(url.pathname)).replace(/^\/+/, '');
    const path = join(build.dist, relative);
    if (!path.startsWith(build.dist) || !existsSync(path) || !statSync(path).isFile()) return route.fulfill({ status: 404 });
    return route.fulfill({ path });
  });
  return foreign;
}

const section = (page: Page) => page.getByRole('main').getByRole('region', { name: TITLE });

/** Wartet, bis das Bild geladen ist, und liefert seine eigene Größe und die angezeigte Größe. */
async function measure(page: Page, index: number) {
  const image = section(page).locator('img').nth(index);
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  return image.evaluate((img: HTMLImageElement) => {
    const box = img.getBoundingClientRect();
    const column = (img.closest('section') as HTMLElement).getBoundingClientRect();
    return { natural: img.naturalWidth / img.naturalHeight, shown: box.width / box.height, left: box.left, right: box.right, column };
  });
}

for (const scheme of ['light', 'dark'] as const) {
  for (const viewport of [
    { name: 'iPhone', width: 390, height: 844 },
    { name: 'iPhone SE', width: 320, height: 568 },
  ]) {
    test.describe(`${viewport.name}, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height }, colorScheme: scheme });

      test('S1, S11: Bilder stehen in voller Breite der Textspalte, mit ihren Proportionen, nichts ragt über den Rand', async ({
        page,
      }) => {
        await serveCopy(page);
        await page.goto(`${ORIGIN}/`);
        await expect(section(page).locator('img')).toHaveCount(2);
        for (const index of [0, 1]) {
          const { natural, shown, left, right, column } = await measure(page, index);
          expect(Math.abs(left - column.left)).toBeLessThanOrEqual(1);
          expect(Math.abs(right - column.right)).toBeLessThanOrEqual(1);
          expect(Math.abs(shown - natural) / natural).toBeLessThan(0.01);
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });

      test('Die Beschreibung ist für Vorlese-Programme da, aber nicht zu sehen', async ({ page }) => {
        await serveCopy(page);
        await page.goto(`${ORIGIN}/`);
        await expect(section(page).getByRole('img', { name: DESCRIPTION })).toBeVisible();
        await expect(page.getByText(DESCRIPTION)).toHaveCount(0);
        // Ohne Beschreibung überspringen Vorlese-Programme das Bild: Es zählt nicht als Bild.
        await expect(section(page).getByRole('img')).toHaveCount(1);
      });
    });
  }
}

test('S10: Startseite mit Bildern lädt nichts von fremden Servern und setzt keine Cookies', async ({ page, context }) => {
  const foreign = await serveCopy(page);
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' });
  for (const index of [0, 1]) await measure(page, index);
  expect(foreign).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('S13: Ben sieht die Bilder auch ohne JavaScript', async ({ page }) => {
    await serveCopy(page);
    await page.goto(`${ORIGIN}/`);
    const images = section(page).locator('img');
    await expect(images).toHaveCount(2);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
  });
});
