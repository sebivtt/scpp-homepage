// Rauchtests der Startseite (NFA-02, NFA-03, Issue #2) mit WebKit in iPhone-Größe.
import { expect, test, type Page } from '@playwright/test';
import { contrastProblems } from '../support/contrast.ts';
import { createFakeGitHub } from '../support/fake-github.ts';
import { openAs, repoFiles } from '../support/redaktion-page.ts';

const CLUB = 'Ski Club Piste&Prosecco';

// Seit #7 ist der Platzhaltersatz weg (Akzeptanzkriterium „Der Satz … ist weg“); der Test prüft jetzt das Gegenteil.
test('Startseite zeigt Vereinsnamen und keinen Platzhalter mehr', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Ski Club Piste&Prosecco');
  // Seit #130 ist das Logo die Hauptüberschrift: Der Name steht darin als Beschriftung, nicht als Text.
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(CLUB);
  await expect(page.getByText('Hier entsteht unsere Vereinsseite.')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});

test('Startseite lädt nichts von fremden Servern und setzt keine Cookies', async ({ page, context, baseURL }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(foreign).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test('Unbekannte Adresse zeigt eine Fehlerseite mit Weg zurück zur Startseite', async ({ page }) => {
  const response = await page.goto('/gibt-es-nicht');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seite nicht gefunden');
  await page.getByRole('link', { name: 'Zur Startseite' }).click();
  await expect(page).toHaveURL('/');
});

test('Seite passt in iPhone-Breite ohne seitliches Scrollen', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

// #130, Szenarien vom 30.12.2026. Der Spruch steht fest auf der Seite, nicht in den Abschnitten aus /redaktion.
const MOTTO = 'Erst die Piste. Dann der Prosecco.';
const mottoOf = (page: Page) => page.getByRole('main').getByText(MOTTO, { exact: true });

/** Der Spruch, wie er auf dem Bildschirm in Zeilen umbricht. */
async function mottoLines(page: Page): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready);
  return mottoOf(page).evaluate((element) => {
    const lines: { top: number; words: string[] }[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const word of node.textContent!.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const { top } = range.getBoundingClientRect();
        const line = lines.find((other) => Math.abs(other.top - top) < 2);
        if (line) line.words.push(word[0]);
        else lines.push({ top, words: [word[0]] });
      }
    }
    return lines.map(({ words }) => words.join(' '));
  });
}

test('Anna liest am iPhone unter dem Logo den Spruch in zwei Zeilen statt des Clubnamens (#130 S1)', async ({ page }) => {
  await page.goto('/');
  const motto = mottoOf(page);
  await expect(motto).toBeVisible();
  expect(await mottoLines(page)).toEqual(['Erst die Piste.', 'Dann der Prosecco.']);
  // Über dem ersten Abschnitt steht nur der Spruch, der Clubname nicht mehr.
  const aboveSections = await page.getByRole('main').evaluate((main) => {
    const children = [...main.children];
    const first = children.findIndex((child) => child.tagName === 'SECTION');
    return children.slice(0, first).map((child) => child.textContent!.replace(/\s+/g, ' ').trim());
  });
  expect(aboveSections).toEqual([MOTTO]);
  // Aussehen wie die bisherige Überschrift.
  await expect(motto).toHaveCSS('font-family', /^"?Playfair Display/);
  await expect(motto).toHaveCSS('font-size', '32px');
  await expect(motto).toHaveCSS('font-weight', '500');
});

test.describe('am Rechner', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ben sieht den Spruch in einer Zeile (#130 S2)', async ({ page }) => {
    await page.goto('/');
    expect(await mottoLines(page)).toEqual([MOTTO]);
  });
});

test('Carlas Vorlese-Programm nennt den Clubnamen einmal als Hauptüberschrift, dann den Spruch als Text (#130 S3)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  expect(await page.getByRole('banner').ariaSnapshot()).toBe(`- banner:\n  - heading "${CLUB}" [level=1]:\n    - img "${CLUB}"`);
  expect((await page.getByRole('main').ariaSnapshot()).split('\n')[1]).toBe(`  - paragraph: ${MOTTO}`);
});

test('Auf Annas Ausdruck steht oben einmal der Clubname, darunter der Spruch (#130 S4)', async ({ page }) => {
  await page.goto('/');
  await page.emulateMedia({ media: 'print' });
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveAccessibleName(CLUB);
  // Den gedruckten Namen setzt das Logo selbst (tests/e2e/logo.spec.ts); hier zählt, dass kein zweiter dazukommt.
  expect(await title.evaluate((element) => element.textContent!.trim())).toBe('');
  expect(await title.getByRole('img').evaluate((element) => getComputedStyle(element, '::after').content)).toBe(`"${CLUB}"`);
  const name = (await title.boundingBox())!;
  const motto = (await mottoOf(page).boundingBox())!;
  expect(name.height).toBeGreaterThan(0);
  expect(motto.y).toBeGreaterThanOrEqual(name.y + name.height);
});

test('Dirk findet den Spruch in /redaktion nicht, obwohl er auf der Startseite steht (#130 S5)', async ({ page }) => {
  await page.goto('/');
  await expect(mottoOf(page)).toBeVisible();
  await openAs(page, createFakeGitHub(repoFiles()), 'token-anna');
  const shown = await page.getByRole('main').evaluate((main) => {
    const fields = [...main.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')];
    return [main.textContent, ...fields.map((field) => field.value)].join(' ');
  });
  expect(shown).not.toContain('Dann der Prosecco');
});

// Schriftfarbe je Darstellung, wie bei der bisherigen Überschrift (unabhängige Prüfung zu #130, Befund 1).
for (const [colorScheme, color] of [
  ['light', 'rgb(84, 84, 84)'],
  ['dark', 'rgb(250, 248, 242)'],
] as const) {
  test.describe(`sehr schmales Handy, ${colorScheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ colorScheme, viewport: { width: 320, height: 568 } });

    test('Ben liest den Spruch gut und muss nicht seitlich wischen (#130 S6)', async ({ page }) => {
      await page.goto('/');
      expect(await mottoLines(page)).toEqual(['Erst die Piste.', 'Dann der Prosecco.']);
      await expect(mottoOf(page)).toHaveCSS('color', color);
      expect(await contrastProblems(page)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });
  });
}
