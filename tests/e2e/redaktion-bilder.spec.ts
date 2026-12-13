// Rauchtests zum Einfügen und Entfernen von Bildern in /redaktion (Issue #33, Teil B von #25) mit WebKit in
// iPhone-Größe. Szenarien aus #25, Kommentar „Szenarien (05.12.2026)“: S1–S8, S12, S15; S14 prüft
// tests/unit/redaktion-bilder.test.ts. GitHub ist nachgebaut (tests/support/fake-github.ts). Alle Bilder sind selbst
// erzeugte Farbflächen mit erfundenen Kameradaten (tests/support/test-images.ts), keine Fotos.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { card, deleteSection, openAs, repoFiles, save, textField } from '../support/redaktion-page.ts';
import { sectionFile, testPng } from '../support/site-copy.ts';
import { hasCameraData, imageSize, jpegWithExif, pngWithExif } from '../support/test-images.ts';

const dir = 'src/content/sections';
const CONFIRM = 'Auf diesem Bild ist keine Person zu erkennen.';
const UNUSABLE = 'Dieses Bild lässt sich nicht verwenden. Erlaubt sind Fotos im Format JPEG, PNG oder HEIC bis 20 MB.';

/** Ein JPEG-Foto (Farbverlauf) in der angegebenen Größe, im Browser erzeugt, mit erfundenen Kameradaten. */
async function jpegPhoto(page: Page, width: number, height: number): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('kein Canvas');
      const gradient = context.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, '#5a7fa8');
      gradient.addColorStop(1, '#e8eef4');
      context.fillStyle = gradient;
      context.fillRect(0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.8);
    },
    [width, height],
  );
  return jpegWithExif(Buffer.from(dataUrl.split(',')[1], 'base64'));
}

const imagePanel = (item: Locator) => item.getByRole('group', { name: 'Bild einfügen' });

interface Upload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** Setzt die Schreibmarke im Text des Abschnitts hinter `after` (oder ans Ende) und öffnet „Bild“. */
async function openImagePanel(item: Locator, after?: string) {
  const field = textField(item);
  await field.evaluate((element, marker) => {
    const textarea = element as HTMLTextAreaElement;
    const at = marker === undefined ? textarea.value.length : textarea.value.indexOf(marker) + marker.length;
    textarea.focus();
    textarea.setSelectionRange(at, at);
  }, after);
  await item.getByRole('button', { name: 'Bild', exact: true }).click();
}

/** Wählt im offenen Bereich „Bild einfügen“ eine Datei, eine Beschreibung und auf Wunsch das Häkchen. */
async function chooseImage(item: Locator, upload: Upload, options: { description?: string; confirm?: boolean } = {}) {
  const panel = imagePanel(item);
  await panel.getByLabel('Foto').setInputFiles(upload);
  if (options.description) await panel.getByLabel('Beschreibung (freiwillig)').fill(options.description);
  if (options.confirm !== false) await panel.getByLabel(CONFIRM).check();
}

const insert = (item: Locator) => imagePanel(item).getByRole('button', { name: 'Einfügen' }).click();

/**
 * Tippt auf „Einfügen“ und wartet, bis das Foto im Text steht: Es wird erst noch im Browser verkleinert, und wer
 * vorher speichert, speichert ohne Bild (#45). Für Fälle, in denen nichts eingefügt werden soll, gilt `insert`.
 */
async function insertPhoto(item: Locator) {
  const before = (await imageNamesIn(textField(item))).length;
  await insert(item);
  await expect.poll(async () => (await imageNamesIn(textField(item))).length).toBe(before + 1);
}

/** Die Namen der Bilder im Text eines Feldes, in der Reihenfolge im Text. */
async function imageNamesIn(field: Locator) {
  return [...(await field.inputValue()).matchAll(/\]\(bilder\/([^)]+)\)/g)].map((match) => match[1]);
}

const pullBranch = (fake: FakeGitHub) => fake.openPulls()[0]?.head.ref ?? 'kein-pull-request';

/** Die gespeicherte Bilddatei im offenen Vorschlag. */
function savedImage(fake: FakeGitHub, name: string) {
  const bytes = fake.imageOn(pullBranch(fake), `${dir}/bilder/${name}`);
  if (!bytes) throw new Error(`Bild ${name} fehlt im Vorschlag`);
  return bytes;
}

/** Abschnitt „Bergtour“ mit drei Bildern an zweiter Stelle (Position 15), dazu die erfundenen Abschnitte. */
const withTour = () => ({
  ...repoFiles(),
  [`${dir}/bergtour.md`]: sectionFile(
    'Bergtour',
    15,
    'Los geht es.\n\n![Gipfel](bilder/gipfel.png)\n\nOben.\n\n![](bilder/huette.png)\n\n![Tal](bilder/tal.png)',
  ),
  [`${dir}/bilder/gipfel.png`]: testPng(40, 30),
  [`${dir}/bilder/huette.png`]: testPng(40, 30),
  [`${dir}/bilder/tal.png`]: testPng(40, 30),
});

test.describe('Bilder einfügen', () => {
  test('Anna fügt hinter dem ersten Absatz ein Bergpanorama mit Beschreibung ein und speichert (S1)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const tour = card(page, 1);
    const field = textField(tour);
    const firstParagraph = (await field.inputValue()).split('\n\n')[0];
    await openImagePanel(tour, firstParagraph);
    await chooseImage(tour, { name: 'panorama.jpg', mimeType: 'image/jpeg', buffer: await jpegPhoto(page, 3000, 2000) }, { description: 'Bergpanorama' });
    await insertPhoto(tour);
    await expect(imagePanel(tour)).toHaveCount(0);
    const [name] = await imageNamesIn(field);
    expect(name).toMatch(/^bild-[0-9-]+-[a-z0-9]{4}\.jpg$/);
    expect((await field.inputValue()).startsWith(`${firstParagraph}\n\n![Bergpanorama](bilder/${name})\n\n`)).toBe(true);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(fake.filesOn(pullBranch(fake))[`${dir}/testfahrt.md`]).toContain(`![Bergpanorama](bilder/${name})`);
    const image = savedImage(fake, name);
    expect(imageSize(image)).toEqual({ width: 1600, height: 1067, type: 'jpeg' });
    expect(hasCameraData(image)).toBe(false);
  });

  test('Anna fügt ein Bild ohne Beschreibung ein; Speichern geht (S2)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    await openImagePanel(first);
    await chooseImage(first, { name: 'berg.png', mimeType: 'image/png', buffer: testPng(1200, 800) });
    await insertPhoto(first);
    await expect(textField(first)).toHaveValue(/\n\n!\[\]\(bilder\/bild-[^)]+\.png\)$/);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    const [name] = await imageNamesIn(textField(card(page, 0)));
    expect(imageSize(savedImage(fake, name))).toEqual({ width: 1200, height: 800, type: 'png' });
  });

  test('ein iPhone-Foto (HEIC) wird verkleinert und ohne Aufnahmeort und Kameradaten gespeichert (S3)', async ({ page }) => {
    // WebKit unter Linux kann echtes HEIC nicht lesen; die Datei ist darum ein JPEG mit Namen und Art eines
    // iPhone-Fotos. So prüft der Test den Weg einer HEIC-Datei; das Lesen echter HEIC-Dateien nur ein iPhone.
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    await openImagePanel(first);
    await chooseImage(first, { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: await jpegPhoto(page, 4032, 3024) });
    await insertPhoto(first);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    const [name] = await imageNamesIn(textField(card(page, 0)));
    expect(name).toMatch(/\.jpg$/);
    const image = savedImage(fake, name);
    expect(imageSize(image)).toEqual({ width: 1600, height: 1200, type: 'jpeg' });
    expect(hasCameraData(image)).toBe(false);
  });

  test('ein kleines Bild (800 Pixel breit) wird nicht vergrößert; Kameradaten sind auch bei PNG weg (S12)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    await openImagePanel(first);
    await chooseImage(first, { name: 'skizze.png', mimeType: 'image/png', buffer: pngWithExif(800, 500) });
    await insertPhoto(first);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    const [name] = await imageNamesIn(textField(card(page, 0)));
    const image = savedImage(fake, name);
    expect(imageSize(image)).toEqual({ width: 800, height: 500, type: 'png' });
    expect(hasCameraData(image)).toBe(false);
  });

  test('ohne Häkchen wird das Bild nicht eingefügt; am Häkchen steht „Bitte bestätigen“ (S6)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    const before = await textField(first).inputValue();
    await openImagePanel(first);
    await chooseImage(first, { name: 'berg.png', mimeType: 'image/png', buffer: testPng(400, 300) }, { confirm: false });
    await insert(first);
    const checkbox = imagePanel(first).getByLabel(CONFIRM);
    await expect(checkbox).toHaveAccessibleDescription('Bitte bestätigen');
    await expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    await expect(imagePanel(first).getByText('Bitte bestätigen')).toBeVisible();
    await expect(textField(first)).toHaveValue(before);
    await checkbox.check();
    await insertPhoto(first);
    expect(await imageNamesIn(textField(first))).toHaveLength(1);
  });

  // #45, Punkt 4: Der Hinweis ohne gewähltes Foto hatte keinen Test.
  test('ohne gewähltes Foto steht „Bitte ein Foto wählen.“ und nichts wird eingefügt', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    const before = await textField(first).inputValue();
    await openImagePanel(first);
    await imagePanel(first).getByLabel(CONFIRM).check();
    await insert(first);
    await expect(imagePanel(first).getByRole('alert')).toHaveText('Bitte ein Foto wählen.');
    await expect(textField(first)).toHaveValue(before);
  });

  for (const [what, upload] of [
    ['ein Video', { name: 'abfahrt.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2000, 1) }],
    ['ein PDF', { name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') }],
    ['ein Foto über 20 MB', { name: 'riesig.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(20 * 1024 * 1024 + 1, 0xff) }],
    ['eine Datei, die der Browser nicht lesen kann', { name: 'kaputt.heic', mimeType: 'image/heic', buffer: Buffer.from('kein Bild') }],
  ] as const) {
    test(`${what} wird nicht eingefügt; der Hinweis nennt die erlaubten Fotos (S8)`, async ({ page }) => {
      const fake = createFakeGitHub(repoFiles());
      await openAs(page, fake, 'token-anna');
      const first = card(page, 0);
      const before = await textField(first).inputValue();
      await openImagePanel(first);
      await chooseImage(first, { ...upload, buffer: Buffer.from(upload.buffer) });
      await expect(imagePanel(first).getByRole('alert')).toHaveText(UNUSABLE);
      await insert(first);
      await expect(textField(first)).toHaveValue(before);
      await expect(imagePanel(first).getByRole('alert')).toHaveText(UNUSABLE);
    });
  }

  test('beim vierten Bild in einem Abschnitt steht „Höchstens 3 Bilder je Abschnitt.“; Speichern geht nicht (S7)', async ({ page }) => {
    const fake = createFakeGitHub(withTour());
    await openAs(page, fake, 'token-anna');
    const tour = card(page, 1);
    await expect(textField(tour)).toHaveValue(/^Los geht es\./);
    await openImagePanel(tour);
    await expect(tour.getByRole('alert')).toHaveText('Höchstens 3 Bilder je Abschnitt.');
    await expect(imagePanel(tour)).toHaveCount(0);
    // Auch von Hand geschrieben zählt das vierte Bild.
    await textField(tour).fill(`${await textField(tour).inputValue()}\n\n![](bilder/viertes.png)`);
    await save(page);
    await expect(textField(tour)).toHaveAccessibleDescription('Höchstens 3 Bilder je Abschnitt.');
    await expect(page.getByRole('status')).toHaveText('Höchstens 3 Bilder je Abschnitt.');
    expect(fake.openPulls()).toEqual([]);
  });

  test('ein kopiertes Bild ohne Datei hält das Speichern mit einem Hinweis auf (Prüfung, Befund 1)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    await textField(first).fill(`${await textField(first).inputValue()}\n\n![Berg](bilder/bild-20261206-102030-k3x9.jpg)`);
    await save(page);
    const hint = 'Ein Bild in diesem Text fehlt. Bitte die Zeile mit dem Bild löschen und das Foto mit „Bild“ neu einfügen.';
    await expect(textField(first)).toHaveAccessibleDescription(hint);
    await expect(page.getByRole('status')).toHaveText(hint);
    expect(fake.openPulls()).toEqual([]);
  });

  // #41, S5: Das nachgebaute GitHub hat auch die Bilder der Abschnitte; ein schon gespeichertes Foto hält nichts auf.
  test('Erika ändert einen Abschnitt, in dem schon ein Foto steht, und speichert; das Foto bleibt (#41, S5)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-erika');
    const trip = card(page, 1);
    expect(await imageNamesIn(textField(trip))).toEqual(['testtal.png']);
    await textField(trip).fill(`${await textField(trip).inputValue()}\n\nNoch ein Satz von Erika.`);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(fake.filesOn(pullBranch(fake))[`${dir}/testfahrt.md`]).toContain('](bilder/testtal.png)');
    expect(fake.imageOn(pullBranch(fake), `${dir}/bilder/testtal.png`)).toBeDefined();
  });

  test('Anna nimmt ein Bild aus dem Text und speichert: die Datei ist gelöscht (S4)', async ({ page }) => {
    const fake = createFakeGitHub(withTour());
    await openAs(page, fake, 'token-anna');
    const tour = card(page, 1);
    await textField(tour).fill((await textField(tour).inputValue()).replace('![Gipfel](bilder/gipfel.png)\n\n', ''));
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(fake.imageOn(pullBranch(fake), `${dir}/bilder/gipfel.png`)).toBeUndefined();
    expect(fake.imageOn(pullBranch(fake), `${dir}/bilder/huette.png`)).toBeDefined();
  });

  test('Anna löscht einen Abschnitt mit Bildern: alle seine Bilddateien sind mit gelöscht (S5)', async ({ page }) => {
    const fake = createFakeGitHub(withTour());
    await openAs(page, fake, 'token-anna');
    await deleteSection(card(page, 1));
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    const files = Object.keys(fake.filesOn(pullBranch(fake)));
    // Übrig bleibt nur das Bild eines anderen Abschnitts (aus den erfundenen Abschnitten, #41).
    expect(files.filter((path) => path.includes('/bilder/') || path.endsWith('bergtour.md'))).toEqual([`${dir}/bilder/testtal.png`]);
  });

  test('bricht beim Speichern mit Bild das Netz ab, ist nichts halb gespeichert; danach klappt es (S15)', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    await openImagePanel(first);
    await chooseImage(first, { name: 'berg.png', mimeType: 'image/png', buffer: testPng(400, 300) });
    await insertPhoto(first);
    // Seit #43 speichert das Programm bei Cloudflare; die Verbindung zu GitHub reißt dort mitten im Speichern ab.
    fake.setBeforeRequest((request) => {
      if (request.startsWith('POST') && request.endsWith('/git/refs')) throw new Error('Verbindung abgebrochen');
    });
    await save(page);
    await expect(page.getByRole('status')).toContainText('Speichern hat nicht geklappt');
    expect(fake.openPulls()).toEqual([]);
    expect(fake.branches()).toEqual(['main']);
    const [name] = await imageNamesIn(textField(first));
    fake.setBeforeRequest(undefined);
    await save(page);
    await expect(page.getByRole('status')).toContainText('Gespeichert');
    expect(imageSize(savedImage(fake, name))).toEqual({ width: 400, height: 300, type: 'png' });
    expect(fake.filesOn(pullBranch(fake))[`${dir}/willkommen.md`]).toContain(`](bilder/${name})`);
  });

  test('„Abbrechen“ schließt „Bild einfügen“, ohne etwas einzufügen', async ({ page }) => {
    const fake = createFakeGitHub(repoFiles());
    await openAs(page, fake, 'token-anna');
    const first = card(page, 0);
    const before = await textField(first).inputValue();
    await openImagePanel(first);
    await chooseImage(first, { name: 'berg.png', mimeType: 'image/png', buffer: testPng(400, 300) });
    await imagePanel(first).getByRole('button', { name: 'Abbrechen' }).click();
    await expect(imagePanel(first)).toHaveCount(0);
    await expect(textField(first)).toHaveValue(before);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`iPhone SE, ${scheme === 'light' ? 'hell' : 'dunkel'}`, () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: scheme });

    test('„Bild einfügen“ mit Hinweisen ragt nicht über den Rand', async ({ page }) => {
      const fake = createFakeGitHub(repoFiles());
      await openAs(page, fake, 'token-anna');
      const first = card(page, 0);
      await openImagePanel(first);
      await chooseImage(first, { name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') }, { confirm: false });
      await insert(first);
      await expect(imagePanel(first).getByText('Bitte bestätigen')).toBeVisible();
      await expect(imagePanel(first).getByRole('alert')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
