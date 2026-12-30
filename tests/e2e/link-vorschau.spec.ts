// Vorschau geteilter Links, z. B. in WhatsApp (Issue #127); Szenarien S1–S7 aus dem Kommentar „Szenarien (30.12.2026)“.
// Geprüft ist, was die Seite solchen Programmen nennt, und das Bild selbst. Wie WhatsApp es wirklich anzeigt, probiert
// Sebastian nach dem Veröffentlichen aus: Die Bildadresse zeigt immer auf die echte Seite.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { buildCopy } from '../support/site-copy.ts';

const SITE = 'https://scpisteundprosecco.de';
const DESCRIPTION = 'Eine Freundesgruppe auf Skiern: erst die Piste, dann der Prosecco.';
/** Seitenverhältnis von src/assets/logo.svg, wie in tests/e2e/logo.spec.ts. */
const LOGO_RATIO = 1424 / 718;

const shared = [
  ['S1', '/', 'Ski Club Piste&Prosecco'],
  ['S2', '/anmeldung', 'Anmeldung – Ski Club Piste&Prosecco'],
  ['S3', '/impressum', 'Impressum – Ski Club Piste&Prosecco'],
  ['S3', '/datenschutz', 'Datenschutz – Ski Club Piste&Prosecco'],
] as const;
const results = ['fast-geschafft', 'danke', 'abgelaufen', 'fehler', 'zu-viele', 'bestaetigen'];
const plain = ['/redaktion', ...results.map((name) => `/anmeldung/${name}`), '/gibt-es-nicht'];

/** Alle Angaben der Seite für Link-Vorschauen, z. B. `og:title`; doppelte fallen auf, weil jede eine Liste ist. */
function previewData(page: Page) {
  return page.evaluate(() => {
    const data: Record<string, string[]> = {};
    for (const meta of document.querySelectorAll('meta[property^="og:"], meta[name="description"], meta[name^="twitter:"]')) {
      const name = meta.getAttribute('property') ?? meta.getAttribute('name') ?? '';
      (data[name] ??= []).push(meta.getAttribute('content') ?? '');
    }
    return data;
  });
}

async function expectPreview(page: Page, path: string, title: string) {
  await expect(page).toHaveTitle(title);
  const data = await previewData(page);
  expect(data['og:title']).toEqual([title]);
  expect(data['og:description']).toEqual([DESCRIPTION]);
  expect(data['og:url']).toEqual([`${SITE}${path}`]);
  expect(data['og:image']).toEqual([`${SITE}/link-preview.png`]);
}

for (const [id, path, title] of shared) {
  test(`${id}: Ein geteilter Link auf ${path} nennt Titel, Beschreibung, Adresse und Vorschaubild`, async ({ page }) => {
    await page.goto(path);
    await expectPreview(page, path, title);
  });
}

test('S2: Bei offener Anmeldung ist die Vorschau von /anmeldung dieselbe', async ({ page }) => {
  test.setTimeout(120_000);
  const open = { open: true, trip: 'Testfahrt 2099', deadline: '2099-12-31', section: 'testfahrt' };
  const site = buildCopy({}, { 'src/content/registration.json': JSON.stringify(open) });
  try {
    expect(site.status, site.output).toBe(0);
    await page.setContent(readFileSync(join(site.dist, 'anmeldung.html'), 'utf8'), { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Anmelden' })).toHaveCount(1);
    await expectPreview(page, '/anmeldung', 'Anmeldung – Ski Club Piste&Prosecco');
  } finally {
    site.remove();
  }
});

for (const path of plain) {
  test(`S4: Ein geteilter Link auf ${path} hat weder Beschreibung noch Vorschaubild`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await previewData(page)).toEqual({});
  });
}

for (const [, path] of shared) {
  test(`S5: Beim Besuch von ${path} lädt der Browser weder das Vorschaubild noch etwas von fremden Servern`, async ({ page, baseURL }) => {
    const requested: string[] = [];
    page.on('request', (request) => {
      if (!/^(data|blob):/.test(request.url())) requested.push(request.url());
    });
    await page.goto(path, { waitUntil: 'networkidle' });
    // Nur aussagekräftig, wenn die Seite das Bild überhaupt nennt.
    const [image] = (await previewData(page))['og:image'] ?? [];
    expect(image).toBeTruthy();
    expect(requested.filter((url) => !url.startsWith(`${baseURL}/`))).toEqual([]);
    expect(requested.filter((url) => url.endsWith(new URL(image).pathname))).toEqual([]);
  });
}

/**
 * Misst das Vorschaubild im Browser: Maße, wo das Logo steht, ob der Rand reiner Sand ist, und wie stark das
 * Logo vom echten abweicht (`src/assets/logo.svg`, an dieselbe Stelle gemalt): Anteil falscher Bildpunkte im schlechtesten
 * Feld von 40 × 40. Über das ganze Bild gemittelt fiele ein fehlendes „&“ nicht auf (unabhängige Prüfung, Befund 1).
 */
async function measure(page: Page, imagePath: string) {
  return page.evaluate(async (imagePath) => {
    const theme = getComputedStyle(document.documentElement);
    const rgb = (name: string) => theme.getPropertyValue(name).trim().slice(1).match(/../g)!.map((hex) => parseInt(hex, 16));
    const [sand, navy] = [rgb('--sand'), rgb('--navy')];
    const load = async (source: string) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      return image;
    };
    const image = await load(imagePath);
    const { naturalWidth: width, naturalHeight: height } = image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    const actual = context.getImageData(0, 0, width, height).data;
    const near = (data: Uint8ClampedArray, i: number, color: number[]) => color.every((value, c) => Math.abs(data[i + c] - value) <= 6);
    const distance = (data: Uint8ClampedArray, i: number, color: number[]) => color.reduce((sum, value, c) => sum + Math.abs(data[i + c] - value), 0);

    /** Kleinstes Rechteck um alles Gemalte. */
    const bounds = (width: number, height: number, isPainted: (i: number) => boolean) => {
      const box = { left: width, right: -1, top: height, bottom: -1 };
      for (let i = 0; i < width * height * 4; i += 4) {
        if (!isPainted(i)) continue;
        const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
      }
      return box;
    };
    const box = bounds(width, height, (i) => !near(actual, i, sand));
    let transparent = 0;
    let navyPixels = 0;
    for (let i = 0; i < actual.length; i += 4) {
      if (actual[i + 3] < 255) transparent += 1;
      if (near(actual, i, navy)) navyPixels += 1;
    }

    const logoElement = document.querySelector('header [role="img"]')!;
    const logo = await load(/url\("?([^")]+)"?\)/.exec(getComputedStyle(logoElement).maskImage)![1]);
    const [logoWidth, logoHeight] = [box.right - box.left + 1, box.bottom - box.top + 1];
    // Die Datei hat um das Logo einen schmalen leeren Rand: erst messen, dann so malen, dass beide Logos übereinander liegen.
    const [fileWidth, fileHeight] = [1424, 718];
    [canvas.width, canvas.height] = [fileWidth, fileHeight];
    context.drawImage(logo, 0, 0, fileWidth, fileHeight);
    const file = context.getImageData(0, 0, fileWidth, fileHeight).data;
    const drawn = bounds(fileWidth, fileHeight, (i) => file[i + 3] > 0);
    const [scaleX, scaleY] = [logoWidth / (drawn.right - drawn.left + 1), logoHeight / (drawn.bottom - drawn.top + 1)];
    [canvas.width, canvas.height] = [width, height];
    context.drawImage(logo, box.left - drawn.left * scaleX, box.top - drawn.top * scaleY, fileWidth * scaleX, fileHeight * scaleY);
    const expected = context.getImageData(0, 0, width, height).data;
    const TILE = 40;
    const wrongPerTile = new Map<string, number>();
    for (let i = 0; i < actual.length; i += 4) {
      // Verglichen werden Stellen, die im echten Logo ganz voll oder ganz leer sind: Das Bild muss dort näher an der
      // richtigen der beiden Farben liegen. An weichen Kanten runden die Programme um einen Hauch verschieden.
      const isNavy = distance(actual, i, navy) < distance(actual, i, sand);
      if ((expected[i + 3] === 255 && !isNavy) || (expected[i + 3] === 0 && isNavy)) {
        const tile = `${Math.floor(((i / 4) % width) / TILE)}/${Math.floor(i / 4 / width / TILE)}`;
        wrongPerTile.set(tile, (wrongPerTile.get(tile) ?? 0) + 1);
      }
    }
    return { width, height, box, logoWidth, logoHeight, transparent, navyPixels, worstTile: Math.max(0, ...wrongPerTile.values()) / TILE ** 2 };
  }, imagePath);
}

/** Pfad des Bildes, das die Startseite nennt; die Testseite liefert es unter ihrer eigenen Adresse aus. */
async function imagePathOf(page: Page) {
  await page.goto('/');
  const [image] = (await previewData(page))['og:image'] ?? [];
  expect(image).toBeTruthy();
  return new URL(image).pathname;
}

test('S1: Das Vorschaubild kommt von unserer Seite und ist kleiner als 300 KB', async ({ page, request }) => {
  const response = await request.get(await imagePathOf(page));
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/png');
  expect((await response.body()).length).toBeLessThan(300 * 1000);
});

test('S1: Die Seite nennt die wirklichen Maße des Vorschaubilds', async ({ page }) => {
  const { width, height } = await measure(page, await imagePathOf(page));
  const data = await previewData(page);
  expect(data['og:image:width']).toEqual([String(width)]);
  expect(data['og:image:height']).toEqual([String(height)]);
});

test('S6: Im mittigen quadratischen Ausschnitt ist das Logo ganz zu sehen', async ({ page }) => {
  const { width, height, box, logoWidth, logoHeight } = await measure(page, await imagePathOf(page));
  const side = Math.min(width, height);
  expect(box.left).toBeGreaterThan((width - side) / 2);
  expect(box.right).toBeLessThan((width + side) / 2 - 1);
  expect(box.top).toBeGreaterThan((height - side) / 2);
  expect(box.bottom).toBeLessThan((height + side) / 2 - 1);
  // Das Logo steht in der Mitte und ist nicht verzerrt.
  expect(Math.abs(box.left - (width - 1 - box.right))).toBeLessThanOrEqual(2);
  expect(Math.abs(box.top - (height - 1 - box.bottom))).toBeLessThanOrEqual(2);
  expect(Math.abs(logoWidth / logoHeight - LOGO_RATIO)).toBeLessThan(0.02);
});

test.describe('S7: dunkel eingestelltes Handy', () => {
  test.use({ colorScheme: 'dark' });

  test('Das Vorschaubild zeigt unser Logo trotzdem in Dunkelblau auf Sand', async ({ page }) => {
    const { transparent, navyPixels, worstTile, logoWidth, logoHeight } = await measure(page, await imagePathOf(page));
    expect(transparent).toBe(0);
    expect(navyPixels / (logoWidth * logoHeight)).toBeGreaterThan(0.1);
    // Gemessen: 1,1 % beim richtigen Bild (gerundete Kanten), 6,7 % ohne das „&“.
    expect(worstTile).toBeLessThan(0.03);
  });
});
