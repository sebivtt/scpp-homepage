// Rauchtests für die Abschnitte der Startseite (SPT-02 Teil A, Issue #22, Szenarien S17 und S19; Regeln aus #5, #6
// und #7) mit WebKit in iPhone-Größe. Seit #41 auf der Testseite mit erfundenen Abschnitten (tests/support/test-site.ts):
// Wortlaut, Überschriften, Zahl und Reihenfolge der echten Abschnitte ändert man unter /redaktion, sie stehen in keinem
// Test. Geprüft werden nur Regeln, die für jeden Inhalt gelten.
import { expect, test, type Page } from '@playwright/test';
import { contrastProblems } from '../support/contrast.ts';
import { testTitles } from '../support/site-copy.ts';

const sections = (page: Page) => page.getByRole('main').locator('section');

test('Die Abschnitte stehen direkt unter dem Spruch, jeder mit Überschrift und Inhalt', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(testTitles);
  for (const title of testTitles) await expect(main.getByRole('region', { name: title })).not.toBeEmpty();
  // Bis #130 stand dort die Hauptüberschrift; sie ist jetzt das Logo im Kopf.
  const afterMotto = await main.evaluate((element) => element.querySelector(':scope > p')?.nextElementSibling?.tagName);
  expect(afterMotto).toBe('SECTION');
});

// Regel aus #7 und #9: Pisten-Bingo (Datei bingo.md) steht immer zuletzt, egal wie sein Abschnitt heißt.
test('Pisten-Bingo ist der letzte Abschnitt der Startseite, direkt über der Fußzeile', async ({ page }) => {
  await page.goto('/');
  // Auch nichts ohne Überschrift darf danach kommen (unabhängige Prüfung zu #7, B2).
  const lastInMain = await page.getByRole('main').evaluate((main) => main.lastElementChild?.getAttribute('aria-labelledby'));
  expect(lastInMain).toBe('bingo');
});

// Regel aus #6 und #7: Links führen im selben Fenster weiter, und „Zurück“ führt zur Startseite.
test('Ein Link in einem Abschnitt öffnet im selben Fenster, „Zurück“ führt zur Startseite', async ({ page, context }) => {
  // Die Adresse wird nicht wirklich aufgerufen: Der Test soll nicht von fremden Seiten abhängen.
  await page.route('https://example.org/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Ziel</title><p>Ziel</p>' }),
  );
  await page.goto('/');
  await expect(sections(page).locator('a[target]')).toHaveCount(0);
  const link = page.getByRole('region', { name: testTitles.at(-1) }).getByRole('link').first();
  const href = await link.getAttribute('href');
  await link.click();
  await expect(page).toHaveURL(href ?? '');
  expect(context.pages()).toHaveLength(1);
  await page.goBack();
  await expect(page).toHaveURL('/');
});

const bingoButton = (page: Page) => page.getByRole('region', { name: testTitles.at(-1) }).getByRole('link', { name: 'Zum Pisten-Bingo', exact: true });

// #129, Szenarien vom 30.12.2026. Den Abschnitt findet der Test über die erfundene Überschrift; der Knopf ist fest.
test('Anna tippt auf den Knopf „Zum Pisten-Bingo“ und landet im selben Fenster bei Bingo, „Zurück“ führt zurück (#129 S1)', async ({ page, context }) => {
  // Bingo wird nicht wirklich aufgerufen: Der Test soll nicht von einer anderen Seite abhängen.
  await page.route('https://bingo.scpisteundprosecco.de/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Bingo</title><p>Bingo</p>' }),
  );
  await page.goto('/');
  const button = bingoButton(page);
  await expect(button).toBeVisible();
  await button.tap();
  await expect(page).toHaveURL('https://bingo.scpisteundprosecco.de/');
  expect(context.pages()).toHaveLength(1);
  await page.goBack();
  await expect(page).toHaveURL('/');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('Jeder Abschnitt ist sichtbar und erzwingt kein seitliches Wischen, auch mit Bild', async ({ page }) => {
      await page.goto('/');
      await expect(sections(page).locator('img')).not.toHaveCount(0);
      for (const section of await sections(page).all()) {
        await section.scrollIntoViewIfNeeded();
        await expect(section).toBeVisible();
        const box = await section.boundingBox();
        expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 320).toBe(true);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('Der Knopf „Zum Pisten-Bingo“ ist gefüllt, gut lesbar, groß genug zum Antippen und ragt nicht hinaus (#129 S6)', async ({ page }) => {
      await page.goto('/');
      const button = bingoButton(page);
      await expect(button).toBeVisible();
      const look = await button.evaluate((element) => ({
        background: getComputedStyle(element).backgroundColor,
        link: getComputedStyle(document.querySelector('footer a')!).color,
      }));
      expect(look.background).toBe(look.link);
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      expect(await contrastProblems(page)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('Ein sehr langes Wort und eine lange Internetadresse brechen um, nichts ragt über den Rand (S17)', async ({
      page,
    }) => {
      await page.goto('/');
      // Statt einer eigenen Test-Datei: Der erste Abschnitt bekommt hier im Browser überlange Texte, so wie Anna sie in
      // den Bearbeitungsbereich schreiben könnte, als Absatz, als Link und in einer Aufzählung.
      const longWord = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen'.repeat(3);
      const longUrl = `https://example.org/${'sehr-lange-adresse-ohne-leerzeichen-'.repeat(6)}ende`;
      await sections(page).first().evaluate((section, [word, url]) => {
        const paragraph = document.createElement('p');
        paragraph.textContent = `Vorher ${word} nachher.`;
        const link = document.createElement('a');
        link.href = url;
        link.textContent = url;
        const withLink = document.createElement('p');
        withLink.append(link);
        const list = document.createElement('ul');
        const item = document.createElement('li');
        item.textContent = word;
        list.append(item);
        section.append(paragraph, withLink, list);
      }, [longWord, longUrl]);
      for (const section of await sections(page).all()) {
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
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(testTitles);
    for (const title of testTitles) {
      const section = main.getByRole('region', { name: title });
      await expect(section).toBeVisible();
      await expect(section.getByRole('paragraph').first()).not.toBeEmpty();
    }
    for (const link of await sections(page).getByRole('link').all()) await expect(link).toBeVisible();
  });
});
