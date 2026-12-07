// Rauchtests für Impressum und Datenschutz (REC-01 bis REC-03, Issue #3, Szenarien S1–S11)
// mit WebKit in iPhone-Größe, gegen den lokalen Bau mit erfundenen Angaben.
import { expect, test, type Page } from '@playwright/test';

const pages = ['/impressum', '/datenschutz'];

/**
 * Prüft, dass unten auf der Seite „Impressum · Datenschutz“ steht und beide Links zur richtigen Adresse führen.
 * Seit #4 steht daneben der Copyright-Hinweis; deshalb nur „enthält“ statt des ganzen Texts (Issue #4, 04.12.2026).
 */
async function expectLegalFooter(page: Page) {
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText('Impressum · Datenschutz');
  await expect(footer.getByRole('link', { name: 'Impressum' })).toHaveAttribute('href', '/impressum');
  await expect(footer.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', '/datenschutz');
}

test('Impressum und Datenschutz sind von der Startseite aus verlinkt (S1)', async ({ page }) => {
  await page.goto('/');
  await expectLegalFooter(page);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Impressum' }).click();
  await expect(page).toHaveURL('/impressum');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Impressum');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Datenschutz' }).click();
  await expect(page).toHaveURL('/datenschutz');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datenschutz');
});

test('Impressum und Datenschutz sind auch von der Fehlerseite aus verlinkt (S1)', async ({ page }) => {
  await page.goto('/gibt-es-nicht');
  await expectLegalFooter(page);
});

test('Impressum nennt Verantwortlichen, Anschrift und Kontakt und gilt auch für Bingo (S2, S6, S11)', async ({ page }) => {
  await page.goto('/impressum');
  await expect(page).toHaveTitle('Impressum – Ski Club Piste&Prosecco');
  const main = page.getByRole('main');
  await expect(main).toContainText('Erika Musterfrau');
  await expect(main).toContainText('Musterstraße 1, 12345 Musterstadt');
  await expect(main.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
  await expect(main).toContainText('bingo.scpisteundprosecco.de');
  await expect(main).not.toContainText(/Telefon/i);
});

test('Datenschutz erklärt Bingo: was, wo, wie lange, mit Stand-Datum (S3)', async ({ page }) => {
  await page.goto('/datenschutz');
  await expect(page).toHaveTitle('Datenschutz – Ski Club Piste&Prosecco');
  await expect(page.getByRole('heading', { level: 2, name: 'Vereinsseite' })).toBeVisible();
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  await expect(bingo).toContainText(/Stand: \d{2}\.\d{2}\.\d{4}/);
  for (const text of ['Supabase', 'Frankfurt', 'Resend', 'Irland', 'USA', '30 Tage nach Spielende', 'Anzeigename', 'IP-Adresse und Browser', 'Erinnerungsmails']) {
    await expect(bingo).toContainText(text);
  }
});

// Issue #34 (Teil A von #8): neuer Abschnitt „Anmeldung zur Fahrt“, Akzeptanzkriterium „Datenschutzerklärung“.
test('Datenschutz erklärt die Anmeldung zur Fahrt: welche Angaben, Resend und Cloudflare, nur Sebastian, Löschung', async ({ page }) => {
  await page.goto('/datenschutz');
  const registration = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Anmeldung zur Fahrt' }) });
  await expect(registration.getByRole('link', { name: '/anmeldung' })).toHaveAttribute('href', '/anmeldung');
  for (const text of [
    'Vorname, Nachname und Mail-Adresse',
    'Handynummer und Nachricht',
    'Resend',
    'Cloudflare',
    'nur ich',
    'spätestens 3 Monate nach der Fahrt',
    '24 Stunden',
  ]) {
    await expect(registration).toContainText(text);
  }
  await expect(registration.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
});

test('Datenschutz nennt die Kontaktadresse für eine Löschung (S4)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  await expect(bingo.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
  await expect(bingo).toContainText('schreib an kontakt@example.org');
  await expect(page.getByRole('main')).toContainText('Aufsichtsbehörde');
});

for (const path of pages) {
  test(`${path} passt in iPhone-Breite ohne seitliches Wischen (S5)`, async ({ page }) => {
    expect((await page.goto(path))?.status()).toBe(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test(`${path} lädt nichts von fremden Servern und setzt keine Cookies (S8)`, async ({ page, context, baseURL }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
    });
    expect((await page.goto(path, { waitUntil: 'networkidle' }))?.status()).toBe(200);
    expect(foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
}

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const path of pages) {
    test(`${path} ist vollständig lesbar (S10)`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('main')).toContainText('Erika Musterfrau');
      await expectLegalFooter(page);
    });
  }
});
