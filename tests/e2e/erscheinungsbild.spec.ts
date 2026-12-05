// Rauchtests zum Erscheinungsbild (NFA-02, NFA-03, NFA-04, Issue #4) mit WebKit in iPhone-Größe, hell und dunkel.
// Issue #4 hat keine Szenarien; geprüft werden die Akzeptanzkriterien: Farben je Darstellung, Schriften von der
// eigenen Seite, Logo im Kopf, Symbol im Browser-Tab, Kontrast nach WCAG AA und kein seitliches Wischen.
import { expect, test, type Page } from '@playwright/test';

const pages = ['/', '/impressum', '/datenschutz', '/gibt-es-nicht'];
const subpages = pages.filter((path) => path !== '/');

/** Erwartete Farben je Darstellung, wie im Issue #4 unter „Beispiel“ festgelegt. */
const palettes = {
  light: { page: 'rgb(250, 248, 242)', header: 'rgb(235, 224, 209)', text: 'rgb(84, 84, 84)' },
  dark: { page: 'rgb(43, 35, 28)', header: 'rgb(61, 50, 40)', text: 'rgb(250, 248, 242)' },
} as const;

type Scheme = keyof typeof palettes;
const schemes: Scheme[] = ['light', 'dark'];

interface ContrastProblem {
  text: string;
  color: string;
  background: string;
  ratio: number;
  required: number;
}

/**
 * Rechnet für jeden sichtbaren Text der Seite das Paar aus Schriftfarbe und Hintergrund nach (WCAG 2.1, AA).
 * Der Hintergrund ist der des nächsten Elements darüber, das eine deckende Farbe hat. Das Logo ist ausgenommen,
 * weil WCAG Schriftzüge in Logos nicht erfasst; es hat keinen Text, der nur dort steht.
 */
async function contrastProblems(page: Page): Promise<ContrastProblem[]> {
  return page.evaluate(() => {
    const parse = (value: string) => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (!match) throw new Error(`Unbekannte Farbe: ${value}`);
      const [r, g, b, a = 1] = match[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const channel = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const backgroundOf = (element: Element | null): string => {
      for (let current = element; current; current = current.parentElement) {
        const color = getComputedStyle(current).backgroundColor;
        if (parse(color).a === 1) return color;
      }
      return 'rgb(255, 255, 255)';
    };

    const visibleTextElement = (node: Node): HTMLElement | null => {
      const element = node.parentElement;
      if (!element || !node.textContent?.trim() || element.closest('svg')) return null;
      const style = getComputedStyle(element);
      const hidden = style.visibility === 'hidden' || style.display === 'none' || element.getClientRects().length === 0;
      return hidden ? null : element;
    };

    const problems: ContrastProblem[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = visibleTextElement(node);
      if (!element) continue;
      const style = getComputedStyle(element);
      const color = style.color;
      const background = backgroundOf(element);
      const foreground = parse(color);
      if (foreground.a !== 1) throw new Error(`Durchscheinende Schrift wird nicht nachgerechnet: ${color}`);
      const [light, dark] = [luminance(foreground), luminance(parse(background))].sort((x, y) => y - x);
      const ratio = (light + 0.05) / (dark + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const required = large ? 3 : 4.5;
      if (ratio < required) {
        problems.push({ text: (node.textContent ?? '').trim().slice(0, 40), color, background, ratio, required });
      }
    }
    return problems;
  });
}

for (const scheme of schemes) {
  test.describe(`${scheme === 'light' ? 'helle' : 'dunkle'} Darstellung`, () => {
    test.use({ colorScheme: scheme });

    for (const path of pages) {
      test(`${path}: Inhalt auf ${scheme === 'light' ? 'Creme' : 'Dunkelbraun'}, Kopf im Sandton, Schrift passend`, async ({ page }) => {
        await page.goto(path);
        const colors = palettes[scheme];
        await expect(page.locator('body')).toHaveCSS('background-color', colors.page);
        await expect(page.getByRole('banner')).toHaveCSS('background-color', colors.header);
        await expect(page.getByRole('main')).toHaveCSS('color', colors.text);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('color', colors.text);
      });

      test(`${path}: alle Texte erfüllen Kontrast nach WCAG AA`, async ({ page }) => {
        await page.goto(path);
        expect(await contrastProblems(page)).toEqual([]);
      });

      test(`${path}: passt in iPhone-Breite ohne seitliches Wischen`, async ({ page }) => {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });
}

for (const path of pages) {
  test(`${path}: Überschriften in Playfair Display, Text in Montserrat, beide von der eigenen Seite`, async ({ page, baseURL }) => {
    const fontFiles: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'font') fontFiles.push(request.url());
    });
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /^"?Playfair Display/);
    await expect(page.locator('body')).toHaveCSS('font-family', /^"?Montserrat/);
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family.replaceAll('"', ''));
    });
    expect(loaded).toEqual(expect.arrayContaining(['Playfair Display Variable', 'Montserrat Variable', 'Pinyon Script']));
    expect(fontFiles.length).toBeGreaterThan(0);
    for (const url of fontFiles) expect(new URL(url).origin).toBe(new URL(baseURL ?? '').origin);
  });

  test(`${path}: Berg als Symbol im Browser-Tab`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
    const response = await request.get('/favicon.svg');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/svg+xml');
    expect(await response.text()).toContain('<path');
  });
}

test('Startseite: hoher Kopf mit großem Logo, das nicht verlinkt ist', async ({ page }) => {
  await page.goto('/');
  const header = page.getByRole('banner');
  const logo = header.getByRole('img', { name: 'Ski Club Piste&Prosecco' });
  await expect(logo).toBeVisible();
  await expect(header.getByRole('link')).toHaveCount(0);
  expect((await logo.boundingBox())?.width).toBeGreaterThanOrEqual(240);
  expect((await header.boundingBox())?.height).toBeGreaterThanOrEqual(220);
});

for (const path of subpages) {
  test(`${path}: schmaler Kopf mit kleinem Logo, das zur Startseite führt`, async ({ page }) => {
    await page.goto(path);
    const header = page.getByRole('banner');
    const link = header.getByRole('link', { name: 'Ski Club Piste&Prosecco', exact: true });
    await expect(link).toHaveAttribute('href', '/');
    const logo = link.getByRole('img', { name: 'Ski Club Piste&Prosecco' });
    await expect(logo).toBeVisible();
    expect((await logo.boundingBox())?.width).toBeLessThanOrEqual(160);
    expect((await header.boundingBox())?.height).toBeLessThanOrEqual(140);
    await link.click();
    await expect(page).toHaveURL('/');
  });
}

test('Fußzeile hat eine dünne Karamell-Linie darüber', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer).toHaveCSS('border-top-style', 'solid');
  await expect(footer).toHaveCSS('border-top-color', 'rgb(178, 133, 91)');
});

// Anmerkung aus der Vorschau (04.12.2026): „Impressum und Datenschutz sollte immer ganz unten auf der Seite sein,
// egal wie lang oder kurz die Seite ist.“
for (const [label, viewport] of [
  ['iPhone', { width: 390, height: 844 }],
  ['Rechner', { width: 1440, height: 900 }],
] as const) {
  test.describe(`Fußzeile in ${label}-Größe`, () => {
    test.use({ viewport });

    // Bis #7 war die Startseite die kurze Seite; seit dem Abschnitt „Pisten-Bingo“ ist sie auf dem iPhone länger als
    // der Bildschirm. Die Fehlerseite bleibt kurz; das prüft die erste Zeile, damit die Annahme nicht still wegfällt.
    test('steht auf einer kurzen Seite ganz unten am Bildschirmrand', async ({ page }) => {
      await page.goto('/gibt-es-nicht');
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(viewport.height);
      const footer = await page.getByRole('contentinfo').boundingBox();
      expect(Math.abs((footer?.y ?? 0) + (footer?.height ?? 0) - viewport.height)).toBeLessThanOrEqual(1);
    });

    test('steht auf einer langen Seite ganz unten nach dem Inhalt', async ({ page }) => {
      await page.goto('/datenschutz');
      const { footerBottom, pageHeight } = await page.evaluate(() => ({
        footerBottom: document.querySelector('footer')!.getBoundingClientRect().bottom + window.scrollY,
        pageHeight: document.documentElement.scrollHeight,
      }));
      expect(pageHeight).toBeGreaterThan(viewport.height);
      expect(Math.abs(footerBottom - pageHeight)).toBeLessThanOrEqual(1);
    });
  });
}

// Nachtrag aus der Vorschau (Issue #4, F7 und F8, 04.12.2026): Copyright-Hinweis links, Links rechts;
// reicht der Platz nicht, untereinander: Hinweis oben, Links darunter, beide linksbündig.
for (const path of pages) {
  test(`${path}: Fußzeile zeigt den Copyright-Hinweis`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('contentinfo').getByText('© 2026 Ski Club Piste&Prosecco', { exact: true })).toBeVisible();
  });
}

/** Lage von Copyright-Hinweis und den beiden Links in der Fußzeile. */
async function footerBoxes(page: Page) {
  const footer = page.getByRole('contentinfo');
  const box = async (locator: ReturnType<Page['locator']>) => {
    const found = await locator.boundingBox({ timeout: 5000 });
    if (!found) throw new Error('Element der Fußzeile nicht sichtbar');
    return found;
  };
  return {
    footer: await box(footer),
    copyright: await box(footer.getByText('© 2026 Ski Club Piste&Prosecco', { exact: true })),
    imprint: await box(footer.getByRole('link', { name: 'Impressum' })),
    privacy: await box(footer.getByRole('link', { name: 'Datenschutz' })),
  };
}

test.describe('Fußzeile in Rechner-Größe', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Copyright links, Impressum und Datenschutz rechts in derselben Zeile', async ({ page }) => {
    await page.goto('/');
    const { footer, copyright, imprint, privacy } = await footerBoxes(page);
    const padding = await page.getByRole('contentinfo').evaluate((element) => parseFloat(getComputedStyle(element).paddingLeft));
    expect(Math.abs(copyright.x - (footer.x + padding))).toBeLessThanOrEqual(1);
    expect(Math.abs(privacy.x + privacy.width - (footer.x + footer.width - padding))).toBeLessThanOrEqual(1);
    expect(Math.abs(copyright.y + copyright.height / 2 - (imprint.y + imprint.height / 2))).toBeLessThanOrEqual(2);
  });
});

test('in iPhone-Größe: Copyright oben, Impressum und Datenschutz darunter, beide linksbündig', async ({ page }) => {
  await page.goto('/');
  const { copyright, imprint } = await footerBoxes(page);
  expect(imprint.y).toBeGreaterThanOrEqual(copyright.y + copyright.height - 1);
  expect(Math.abs(imprint.x - copyright.x)).toBeLessThanOrEqual(1);
});

// Aus der unabhängigen Prüfung (B1): Das Symbol im Tab kann die Farbnamen der Seite nicht lesen und trägt Karamell
// deshalb als festen Wert. Dieser Test merkt, wenn Karamell in src/styles/theme.css geändert wird und das Symbol nicht.
test('Symbol im Browser-Tab hat dasselbe Karamell wie Logo und Linien', async ({ page, request }) => {
  await page.goto('/');
  const caramel = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--caramel').trim());
  const svg = await (await request.get('/favicon.svg')).text();
  expect(svg.toLowerCase()).toContain(`stroke="${caramel.toLowerCase()}"`);
});
