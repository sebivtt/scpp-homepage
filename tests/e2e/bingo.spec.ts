// Rauchtests für den Hinweis auf Pisten-Bingo (INH-03, Issue #7, Szenarien S1–S3) mit WebKit in iPhone-Größe.
import { expect, test, type Page } from '@playwright/test';

const bingoUrl = 'https://bingo.scpisteundprosecco.de';
const bingoText =
  'Unser Spiel für die Fahrt: Aufgaben auf der Piste abhaken, mit Foto oder Video als Beweis. ' +
  'Mitspielen kannst du mit einer Einladung von deiner Gruppe.';

/** Der Abschnitt „Pisten-Bingo“ auf der Startseite, gefunden über seine Überschrift. */
function bingoSection(page: Page) {
  return page.getByRole('main').getByRole('region', { name: 'Pisten-Bingo' });
}

test('Startseite zeigt den Abschnitt Pisten-Bingo mit genau dem Text aus dem Issue', async ({ page }) => {
  await page.goto('/');
  const section = bingoSection(page);
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Pisten-Bingo');
  await expect(section.getByRole('paragraph').first()).toHaveText(bingoText);
  await expect(section.getByRole('link')).toHaveCount(1);
});

// Reihenfolge „Über uns“, Gründungsfahrt, „Pisten-Bingo“ (#5, #6, #7): Bingo ist immer der letzte Abschnitt.
test('Pisten-Bingo ist der letzte Abschnitt der Startseite, direkt über der Fußzeile', async ({ page }) => {
  await page.goto('/');
  const headings = await page.getByRole('main').getByRole('heading', { level: 2 }).allTextContents();
  expect(headings.at(-1)).toBe('Pisten-Bingo');
  // Auch nichts ohne Überschrift darf danach kommen (unabhängige Prüfung, B2).
  const lastInMain = await page.getByRole('main').evaluate((main) => main.lastElementChild?.getAttribute('aria-labelledby'));
  expect(lastInMain).toBe('bingo');
});

test('Anna tippt auf „Zum Pisten-Bingo“, landet im selben Fenster bei Bingo und kommt mit „Zurück“ wieder (S1)', async ({
  page,
  context,
}) => {
  // Bingo wird nicht wirklich aufgerufen: Der Test soll nicht davon abhängen, ob Bingo gerade erreichbar ist.
  await page.route(`${bingoUrl}/**`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Bingo</title><p>Bingo</p>' }),
  );
  await page.goto('/');
  const link = bingoSection(page).getByRole('link', { name: 'Zum Pisten-Bingo' });
  await expect(link).toHaveAttribute('href', bingoUrl);
  await expect(link).not.toHaveAttribute('target', /.+/);
  await link.click();
  await expect(page).toHaveURL(`${bingoUrl}/`);
  expect(context.pages()).toHaveLength(1);
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(bingoSection(page)).toBeVisible();
});

test('Ben liest schon vor dem Tippen, dass man zum Mitspielen eine Einladung braucht (S2)', async ({ page }) => {
  await page.goto('/');
  const section = bingoSection(page);
  const invitation = section.getByText('Mitspielen kannst du mit einer Einladung von deiner Gruppe.');
  await expect(invitation).toBeVisible();
  const textBox = await section.getByRole('paragraph').first().boundingBox();
  const linkBox = await section.getByRole('link', { name: 'Zum Pisten-Bingo' }).boundingBox();
  expect(textBox && linkBox && textBox.y < linkBox.y).toBe(true);
});

// S3 hell und dunkel: Kontrast und Breite für alle Texte der Startseite prüft tests/e2e/erscheinungsbild.spec.ts;
// hier zusätzlich auf dem schmalsten iPhone (SE) und mit Blick auf den Abschnitt selbst.
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('Abschnitt Pisten-Bingo ist sichtbar und erzwingt kein seitliches Wischen (S3)', async ({ page }) => {
      await page.goto('/');
      const section = bingoSection(page);
      await expect(section).toBeVisible();
      await section.scrollIntoViewIfNeeded();
      const box = await section.boundingBox();
      expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 320).toBe(true);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
