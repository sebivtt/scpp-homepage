// Rauchtests für den Abschnitt „Gründungsfahrt 2027: Zillertal“ (INH-02, Issue #6, Szenarien S6–S8)
// mit WebKit in iPhone-Größe.
import { expect, test, type Page } from '@playwright/test';

const title = 'Gründungsfahrt 2027: Zillertal';

// Wortlaut aus dem Beispiel im Issue #6, je Absatz ein Eintrag.
const tripText = [
  'Unsere erste Fahrt geht ins Zillertal, in unsere beiden Hausgebiete Mayrhofen und Zillertal Arena. ' +
    'Wir wohnen in Ramsau, nur 15 Minuten mit dem Bus von Haustür zu Haustür. ' +
    'Breite Pisten, Hütten mit Aussicht und am Ende des Tages ein Glas Prosecco.',
  'Mehr zu den Skigebieten: Mayrhofen · Zillertal Arena',
  'Die Anmeldung für 2027 ist geschlossen; die für die nächste Fahrt öffnet hier.',
];

// Offizielle Seiten der beiden Skigebiete (Adressen im Pull Request zu #6 begründet).
const resortLinks = [
  { name: 'Mayrhofen', href: 'https://www.mayrhofner-bergbahnen.com/' },
  { name: 'Zillertal Arena', href: 'https://www.zillertalarena.com/' },
];

/** Der Abschnitt zur Gründungsfahrt auf der Startseite, gefunden über seine Überschrift. */
function tripSection(page: Page) {
  return page.getByRole('main').getByRole('region', { name: title });
}

test('Anna liest zwischen „Über uns“ und „Pisten-Bingo“ den Abschnitt zur Gründungsfahrt (S6)', async ({ page }) => {
  await page.goto('/');
  const section = tripSection(page);
  await expect(section.getByRole('heading', { level: 2 })).toHaveText(title);
  await expect(section.getByRole('paragraph')).toHaveText(tripText);
  const headings = await page.getByRole('main').getByRole('heading', { level: 2 }).allTextContents();
  expect(headings).toEqual(['Über uns', title, 'Pisten-Bingo']);
});

test('Die Links auf Mayrhofen und Zillertal Arena führen zu den Skigebieten, im selben Fenster (S6)', async ({
  page,
  context,
}) => {
  // Die Skigebiete werden nicht wirklich aufgerufen: Der Test soll nicht von fremden Seiten abhängen.
  for (const { href } of resortLinks) {
    await page.route(`${href}**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Skigebiet</title><p>Skigebiet</p>' }),
    );
  }
  await page.goto('/');
  const section = tripSection(page);
  await expect(section.getByRole('link')).toHaveCount(resortLinks.length);
  for (const { name, href } of resortLinks) {
    const link = section.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).not.toHaveAttribute('target', /.+/);
  }
  await section.getByRole('link', { name: 'Mayrhofen', exact: true }).click();
  await expect(page).toHaveURL(resortLinks[0].href);
  expect(context.pages()).toHaveLength(1);
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('Ben liest, dass die Anmeldung für 2027 geschlossen ist, und findet keine Mail-Adresse zum Anmelden (S7)', async ({
  page,
}) => {
  await page.goto('/');
  const section = tripSection(page);
  await expect(section.getByText('Die Anmeldung für 2027 ist geschlossen')).toBeVisible();
  const text = await section.innerText();
  expect(text).not.toContain('@');
  await expect(section.locator('a[href^="mailto:"]')).toHaveCount(0);
  // Kein Termin und keine Kosten (Akzeptanzkriterium): keine Daten wie „12.3.“, keine Monate, kein Geldbetrag.
  expect(text).not.toMatch(/\d{1,2}\.\s?\d{1,2}\./);
  expect(text).not.toMatch(/Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember/);
  expect(text).not.toMatch(/€|EUR|Euro/);
});

test('Der Abschnitt bindet nichts von den Skigebieten ein, er verlinkt sie nur (S8)', async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    // Wie in startseite.spec.ts: data:-Adressen kommen mit der Seite, nicht von einem fremden Server.
    if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(tripSection(page)).toBeVisible();
  await expect(tripSection(page).locator('img, picture, video, iframe, object, embed, canvas')).toHaveCount(0);
  expect(foreign).toEqual([]);
});

// Kontrast hell und dunkel prüft tests/e2e/erscheinungsbild.spec.ts für alle Texte der Startseite, auch diesen
// Abschnitt; hier zusätzlich die Breite auf dem schmalsten iPhone (SE).
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('Abschnitt zur Gründungsfahrt ist sichtbar und erzwingt kein seitliches Wischen', async ({ page }) => {
      await page.goto('/');
      const section = tripSection(page);
      await expect(section).toBeVisible();
      await section.scrollIntoViewIfNeeded();
      const box = await section.boundingBox();
      expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 320).toBe(true);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
