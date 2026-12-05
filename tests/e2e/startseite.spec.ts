// Rauchtests der Startseite (NFA-02, NFA-03, Issue #2) mit WebKit in iPhone-Größe.
import { expect, test } from '@playwright/test';

// Seit #7 ist der Platzhaltersatz weg (Akzeptanzkriterium „Der Satz … ist weg“); der Test prüft jetzt das Gegenteil.
test('Startseite zeigt Vereinsnamen und keinen Platzhalter mehr', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Ski Club Piste&Prosecco');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ski Club Piste&Prosecco');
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
