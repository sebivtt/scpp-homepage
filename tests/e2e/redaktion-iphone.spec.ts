// Rauchtests: /redaktion auf dem iPhone bequem und ohne Versehen bedienen (NFA-02, Issue #46) mit WebKit in
// iPhone-Größe. Szenarien S1–S6 aus #46, Kommentar „Szenarien (07.12.2026)“. Statt „Gründungsfahrt“ und „Über uns“
// stehen die erfundenen Abschnitte „Testfahrt 2099“ und „Willkommen“ (#41); GitHub ist nachgebaut.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createFakeGitHub } from '../support/fake-github.ts';
import { card, cards, deleteSection, expectTitles, openAs, repoFiles, save, startTitles, textField, titleField } from '../support/redaktion-page.ts';
import { testPng } from '../support/site-copy.ts';

const CONFIRM = 'Auf diesem Bild ist keine Person zu erkennen.';
const UNUSABLE = 'Dieses Bild lässt sich nicht verwenden. Erlaubt sind Fotos im Format JPEG, PNG oder HEIC bis 20 MB.';
const PREPARING = 'Foto wird vorbereitet …';
const MIN = 44;

const imagePanel = (item: Locator) => item.getByRole('group', { name: 'Bild einfügen' });
const saveButton = (page: Page) => page.getByRole('button', { name: 'Speichern' });

async function box(element: Locator) {
  const found = await element.boundingBox();
  if (!found) throw new Error('Element ist nicht zu sehen');
  return found;
}

/** Abstand zwischen zwei Flächen in Pixeln; 0, wenn sie sich berühren oder überlappen. */
function distance(a: { x: number; y: number; width: number; height: number }, b: typeof a) {
  const dx = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
  const dy = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(dx, dy);
}

/** Hält das Vorbereiten von Fotos an, bis `release` aufgerufen wird; so lässt sich ein langsames iPhone nachstellen. */
async function holdPhotos(page: Page) {
  await page.evaluate(() => {
    const original = HTMLImageElement.prototype.decode;
    const gate = new Promise<void>((resolve) => {
      (window as unknown as { releasePhotos: () => void }).releasePhotos = resolve;
    });
    HTMLImageElement.prototype.decode = async function decode(this: HTMLImageElement) {
      await gate;
      return original.call(this);
    };
  });
  return () => page.evaluate(() => (window as unknown as { releasePhotos: () => void }).releasePhotos());
}

/** Öffnet „Bild“ im Abschnitt, wählt das Foto und setzt das Häkchen. */
async function choosePhoto(item: Locator, upload: { name: string; mimeType: string; buffer: Buffer }) {
  await item.getByRole('button', { name: 'Bild', exact: true }).click();
  const panel = imagePanel(item);
  await panel.getByLabel('Foto').setInputFiles(upload);
  await panel.getByLabel(CONFIRM).check();
}

test.describe('Knöpfe und Häkchen', () => {
  test('alle Knöpfe und Häkchen sind mindestens 44 Pixel groß, mit Abstand dazwischen; „Nach unten“ trifft (S1)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    await expectTitles(page, startTitles);
    // „Bild“ öffnen, damit auch „Einfügen“, „Abbrechen“ und das Häkchen zu sehen sind.
    await card(page, 0).getByRole('button', { name: 'Bild', exact: true }).click();
    const main = page.getByRole('main');
    const buttons = await main.getByRole('button').all();
    expect(buttons.length).toBeGreaterThan(10);
    for (const button of buttons) {
      const { height, width } = await box(button);
      expect(height, `Höhe von „${await button.textContent()}“`).toBeGreaterThanOrEqual(MIN);
      expect(width, `Breite von „${await button.textContent()}“`).toBeGreaterThanOrEqual(MIN);
    }
    const checkboxes = await main.getByRole('checkbox').all();
    expect(checkboxes).toHaveLength(2);
    for (const checkbox of checkboxes) {
      const { height, width } = await box(checkbox);
      expect(Math.min(height, width), 'Häkchen').toBeGreaterThanOrEqual(MIN);
    }
    // Benachbarte Knöpfe einer Zeile oder Leiste berühren sich nicht.
    for (const group of await main.locator('.toolbar, .actions').all()) {
      const boxes = await Promise.all((await group.getByRole('button').all()).map(box));
      for (const [index, current] of boxes.entries()) {
        for (const other of boxes.slice(index + 1)) expect(distance(current, other)).toBeGreaterThanOrEqual(8);
      }
    }
    const trip = card(page, 1);
    const down = await box(trip.getByRole('button', { name: 'Nach unten' }));
    const remove = await box(trip.getByRole('button', { name: 'Löschen' }));
    expect(distance(down, remove), 'Abstand zwischen „Nach unten“ und „Löschen“').toBeGreaterThanOrEqual(24);
    // Erika tippt bei der ersten Stelle auf „Nach unten“: Sie trifft, nichts wird gelöscht.
    await card(page, 0).getByRole('button', { name: 'Nach unten' }).tap();
    await expectTitles(page, [startTitles[1], startTitles[0], startTitles[2]]);
  });

  test('„Anmelden mit GitHub“ ist mindestens 44 Pixel hoch (S1)', async ({ page }) => {
    await page.goto('/redaktion');
    const { height } = await box(page.getByRole('link', { name: 'Anmelden mit GitHub' }));
    expect(height).toBeGreaterThanOrEqual(MIN);
  });

  test('auf dem schmalsten iPhone (320 Pixel) ragt nichts über den Rand (S1)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    await card(page, 0).getByRole('button', { name: 'Bild', exact: true }).click();
    await expect(imagePanel(card(page, 0))).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

// Anmerkung von Sebastian aus der Vorschau (12.12.2026): Knöpfe nicht untereinander, auf dem Handy Symbole.
for (const width of [390, 320]) {
  test(`auf dem iPhone (${width} Pixel) stehen Leiste und Verschieben/Löschen je in einer Zeile, mit Symbolen (Vorschau)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    await expectTitles(page, startTitles);
    const trip = card(page, 1);
    for (const row of [trip.getByRole('toolbar', { name: 'Gestaltung' }), trip.locator('.actions')]) {
      const tops = await Promise.all((await row.getByRole('button').all()).map(async (button) => Math.round((await box(button)).y)));
      expect(tops.length).toBeGreaterThanOrEqual(3);
      expect(new Set(tops).size, 'alle Knöpfe in einer Zeile').toBe(1);
    }
    // Statt der Wörter steht ein Symbol; vorgelesen wird weiter das Wort.
    const bold = trip.getByRole('button', { name: 'Fett' });
    await expect(bold).toHaveText('F', { useInnerText: true });
    await expect(trip.getByRole('button', { name: 'Nach oben' })).toBeVisible();
    await expect(trip.getByRole('button', { name: 'Löschen' })).toHaveText('Löschen', { useInnerText: true });
  });
}

test('am Rechner stehen auf den Knöpfen weiter die Wörter (Vorschau)', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-erika');
  const trip = card(page, 1);
  for (const name of ['Fett', 'Kursiv', 'Link', 'Aufzählung', 'Bild', 'Nach oben', 'Nach unten', 'Löschen']) {
    await expect(trip.getByRole('button', { name, exact: true })).toHaveText(name, { useInnerText: true });
  }
});

test.describe('Rückfrage vor dem Löschen', () => {
  test('Erika trifft „Löschen“ aus Versehen und tippt „Abbrechen“: Abschnitt und ihre Änderung bleiben (S2)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    await textField(card(page, 0)).fill('Erikas neuer Text.');
    let asked = '';
    page.once('dialog', (dialog) => {
      asked = dialog.message();
      void dialog.dismiss();
    });
    await card(page, 1).getByRole('button', { name: 'Löschen' }).click();
    await expect.poll(() => asked).toBe(`„${startTitles[1]}“ löschen? Endgültig wird das erst beim Speichern.`);
    await expectTitles(page, startTitles);
    await expect(textField(card(page, 0))).toHaveValue('Erikas neuer Text.');
  });

  test('Erika tippt „OK“: der Abschnitt verschwindet, endgültig erst beim Speichern (S3)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    let asked = '';
    page.once('dialog', (dialog) => {
      asked = dialog.message();
      void dialog.accept();
    });
    await card(page, 1).getByRole('button', { name: 'Löschen' }).click();
    await expectTitles(page, [startTitles[0], startTitles[2]]);
    expect(asked).toContain('löschen?');
    expect(fake.openPulls()).toEqual([]);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(Object.keys(fake.filesOn(fake.openPulls()[0].head.ref))).not.toContain('src/content/sections/testfahrt.md');
  });

  test('ein Abschnitt ohne Überschrift: „Diesen Abschnitt löschen? …“ (S6)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    await page.getByRole('button', { name: 'Neuer Abschnitt' }).click();
    const added = cards(page).nth(2);
    await expect(titleField(added)).toHaveValue('');
    let asked = '';
    page.once('dialog', (dialog) => {
      asked = dialog.message();
      void dialog.dismiss();
    });
    await added.getByRole('button', { name: 'Löschen' }).click();
    await expect.poll(() => asked).toBe('Diesen Abschnitt löschen? Endgültig wird das erst beim Speichern.');
    await expect(cards(page)).toHaveCount(4);
    // Nur Leerzeichen zählen auch als keine Überschrift.
    await titleField(added).fill('   ');
    await deleteSection(added);
    await expectTitles(page, startTitles);
  });

});

test.describe('Foto wird vorbereitet', () => {
  test('Ben fügt ein großes Foto ein: Anzeige da, „Speichern“ ausgegraut, bis das Foto im Text steht (S4)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-ben');
    const release = await holdPhotos(page);
    const first = card(page, 0);
    await choosePhoto(first, { name: 'gross.png', mimeType: 'image/png', buffer: testPng(2400, 1600) });
    await expect(imagePanel(first).getByText(PREPARING)).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await imagePanel(first).getByRole('button', { name: 'Einfügen' }).click();
    await expect(imagePanel(first).getByText(PREPARING)).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await release();
    await expect(textField(first)).toHaveValue(/!\[\]\(bilder\/bild-[^)]+\.png\)$/);
    await expect(first.getByText(PREPARING)).toHaveCount(0);
    await expect(saveButton(page)).toBeEnabled();
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
  });

  test('das Foto ist unbrauchbar: Anzeige weg, die bekannte Meldung erscheint, „Speichern“ geht wieder (S5)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-ben');
    const release = await holdPhotos(page);
    const first = card(page, 0);
    await choosePhoto(first, { name: 'kaputt.heic', mimeType: 'image/heic', buffer: Buffer.from('kein Bild') });
    await expect(imagePanel(first).getByText(PREPARING)).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await release();
    await expect(imagePanel(first).getByRole('alert')).toHaveText(UNUSABLE);
    await expect(imagePanel(first).getByText(PREPARING)).toHaveCount(0);
    await expect(saveButton(page)).toBeEnabled();
  });

  // Unabhängige Prüfung, Befund 1: Während das Foto vorbereitet wird, passiert beim Tippen auf „Einfügen“ sichtbar nichts.
  test('zweimal „Einfügen“ während der Vorbereitung: das Foto steht nur einmal im Text (Prüfung, Befund 1)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-ben');
    const release = await holdPhotos(page);
    const first = card(page, 0);
    await choosePhoto(first, { name: 'gross.png', mimeType: 'image/png', buffer: testPng(2400, 1600) });
    const insert = imagePanel(first).getByRole('button', { name: 'Einfügen' });
    await insert.click();
    await insert.click();
    await release();
    await expect(textField(first)).toHaveValue(/!\[\]\(bilder\//);
    await expect(saveButton(page)).toBeEnabled();
    expect((await textField(first).inputValue()).match(/!\[\]\(bilder\//g)).toHaveLength(1);
  });

  test('„Einfügen“, dann „Abbrechen“ während der Vorbereitung: kein Foto im Text (Prüfung, Befund 1)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-ben');
    const release = await holdPhotos(page);
    const first = card(page, 0);
    const before = await textField(first).inputValue();
    await choosePhoto(first, { name: 'gross.png', mimeType: 'image/png', buffer: testPng(2400, 1600) });
    await imagePanel(first).getByRole('button', { name: 'Einfügen' }).click();
    await imagePanel(first).getByRole('button', { name: 'Abbrechen' }).click();
    await release();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
    await expect(textField(first)).toHaveValue(before);
  });

  // Unabhängige Prüfung, Befund 3: Bildschirmleser lesen eine Meldung sicherer vor, wenn ihr Bereich schon vorher da ist.
  test('der Bereich für „Foto wird vorbereitet …“ steht schon vor dem Wählen des Fotos bereit (Prüfung, Befund 3)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-ben');
    const first = card(page, 0);
    await first.getByRole('button', { name: 'Bild', exact: true }).click();
    await expect(imagePanel(first).getByRole('status')).toHaveCount(1);
    await expect(imagePanel(first).getByRole('status')).toHaveText('');
  });

  test('„Abbrechen“ während der Vorbereitung gibt „Speichern“ wieder frei', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-ben');
    await holdPhotos(page);
    const first = card(page, 0);
    await choosePhoto(first, { name: 'gross.png', mimeType: 'image/png', buffer: testPng(2400, 1600) });
    await expect(saveButton(page)).toBeDisabled();
    await imagePanel(first).getByRole('button', { name: 'Abbrechen' }).click();
    await expect(saveButton(page)).toBeEnabled();
  });
});
