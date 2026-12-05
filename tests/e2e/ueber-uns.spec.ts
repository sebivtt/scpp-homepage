// Rauchtests für den Abschnitt „Über uns“ (INH-01, Issue #5, Szenarien S4 und S5) mit WebKit in iPhone-Größe.
import { expect, test, type Page } from '@playwright/test';

// Wortlaut aus dem Beispiel im Issue #5, je Absatz ein Eintrag.
const aboutText = [
  'Wir sind eine Freundesgruppe von etwa zehn Leuten und haben uns 2026 als Ski Club Piste&Prosecco zusammengetan, ' +
    'privat und ohne eingetragenen Verein. Unsere Gründungsfahrt geht 2027 ins Zillertal. Bei uns ist alles dabei, ' +
    'von blutigen Anfänger:innen bis zu Profis. Das Wichtigste ist, Spaß zu haben, ob auf der Piste oder daneben, ' +
    'mit oder ohne Prosecco.',
  'Mitfahren kann, wer von jemandem aus der Gruppe eingeladen wird.',
];

/** Der Abschnitt „Über uns“ auf der Startseite, gefunden über seine Überschrift. */
function aboutSection(page: Page) {
  return page.getByRole('main').getByRole('region', { name: 'Über uns' });
}

test('Carla liest „Über uns“ als ersten Abschnitt der Startseite, mit genau dem Text aus dem Issue (S4)', async ({
  page,
}) => {
  await page.goto('/');
  const section = aboutSection(page);
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Über uns');
  await expect(section.getByRole('paragraph')).toHaveText(aboutText);
  const headings = await page.getByRole('main').getByRole('heading', { level: 2 }).allTextContents();
  expect(headings[0]).toBe('Über uns');
  // Direkt unter der Hauptüberschrift, ohne anderen Block dazwischen.
  const afterTitle = await page
    .getByRole('main')
    .evaluate((main) => main.querySelector('h1')?.nextElementSibling?.getAttribute('aria-labelledby'));
  expect(afterTitle).toBe('ueber-uns');
});

test('Im Abschnitt „Über uns“ stehen keine Namen von Personen und es gibt kein Bild (S5)', async ({ page }) => {
  await page.goto('/');
  const section = aboutSection(page);
  await expect(section.locator('img, svg, picture, video, canvas, [role="img"]')).toHaveCount(0);
  // Kein Name: Der ganze Abschnitt besteht nur aus Überschrift und dem Text aus dem Issue, der keine Namen enthält.
  const expected = ['Über uns', ...aboutText].join(' ');
  const actual = (await section.innerText()).replace(/\s+/g, ' ').trim();
  expect(actual).toBe(expected);
  await expect(section.getByRole('link')).toHaveCount(0);
});

// Kontrast hell und dunkel prüft tests/e2e/erscheinungsbild.spec.ts für alle Texte der Startseite;
// hier zusätzlich die Breite auf dem schmalsten iPhone (SE).
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('Abschnitt „Über uns“ ist sichtbar und erzwingt kein seitliches Wischen', async ({ page }) => {
      await page.goto('/');
      const section = aboutSection(page);
      await expect(section).toBeVisible();
      const box = await section.boundingBox();
      expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 320).toBe(true);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
