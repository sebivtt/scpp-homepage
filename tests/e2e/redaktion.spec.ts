// Rauchtests für den Bearbeitungsbereich /redaktion (SPT-02 Teil B, Issue #23) mit WebKit in iPhone-Größe.
// Szenarien aus #9, Kommentar „Szenarien (05.12.2026)“. GitHub ist nachgebaut (tests/support/fake-github.ts):
// Der Browser fragt das Programm bei Cloudflare (#43), das im Test läuft und das nachgebaute GitHub fragt. Die Anmeldung selbst (Seiten von GitHub)
// lässt sich so nicht zeigen; geprüft wird der Teil davor und danach.
import { expect, test, type Locator } from '@playwright/test';
import { createFakeGitHub } from '../support/fake-github.ts';
import { card, deleteSection, expectTitles, openAs, repoFiles, routeGitHub, save, savedFiles, startTitles, textField, titleField } from '../support/redaktion-page.ts';

/** Setzt die Schreibmarke ans Textende. Die Taste „End“ tut das unter macOS im Textfeld nicht (#72). */
async function cursorToEnd(field: Locator) {
  await field.evaluate((element) => {
    const textarea = element as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  });
}

test.describe('ohne Anmeldung', () => {
  test('Ben sieht nur „Anmelden mit GitHub“ und keine Texte zum Bearbeiten (S8)', async ({ page }) => {
    await page.goto('/redaktion');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bearbeitungsbereich');
    const login = page.getByRole('link', { name: 'Anmelden mit GitHub' });
    await expect(login).toBeVisible();
    await expect(login).toHaveAttribute('href', /^\/redaktion\/anmelden\?state=[\w-]{20,}$/);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Willkommen');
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

  // #49: Kommt statt des Zugangs etwas anderes zurück (z. B. die Fehlerseite eines Zwischenservers mit Status 200),
  // darf die Seite nicht bei „Lade …“ stehen bleiben.
  test('kommt nach der Rückkehr von GitHub kein gültiger Zugang zurück, steht der Hinweis statt „Lade …“', async ({ page }) => {
    await page.route('**/redaktion/token', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Bad Gateway</h1>' }),
    );
    await page.addInitScript(() => sessionStorage.setItem('redaktion-state', 'zustand-beispiel-1234567890'));
    await page.goto('/redaktion?code=code-beispiel&state=zustand-beispiel-1234567890');
    await expect(page.getByRole('main')).toContainText('Die Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.');
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeVisible();
    await expect(page).toHaveURL('/redaktion');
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
    await expect(textField(card(page, 0))).toHaveValue(/^Wir sind ein erfundener Club/);
    await expect(textField(card(page, 2))).toHaveValue(/\[Zum Testspiel\]\(https:\/\/example\.org\/testspiel\)/);
  });

  test('Carla ohne Freischaltung sieht eine Meldung und keine Texte (S9, Wortlaut seit #43)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-carla');
    await expect(page.getByRole('main')).toContainText('Dein GitHub-Konto „carla-beispiel“ ist nicht zum Bearbeiten freigeschaltet.');
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Speichern' })).toHaveCount(0);
    // Seit #43 fragt das Programm GitHub per POST, ob der Zugang aus der Anmeldung stammt; geschrieben wird nichts.
    expect(fake.writes).toEqual([]);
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
    await cursorToEnd(text);
    await text.pressSequentially('\nBus ab Köln');
    await added.getByRole('button', { name: 'Aufzählung' }).click();
    await cursorToEnd(text);
    await text.pressSequentially('\n\n');
    await added.getByRole('button', { name: 'Link' }).click();
    await expect(text).toHaveValue('**14.02.2028**\n- Bus ab Köln\n\n[Linktext](https://)');
    await text.fill('**14.02.2028**\n\n- Bus ab Köln\n\n[Infos](https://example.org/fahrt)');
    await added.getByRole('button', { name: 'Nach oben' }).click();
    await expectTitles(page, ['Willkommen', 'Nächste Fahrt 2028', 'Testfahrt 2099', 'Testspiel']);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    const file = savedFiles(fake)['src/content/sections/naechste-fahrt-2028.md'];
    expect(file).toContain('title: Nächste Fahrt 2028');
    expect(file).toContain('position: 20');
    expect(file).toContain('**14.02.2028**\n\n- Bus ab Köln\n\n[Infos](https://example.org/fahrt)');
    expect(savedFiles(fake)['src/content/sections/testfahrt.md']).toContain('position: 30');
  });

  test('Anna verschiebt „Testfahrt“ vor „Willkommen“ (S5)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await card(page, 1).getByRole('button', { name: 'Nach oben' }).click();
    await expectTitles(page, ['Testfahrt 2099', 'Willkommen', 'Testspiel']);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(savedFiles(fake)['src/content/sections/testfahrt.md']).toContain('position: 10');
    expect(savedFiles(fake)['src/content/sections/willkommen.md']).toContain('position: 20');
  });

  test('Anna löscht „Testfahrt“ (S6) und auch alle anderen bis auf Pisten-Bingo (S16)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await deleteSection(card(page, 1));
    await expectTitles(page, ['Willkommen', 'Testspiel']);
    await deleteSection(card(page, 0));
    await expectTitles(page, ['Testspiel']);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(Object.keys(savedFiles(fake)).filter((path) => path.startsWith('src/content/sections/'))).toEqual([
      'src/content/sections/bingo.md',
    ]);
  });

  test('Anna ändert den Text von „Pisten-Bingo“; er bleibt der letzte Abschnitt (S7)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await textField(card(page, 2)).fill('Neuer Bingo-Text.\n\n[Zum Testspiel](https://example.org/testspiel)');
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(savedFiles(fake)['src/content/sections/bingo.md']).toContain('Neuer Bingo-Text.');
    await expectTitles(page, startTitles);
  });

  test('„Pisten-Bingo“ hat keinen Knopf zum Löschen und keinen zum Verschieben (S10)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const bingo = card(page, 2);
    await expect(titleField(bingo)).toHaveValue('Testspiel');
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

  // Geändert mit #33: Seitdem gibt es den Knopf „Bild“ (vorher: „Bilder lassen sich nicht einfügen“).
  test('Die Knöpfe zur Gestaltung sind Fett, Kursiv, Link, Aufzählung und Bild (#33)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const tools = card(page, 0).getByRole('toolbar');
    // Geändert mit #46 (Vorschau): Auf dem Handy zeigen die Knöpfe Symbole; geprüft wird darum das vorgelesene Wort.
    const names = ['Fett', 'Kursiv', 'Link', 'Aufzählung', 'Bild'];
    await expect(tools.getByRole('button')).toHaveCount(names.length);
    for (const [index, name] of names.entries()) await expect(tools.getByRole('button').nth(index)).toHaveAccessibleName(name);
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

  test('Nur eine Trennlinie als Text zählt wie ein leeres Feld, auch während des Tippens danach (#92, S5)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const field = textField(card(page, 0));
    await field.fill('---');
    await save(page);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Bitte die markierten Felder ausfüllen.')).toBeVisible();
    expect(fake.openPulls()).toEqual([]);
    await field.fill('***');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await field.fill('Treffpunkt am Lift\n\n***');
    await expect(field).not.toHaveAttribute('aria-invalid', 'true');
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
    expect(savedFiles(fake)['src/content/sections/willkommen.md']).toContain('Annas Text.');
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

// #45, Punkt 4: Hinweise im Bearbeitungsbereich, die bis dahin kein Test zeigte.
test.describe('Hinweise beim Laden, Speichern und Verlassen', () => {
  test('ist die Anmeldung schon beim Laden abgelaufen, steht das da und „Anmelden mit GitHub“ erscheint', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    fake.expireToken('token-anna');
    await openAs(page, fake, 'token-anna');
    await expect(page.getByRole('alert')).toHaveText('Die Anmeldung ist abgelaufen. Bitte neu anmelden.');
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('redaktion-token'))).toBeNull();
  });

  test('scheitert das Laden, steht ein Hinweis mit „Neu laden“ da; danach erscheinen die Abschnitte', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    fake.setBeforeRequest(() => {
      throw new Error('Verbindung abgebrochen');
    });
    await openAs(page, fake, 'token-anna');
    await expect(page.getByRole('alert')).toHaveText('Die Abschnitte ließen sich nicht laden. Bitte gleich noch einmal versuchen.');
    await expect(page.getByRole('textbox')).toHaveCount(0);
    fake.setBeforeRequest(undefined);
    await page.getByRole('button', { name: 'Neu laden' }).click();
    await expectTitles(page, startTitles);
  });

  test('„Speichern“ ist ausgegraut, solange gespeichert wird, und geht danach wieder', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/redaktion\/speichern$/, async (route) => {
      await held;
      await route.fallback();
    });
    await textField(card(page, 0)).fill('Annas neuer Text.');
    const button = page.getByRole('button', { name: 'Speichern' });
    await button.click();
    await expect(page.getByRole('status')).toHaveText('Speichere …');
    await expect(button).toBeDisabled();
    release();
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    await expect(button).toBeEnabled();
    expect(fake.openPulls()).toHaveLength(1);
  });

  test('ohne Änderungen lässt sich die Seite ohne Nachfrage verlassen', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await expectTitles(page, startTitles);
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    // `close` wartet nicht, bis die Seite zu ist; erst danach steht fest, ob nachgefragt wurde (unabhängige Prüfung, Befund 1).
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
    expect(dialogs).toEqual([]);
  });

  test('mit ungespeicherten Änderungen fragt der Browser vor dem Verlassen nach', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await textField(card(page, 0)).click();
    await textField(card(page, 0)).pressSequentially('!');
    const dialog = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const asked = await dialog;
    expect(asked.type()).toBe('beforeunload');
    await asked.accept();
  });

  test('Abmelden mit ungespeicherten Änderungen und „OK“: abgemeldet, nichts gespeichert', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    await textField(card(page, 0)).fill('Annas Text, der verworfen wird.');
    let asked = '';
    page.once('dialog', (dialog) => {
      asked = dialog.message();
      void dialog.accept();
    });
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(page.getByRole('link', { name: 'Anmelden mit GitHub' })).toBeVisible();
    expect(asked).toContain('noch nicht gespeichert');
    expect(await page.evaluate(() => sessionStorage.getItem('redaktion-token'))).toBeNull();
    expect(fake.openPulls()).toEqual([]);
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
