// Vereinslogo im Kopf und Symbol im Browser-Tab (NFA-04, Issue #17); Szenarien S1–S8 aus dem Kommentar
// „Szenarien (29.12.2026)“, mit WebKit in iPhone-Größe. S9 (Browser schaltet das Symbol nicht um) prüft Sebastian in der
// Vorschau. Der Schriftzug im Logo ist gezeichnet; ob „ESTD 2026“ fehlt, zeigt sich hier nur am Seitenverhältnis.
import { gzipSync } from 'node:zlib';
import { expect, test, type Locator, type Page } from '@playwright/test';

const NAME = 'Ski Club Piste&Prosecco';
const subpages = ['/impressum', '/datenschutz', '/anmeldung', '/redaktion', '/gibt-es-nicht'];
const pages = ['/', ...subpages];

/** Seitenverhältnis der Fassung ohne „ESTD 2026“; die Fassung mit Jahreszahl ist höher. */
const RATIO = 1424 / 718;
/** Farbe des Logos und des Symbols je Darstellung, wie im Issue #17 unter „Farben“. */
const colors = { light: [30, 32, 80], dark: [250, 248, 242] } as const;

const logoOf = (page: Page) => page.getByRole('banner').getByRole('img', { name: NAME, exact: true });

/** Adresse der Bilddatei, aus der das Logo gemalt wird. */
async function logoUrl(logo: Locator): Promise<string> {
  const url = await logo.evaluate((element) => /url\("?([^")]+)"?\)/.exec(getComputedStyle(element).maskImage)?.[1]);
  if (!url) throw new Error('Das Logo nennt keine Bilddatei');
  return url;
}

/**
 * Welcher Anteil eines Bildes in der angegebenen Farbe gemalt ist, gesamt und in den äußeren 3 % links und rechts.
 * `source` ist eine Adresse der eigenen Seite oder ein Bildschirmfoto; gemessen wird im Browser.
 */
async function painted(page: Page, source: string | Buffer, color: readonly number[], size?: number) {
  return page.evaluate(
    async ({ source, base64, color, size }) => {
      const bytes = base64 ? Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)) : null;
      const image = new Image();
      image.src = bytes ? URL.createObjectURL(new Blob([bytes], { type: 'image/png' })) : source;
      await image.decode();
      const canvas = document.createElement('canvas');
      const width = (canvas.width = size ?? image.naturalWidth);
      const height = (canvas.height = size ?? image.naturalHeight);
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0, width, height);
      const { data } = context.getImageData(0, 0, width, height);
      const edge = Math.ceil(width * 0.03);
      const count = { all: 0, left: 0, right: 0, corner: data[3] };
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 250 || color.some((value, channel) => Math.abs(data[i + channel] - value) > 6)) continue;
        const x = (i / 4) % width;
        count.all += 1;
        if (x < edge) count.left += 1;
        if (x >= width - edge) count.right += 1;
      }
      return { ...count, all: count.all / (width * height) };
    },
    { source: String(source), base64: typeof source === 'string' ? '' : source.toString('base64'), color: [...color], size },
  );
}

for (const [id, scheme, label] of [
  ['S1', 'light', 'Dunkelblau'],
  ['S2', 'dark', 'Creme'],
] as const) {
  test.describe(`${scheme === 'light' ? 'helle' : 'dunkle'} Darstellung`, () => {
    test.use({ colorScheme: scheme });

    test(`${id}: Startseite zeigt groß das echte Logo in ${label}, ohne Jahreszahl und ohne Link`, async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      const logo = logoOf(page);
      await expect(logo).toBeVisible();
      await expect(page.getByRole('banner').getByRole('link')).toHaveCount(0);
      const box = (await logo.boundingBox())!;
      expect(box.width).toBe(320);
      expect(Math.abs(box.height - 320 / RATIO)).toBeLessThanOrEqual(1);
      expect((await page.getByRole('banner').boundingBox())!.height).toBeGreaterThanOrEqual(220);
      // Weder leer noch eine volle Fläche: Berg und Schrift sind tatsächlich zu sehen.
      const ink = await painted(page, await logo.screenshot(), colors[scheme]);
      expect(ink.all).toBeGreaterThan(0.1);
      expect(ink.all).toBeLessThan(0.6);
    });

    test(`S3: Impressum zeigt dasselbe Logo in ${label}`, async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      const large = await logoUrl(logoOf(page));
      await page.goto('/impressum', { waitUntil: 'networkidle' });
      expect(await logoUrl(logoOf(page))).toBe(large);
      const ink = await painted(page, await logoOf(page).screenshot(), colors[scheme]);
      expect(ink.all).toBeGreaterThan(0.1);
      expect(ink.all).toBeLessThan(0.6);
    });

    // WebKit schaltet die Farbe in eingebundenen Bilddateien nicht um (S9). Deshalb steht das Symbol hier direkt in
    // einer leeren Seite; so ist geprüft, dass die Datei selbst die Umschaltung richtig vorgibt.
    // Grenze (unabhängige Prüfung, Befund 2): Die Sicherheitsangaben der Seite wirken hier nicht mit. In Chromium schaltet
    // die Datei auch mit ihnen um, von Hand geprüft am 29.12.2026; die Rauchtests laufen nur mit WebKit.
    test(`S4: Symbol im Browser-Tab ist bei dieser Einstellung ${label}`, async ({ page, request }) => {
      await page.setContent(await (await request.get('/favicon.svg')).text());
      await expect(page.locator('svg path')).toHaveCSS('fill', `rgb(${colors[scheme].join(', ')})`);
    });
  });
}

for (const path of subpages) {
  test(`S3: ${path} hat im schmalen Kopf das ganze Logo, 160 Pixel breit; ein Tipp führt zur Startseite`, async ({ page }) => {
    await page.goto(path);
    const header = page.getByRole('banner');
    const link = header.getByRole('link', { name: NAME, exact: true });
    await expect(link).toHaveAttribute('href', '/');
    const box = (await link.getByRole('img', { name: NAME, exact: true }).boundingBox())!;
    expect(box.width).toBe(160);
    expect(Math.abs(box.height - 160 / RATIO)).toBeLessThanOrEqual(1);
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(140);
    await link.click();
    await expect(page).toHaveURL('/');
  });
}

for (const path of pages) {
  test(`S4: ${path} nennt dem Browser das Symbol`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
    const response = await request.get('/favicon.svg');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/svg+xml');
  });

  test(`S5: ${path} holt Logo und Symbol nur von der eigenen Adresse, und der Browser verweigert nichts`, async ({ page, baseURL }) => {
    const foreign: string[] = [];
    const refused: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith(`${baseURL}/`) && !/^(data|blob):/.test(request.url())) foreign.push(request.url());
    });
    page.on('console', (message) => {
      if (/content security policy/i.test(message.text())) refused.push(message.text());
    });
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(new URL(await logoUrl(logoOf(page)), page.url()).origin).toBe(baseURL);
    expect(foreign).toEqual([]);
    expect(refused).toEqual([]);
  });

  test(`S7: ${path} liest das Logo einmal als „${NAME}“ vor`, async ({ page }) => {
    await page.goto(path);
    const image = `img "${NAME}"`;
    const expected = path === '/' ? `- ${image}` : `- link "${NAME}":\n  - /url: /\n  - ${image}`;
    expect(await page.getByRole('banner').ariaSnapshot()).toBe(`- banner:\n${expected.replace(/^/gm, '  ')}`);
  });
}

test('S4: Symbol im Browser-Tab zeigt den Berg ohne Fläche dahinter', async ({ page }) => {
  await page.goto('/');
  const ink = await painted(page, '/favicon.svg', colors.light, 64);
  expect(ink.all).toBeGreaterThan(0.1);
  expect(ink.all).toBeLessThan(0.6);
  expect(ink.corner).toBe(0);
});

// Unabhängige Prüfung, Befund 1: Safari druckte statt des Logos einen dunkelblauen Kasten, weil es die Schablone beim
// Drucken anders behandelt. Das Bild muss schon vor dem Drucken geladen sein; sonst fehlt es auf dem Papier. Das
// Druckbild selbst zeigt erst ein echter Druck.
for (const path of ['/', '/impressum']) {
  test(`${path}: beim Drucken steht das Logo als gewöhnliches, schon geladenes Bild da`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    const image = logoOf(page).locator('img');
    await expect(image).toBeHidden();
    expect(await image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    const url = new URL(await logoUrl(logoOf(page)), page.url()).href;
    expect(await image.evaluate((element: HTMLImageElement) => element.src)).toBe(url);
    const before = (await logoOf(page).boundingBox())!.width;
    await page.emulateMedia({ media: 'print' });
    await expect(logoOf(page)).toHaveCSS('mask-image', 'none');
    await expect(logoOf(page)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(image).toBeVisible();
    expect((await image.boundingBox())!.width).toBe(before);
  });
}

// Aus #4 übernommen: Eine eigene Bilddatei kann die Farbnamen der Seite nicht lesen und trägt die Werte deshalb fest.
// Dieser Test merkt, wenn sie in src/styles/theme.css geändert werden und im Symbol nicht.
test('S4: Symbol hat dieselben Farben wie src/styles/theme.css', async ({ page, request }) => {
  await page.goto('/');
  const [navy, cream] = await page.evaluate(() =>
    ['--navy', '--cream'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim().toLowerCase()),
  );
  const svg = (await (await request.get('/favicon.svg')).text()).toLowerCase();
  expect(navy).toBe('#1e2050');
  expect(svg).toContain(`fill="${navy}"`);
  expect(svg).toMatch(new RegExp(`@media \\(prefers-color-scheme: ?dark\\) ?\\{[^}]*fill: ?${cream}`));
});

test.describe('S6: sehr schmales Handy', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  for (const path of pages) {
    test(`${path}: Logo ist ganz zu sehen, ohne seitliches Wischen`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      const box = (await logoOf(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      expect(Math.abs(box.height - box.width / RATIO)).toBeLessThanOrEqual(1);
      // Links und rechts am Rand des Logos stehen das P und das o von „Piste & Prosecco“: nichts abgeschnitten.
      const ink = await painted(page, await logoOf(page).screenshot(), colors.light);
      expect(ink.left).toBeGreaterThan(0);
      expect(ink.right).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });
  }
});

test.describe('S8: langsames Netz', () => {
  test('das Logo braucht gepackt höchstens 30 KB', async ({ page, request }) => {
    await page.goto('/');
    const response = await request.get(new URL(await logoUrl(logoOf(page)), page.url()).href);
    expect(response.headers()['content-type']).toContain('image/svg+xml');
    expect(gzipSync(await response.body()).length).toBeLessThanOrEqual(30 * 1024);
  });

  for (const path of ['/', '/impressum']) {
    test(`${path}: der Text springt nicht, wenn das Logo später kommt`, async ({ page }) => {
      let release = () => {};
      const waiting = new Promise<void>((resolve) => (release = resolve));
      let held = 0;
      await page.route(/logo[^/]*\.svg/, async (route) => {
        held += 1;
        await waiting;
        await route.continue();
      });
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => held).toBeGreaterThan(0);
      const top = async () => (await page.getByRole('heading', { level: 1 }).boundingBox())!.y;
      const before = await top();
      // Bis die Datei da ist, bleibt der Platz leer, statt eine blaue Fläche zu zeigen.
      expect((await painted(page, await logoOf(page).screenshot(), colors.light)).all).toBe(0);
      release();
      await expect.poll(async () => (await painted(page, await logoOf(page).screenshot(), colors.light)).all).toBeGreaterThan(0.1);
      expect(await top()).toBe(before);
    });
  }
});
