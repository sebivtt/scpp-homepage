// Rauchtests für die Abschnitte der Startseite aus Textdateien (SPT-02 Teil A, Issue #22, Szenarien S17 und S19)
// mit WebKit in iPhone-Größe. S1 (alles wie vorher) zeigen die unveränderten Tests zu #5, #6 und #7.
import { expect, test } from '@playwright/test';

const titles = ['Über uns', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo'];

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('Ein sehr langes Wort und eine lange Internetadresse brechen um, nichts ragt über den Rand (S17)', async ({
      page,
    }) => {
      await page.goto('/');
      // Statt einer Test-Datei im echten Inhalt: Ein Absatz und ein Link bekommen hier im Browser überlange Texte,
      // so wie Anna sie in den Bearbeitungsbereich schreiben könnte.
      const longWord = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen'.repeat(3);
      const longUrl = `https://example.org/${'sehr-lange-adresse-ohne-leerzeichen-'.repeat(6)}ende`;
      await page.getByRole('main').locator('section p').first().evaluate((p, word) => {
        p.textContent = `Vorher ${word} nachher.`;
      }, longWord);
      await page.getByRole('main').locator('section a').first().evaluate((a, url) => {
        a.textContent = url;
      }, longUrl);
      // Auch in einer Aufzählung, die es im Text jetzt geben kann.
      await page.getByRole('main').locator('section').first().evaluate((section, word) => {
        const list = document.createElement('ul');
        list.innerHTML = `<li>${word}</li>`;
        section.append(list);
      }, longWord);
      for (const section of await page.getByRole('main').locator('section').all()) {
        const box = await section.boundingBox();
        expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 320).toBe(true);
        const inside = await section.evaluate((element) => element.scrollWidth <= element.clientWidth);
        expect(inside).toBe(true);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Ben liest die Startseite ohne JavaScript vollständig, mit allen Abschnitten und Links (S19)', async ({ page }) => {
    await page.goto('/');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(titles);
    for (const title of titles) {
      const section = main.getByRole('region', { name: title });
      await expect(section).toBeVisible();
      await expect(section.getByRole('paragraph').first()).not.toBeEmpty();
    }
    await expect(main.getByRole('link', { name: 'Zum Pisten-Bingo' })).toBeVisible();
  });
});
