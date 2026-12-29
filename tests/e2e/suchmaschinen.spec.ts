// #45, Punkt 5: Der Bearbeitungsbereich (#23) und die Meldungen der Anmeldung (#34) sollen nicht in Suchmaschinen
// erscheinen; alle übrigen Seiten schon. Die Regel steht in src/layouts/Base.astro (`noindex`).
import { expect, test } from '@playwright/test';

const hidden = ['/redaktion', '/anmeldung/danke', '/anmeldung/bestaetigen'];
const listed = ['/', '/impressum', '/datenschutz', '/anmeldung'];

for (const path of hidden) {
  test(`${path} sagt Suchmaschinen: nicht aufnehmen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });
}

for (const path of listed) {
  test(`${path} darf in Suchmaschinen erscheinen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });
}
