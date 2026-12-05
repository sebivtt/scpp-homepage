// Rauchtests für den Bearbeitungsbereich /redaktion (SPT-02 Teil B, Issue #23) mit WebKit in iPhone-Größe.
// Szenarien aus #9, Kommentar „Szenarien (05.12.2026)“. GitHub ist nachgebaut (tests/support/fake-github.ts):
// Der Browser fragt api.github.com, Playwright antwortet an dessen Stelle. Die Anmeldung selbst (Seiten von GitHub)
// lässt sich so nicht zeigen; geprüft wird der Teil davor und danach.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';

const sectionsDir = join(import.meta.dirname, '..', '..', 'src', 'content', 'sections');
const repoFiles = () => ({
  ...Object.fromEntries(
    readdirSync(sectionsDir)
      .filter((name) => name.endsWith('.md'))
      .map((name) => [`src/content/sections/${name}`, readFileSync(join(sectionsDir, name), 'utf8')]),
  ),
  'src/pages/impressum.astro': '<h1>Impressum</h1>',
});
const startTitles = ['Über uns', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo'];

/** Leitet die Anfragen des Browsers an GitHub zum nachgebauten GitHub um. */
async function routeGitHub(page: Page, fake: FakeGitHub) {
  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request();
    const response = await fake.handle(
      new Request(request.url(), { method: request.method(), headers: request.headers(), body: request.postData() ?? undefined }),
    );
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
}

/** Öffnet /redaktion als angemeldete Person: Der Zugang liegt schon im Browser, wie nach der Anmeldung bei GitHub. */
async function openAs(page: Page, fake: FakeGitHub, token: string) {
  await routeGitHub(page, fake);
  await page.addInitScript((value) => sessionStorage.setItem('redaktion-token', value), token);
  await page.goto('/redaktion');
}

const cards = (page: Page) => page.getByRole('list', { name: 'Abschnitte' }).getByRole('listitem');
const card = (page: Page, index: number) => cards(page).nth(index);
const titleField = (item: Locator) => item.getByLabel('Überschrift');
const textField = (item: Locator) => item.getByLabel('Text', { exact: true });

async function expectTitles(page: Page, titles: string[]) {
  await expect(cards(page)).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) await expect(titleField(card(page, index))).toHaveValue(title);
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Speichern' }).click();
}

const savedFiles = (fake: FakeGitHub) => fake.filesOn(fake.openPulls()[0]?.head.ref ?? 'kein-pull-request');

test.describe('ohne Anmeldung', () => {
  test('Ben sieht nur „Anmelden mit GitHub“ und keine Texte zum Bearbeiten (S8)', async ({ page }) => {
    await page.goto('/redaktion');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bearbeitungsbereich');
    const login = page.getByRole('link', { name: 'Anmelden mit GitHub' });
    await expect(login).toBeVisible();
    await expect(login).toHaveAttribute('href', /^\/redaktion\/anmelden\?state=[\w-]{20,}$/);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Über uns');
    // Ohne Anmeldung merkt sich der Browser nichts, auch keinen Zufallswert (NFA-03; Prüfung, Befund 1).
    expect(await page.evaluate(() => sessionStorage.length + localStorage.length)).toBe(0);
  });

  test('bricht Anna die Anmeldung bei GitHub ab, steht ein Hinweis da und die Adresse ist sauber (Prüfung, Befund 3)', async ({ page }) => {
    await page.goto('/redaktion?error=access_denied&state=zustand-beispiel');
    await expect(page.getByRole('main')).toContainText('Die Anmeldung hat nicht geklappt.');
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeVisible();
    await expect(page).toHaveURL('/redaktion');
  });

  test('/redaktion lädt ohne Anmeldung nichts von fremden Servern und setzt keine Cookies (S8)', async ({ page, context, baseURL }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
    });
    expect((await page.goto('/redaktion', { waitUntil: 'networkidle' }))?.status()).toBe(200);
    expect(foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });

  test('ist die Anmeldung noch nicht eingerichtet, steht das da', async ({ page }) => {
    await page.goto('/redaktion?fehler=einrichtung');
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist noch nicht eingerichtet.');
  });

  test('nach der Rückkehr von GitHub ist Anna angemeldet und die Adresse wieder sauber (S2)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await routeGitHub(page, fake);
    await page.route('**/redaktion/token', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ token: 'token-anna' }) }),
    );
    await page.addInitScript(() => sessionStorage.setItem('redaktion-state', 'zustand-beispiel-1234567890'));
    await page.goto('/redaktion?code=code-beispiel&state=zustand-beispiel-1234567890');
    await expectTitles(page, startTitles);
    await expect(page).toHaveURL('/redaktion');
    await expect(page.getByRole('main')).toContainText('anna-beispiel');
  });

  test('passt die Rückkehr von GitHub nicht zur eigenen Anmeldung, wird niemand angemeldet', async ({ page }) => {
    let asked = false;
    await page.route('**/redaktion/token', (route) => {
      asked = true;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ token: 'token-anna' }) });
    });
    await page.addInitScript(() => sessionStorage.setItem('redaktion-state', 'zustand-beispiel-1234567890'));
    await page.goto('/redaktion?code=code-beispiel&state=fremder-zustand');
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeVisible();
    await expect(page.getByRole('main')).toContainText('Die Anmeldung hat nicht geklappt.');
    expect(asked).toBe(false);
  });
});

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('/redaktion sagt: „Der Bearbeitungsbereich braucht JavaScript.“ (S19)', async ({ page }) => {
    await page.goto('/redaktion');
    await expect(page.getByRole('main')).toContainText('Der Bearbeitungsbereich braucht JavaScript.');
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeHidden();
  });
});

test.describe('angemeldet', () => {
  test('Anna sieht alle Abschnitte in der aktuellen Reihenfolge mit Überschrift und Text (S2)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await expectTitles(page, startTitles);
    await expect(textField(card(page, 0))).toHaveValue(/^Wir sind eine Freundesgruppe/);
    await expect(textField(card(page, 2))).toHaveValue(/\[Zum Pisten-Bingo\]\(https:\/\/bingo\.scpisteundprosecco\.de\)/);
  });

  test('Carla ohne Freischaltung sieht eine Meldung und keine Texte (S9)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-carla');
    await expect(page.getByRole('main')).toContainText('Dein GitHub-Konto „carla-beispiel“ hat keinen Zugriff');
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Speichern' })).toHaveCount(0);
    expect(fake.requests.filter((request) => !request.startsWith('GET'))).toEqual([]);
  });

  test('Anna legt „Nächste Fahrt 2028“ mit Aufzählung, Link und fettem Datum an zweiter Stelle an (S4)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await expectTitles(page, startTitles);
    await page.getByRole('button', { name: 'Neuer Abschnitt' }).click();
    const added = card(page, 2);
    await titleField(added).fill('Nächste Fahrt 2028');
    const text = textField(added);
    await text.fill('14.02.2028');
    await text.selectText();
    await added.getByRole('button', { name: 'Fett' }).click();
    await text.press('End');
    await text.pressSequentially('\nBus ab Köln');
    await added.getByRole('button', { name: 'Aufzählung' }).click();
    await text.press('End');
    await text.pressSequentially('\n\n');
    await added.getByRole('button', { name: 'Link' }).click();
    await expect(text).toHaveValue('**14.02.2028**\n- Bus ab Köln\n\n[Linktext](https://)');
    await text.fill('**14.02.2028**\n\n- Bus ab Köln\n\n[Infos](https://example.org/fahrt)');
    await added.getByRole('button', { name: 'Nach oben' }).click();
    await expectTitles(page, ['Über uns', 'Nächste Fahrt 2028', 'Gründungsfahrt 2027: Zillertal', 'Pisten-Bingo']);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    const file = savedFiles(fake)['src/content/sections/naechste-fahrt-2028.md'];
    expect(file).toContain('title: Nächste Fahrt 2028');
    expect(file).toContain('position: 20');
    expect(file).toContain('**14.02.2028**\n\n- Bus ab Köln\n\n[Infos](https://example.org/fahrt)');
    expect(savedFiles(fake)['src/content/sections/gruendungsfahrt.md']).toContain('position: 30');
  });

  test('Anna verschiebt „Gründungsfahrt“ vor „Über uns“ (S5)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await card(page, 1).getByRole('button', { name: 'Nach oben' }).click();
    await expectTitles(page, ['Gründungsfahrt 2027: Zillertal', 'Über uns', 'Pisten-Bingo']);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(savedFiles(fake)['src/content/sections/gruendungsfahrt.md']).toContain('position: 10');
    expect(savedFiles(fake)['src/content/sections/ueber-uns.md']).toContain('position: 20');
  });

  test('Anna löscht „Gründungsfahrt“ (S6) und auch alle anderen bis auf Pisten-Bingo (S16)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await card(page, 1).getByRole('button', { name: 'Löschen' }).click();
    await expectTitles(page, ['Über uns', 'Pisten-Bingo']);
    await card(page, 0).getByRole('button', { name: 'Löschen' }).click();
    await expectTitles(page, ['Pisten-Bingo']);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(Object.keys(savedFiles(fake)).filter((path) => path.startsWith('src/content/sections/'))).toEqual([
      'src/content/sections/bingo.md',
    ]);
  });

  test('Anna ändert den Text von „Pisten-Bingo“; er bleibt der letzte Abschnitt (S7)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await textField(card(page, 2)).fill('Neuer Bingo-Text.\n\n[Zum Pisten-Bingo](https://bingo.scpisteundprosecco.de)');
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(savedFiles(fake)['src/content/sections/bingo.md']).toContain('Neuer Bingo-Text.');
    await expectTitles(page, startTitles);
  });

  test('„Pisten-Bingo“ hat keinen Knopf zum Löschen und keinen zum Verschieben (S10)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const bingo = card(page, 2);
    await expect(titleField(bingo)).toHaveValue('Pisten-Bingo');
    for (const name of ['Löschen', 'Nach oben', 'Nach unten']) await expect(bingo.getByRole('button', { name })).toHaveCount(0);
    await expect(bingo).toContainText('Steht immer als letzter Abschnitt.');
    // Der Abschnitt davor kann nicht hinter Pisten-Bingo rutschen.
    await expect(card(page, 1).getByRole('button', { name: 'Nach unten' })).toBeDisabled();
  });

  test('Impressum und Datenschutz kommen im Bearbeitungsbereich nicht vor (S11)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await expectTitles(page, startTitles);
    await expect(page.getByRole('main')).not.toContainText('Impressum');
    await expect(page.getByRole('main')).not.toContainText('Datenschutz');
  });

  test('Bilder lassen sich nicht einfügen: es gibt nur Fett, Kursiv, Link und Aufzählung', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const tools = card(page, 0).getByRole('toolbar');
    await expect(tools.getByRole('button')).toHaveText(['Fett', 'Kursiv', 'Link', 'Aufzählung']);
  });

  test('Kursiv setzt Unterstriche um die Auswahl', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    await textField(first).fill('Spaß');
    await textField(first).selectText();
    await first.getByRole('button', { name: 'Kursiv' }).click();
    await expect(textField(first)).toHaveValue('_Spaß_');
  });

  test('Nur mit Überschrift lässt sich nicht speichern; am leeren Feld steht „Bitte ausfüllen“ (S13)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await page.getByRole('button', { name: 'Neuer Abschnitt' }).click();
    const added = card(page, 2);
    await titleField(added).fill('Nur Überschrift');
    await save(page);
    await expect(textField(added)).toHaveAttribute('aria-invalid', 'true');
    await expect(textField(added)).toHaveAccessibleDescription('Bitte ausfüllen');
    await expect(textField(added)).toBeFocused();
    await expect(titleField(added)).not.toHaveAttribute('aria-invalid', 'true');
    expect(fake.openPulls()).toEqual([]);
    await textField(added).fill('Jetzt mit Text.');
    await expect(textField(added)).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('Speichert Dirk nach Anna auf dem alten Stand, bekommt er einen Hinweis und muss neu laden (S15)', async ({ browser }) => {
    const fake = createFakeGitHub(repoFiles());
    const anna = await (await browser.newContext()).newPage();
    const dirk = await (await browser.newContext()).newPage();
    await openAs(anna, fake, 'token-anna');
    await openAs(dirk, fake, 'token-dirk');
    await expectTitles(anna, startTitles);
    await expectTitles(dirk, startTitles);
    await textField(card(anna, 0)).fill('Annas Text.');
    await save(anna);
    await expect(anna.getByRole('status')).toContainText('Gespeichert');
    await textField(card(dirk, 0)).fill('Dirks Text.');
    await save(dirk);
    await expect(dirk.getByRole('alert')).toContainText('Jemand hat inzwischen gespeichert.');
    expect(savedFiles(fake)['src/content/sections/ueber-uns.md']).toContain('Annas Text.');
    await dirk.getByRole('button', { name: 'Neu laden' }).click();
    await expect(textField(card(dirk, 0))).toHaveValue('Annas Text.');
    await expect(dirk.getByRole('main')).toContainText('noch nicht online');
  });

  test('Programmcode im Text bleibt Text und wird nicht ausgeführt (S18)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    let dialogs = 0;
    page.on('dialog', async (dialog) => {
      dialogs += 1;
      await dialog.dismiss();
    });
    await openAs(page, fake, 'token-anna');
    const code = '<script>alert("x")</script><img src=x onerror=alert(1)>';
    await titleField(card(page, 0)).fill(code);
    await textField(card(page, 0)).fill(code);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    await page.reload();
    await expect(textField(card(page, 0))).toHaveValue(code);
    await expect(titleField(card(page, 0))).toHaveValue(code);
    expect(dialogs).toBe(0);
  });

  test('Ist die Anmeldung beim Speichern abgelaufen, sagt die Seite das, und die Texte bleiben stehen (Prüfung, Befund 2)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await textField(card(page, 0)).fill('Annas wichtiger Text.');
    fake.expireToken('token-anna');
    await save(page);
    await expect(page.getByRole('status')).toContainText('Die Anmeldung ist abgelaufen.');
    await expect(textField(card(page, 0))).toHaveValue('Annas wichtiger Text.');
    // Abmelden fragt nach, solange etwas nicht gespeichert ist; „Abbrechen“ lässt alles stehen.
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(textField(card(page, 0))).toHaveValue('Annas wichtiger Text.');
    expect(fake.openPulls()).toEqual([]);
  });

  test('Abmelden vergisst die Anmeldung im Browser', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await expectTitles(page, startTitles);
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('redaktion-token'))).toBeNull();
  });
});

test('Die Datenschutzerklärung erklärt den Bearbeitungsbereich (NFA-03, Frage 8 der Klärung)', async ({ page }) => {
  await page.goto('/datenschutz');
  const site = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Vereinsseite' }) });
  for (const text of ['Bearbeitungsbereich', '/redaktion', 'GitHub', 'Tab']) await expect(site).toContainText(text);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('sehr lange Wörter und Adressen ragen im Bearbeitungsbereich nicht über den Rand (S17)', async ({ page }) => {
      const fake = createFakeGitHub(repoFiles());
      await openAs(page, fake, 'token-anna');
      const longWord = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen'.repeat(3);
      await titleField(card(page, 0)).fill(longWord);
      await textField(card(page, 0)).fill(`https://example.org/${'sehr-lange-adresse-'.repeat(10)} ${longWord}`);
      await page.getByRole('button', { name: 'Neuer Abschnitt' }).click();
      await save(page);
      await expect(page.getByText('Bitte ausfüllen').first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
