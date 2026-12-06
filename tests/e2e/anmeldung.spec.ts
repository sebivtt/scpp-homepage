// Rauchtests zur Anmeldung zur Fahrt (SPT-01, Issue #34, Teil A von #8) mit WebKit in iPhone-Größe.
// Szenarien aus #8, Kommentar „Szenarien (06.12.2026)“: S1, S2, S3, S10–S13, S16–S18 (S4–S9, S14, S15 prüft
// tests/unit/anmeldung.test.ts ohne Browser).
// In den echten Einstellungen ist die Anmeldung geschlossen. Für die offene Anmeldung baut dieser Test eine Kopie der
// Seite mit erfundener Fahrt und schickt jede Anfrage des Browsers durch das Programm von Cloudflare (src/worker.ts),
// das hier im Test läuft. Mails gehen an einen Ersatz für Resend; nichts verlässt den Rechner.
import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createWorker } from '../../src/worker.ts';
import { contrastProblems } from '../support/contrast.ts';
import { anna, confirmationLink, fakeResend, fakeStore } from '../support/registration-fakes.ts';
import { buildCopy, type CopyBuild } from '../support/site-copy.ts';

const ORIGIN = 'http://anmeldung.test';
const OPEN = { open: true, trip: 'Testfahrt 2099', deadline: '2099-12-31' };
const CONTACT = 'kontakt@scpisteundprosecco.de';
const PRIVACY_NOTE = 'Deine Angaben nutzen wir nur, um die Fahrt zu organisieren. Mehr dazu im Datenschutz.';
const ALMOST_DONE = 'Fast geschafft: Bitte bestätige deine Anmeldung über den Link in der Mail, die wir dir geschickt haben.';

let build: CopyBuild;

test.beforeAll(() => {
  test.setTimeout(180_000);
  build = buildCopy({}, { 'src/content/registration.json': JSON.stringify(OPEN) });
  if (build.status !== 0) throw new Error(`Bau der Kopie fehlgeschlagen:\n${build.output}`);
});

test.afterAll(() => build?.remove());

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** Ersatz für die Dateien bei Cloudflare: `/anmeldung` liefert `anmeldung.html`, Unbekanntes die Fehlerseite. */
function assets(dist: string) {
  const file = (relative: string) => {
    const path = join(dist, normalize(decodeURIComponent(relative)));
    return path.startsWith(dist) && existsSync(path) && statSync(path).isFile() ? path : null;
  };
  return {
    fetch: async (request: Request) => {
      const { pathname } = new URL(request.url);
      const relative = pathname.replace(/^\/+/, '');
      const path = pathname === '/' ? file('index.html') : (file(`${relative}.html`) ?? file(relative));
      if (!path) return new Response(readFileSync(join(dist, '404.html')), { status: 404, headers: { 'content-type': types['.html'] } });
      return new Response(readFileSync(path), { headers: { 'content-type': types[extname(path)] ?? 'application/octet-stream' } });
    },
  };
}

/**
 * Schickt jede Anfrage des Browsers an die Test-Adresse durch das Programm von Cloudflare mit der gebauten Kopie.
 * Anfragen an jede andere Adresse werden gesammelt und abgebrochen.
 */
async function serveOpenRegistration(page: Page, now = () => new Date()) {
  const foreign: string[] = [];
  const resend = fakeResend();
  const worker = createWorker({ registration: OPEN, now });
  const env = {
    ASSETS: assets(build.dist),
    REGISTRATION_STORE: fakeStore(),
    RESEND_API_KEY: 're_beispielschluessel',
    REGISTRATION_SECRET: 'geheimnis-nur-fuer-tests-0123456789',
  };
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== ORIGIN) {
      if (url.protocol !== 'data:') foreign.push(url.href);
      return route.abort();
    }
    const original = globalThis.fetch;
    globalThis.fetch = resend.fetch as typeof fetch;
    try {
      const body = request.postDataBuffer();
      const response = await worker.fetch(
        new Request(url, { method: request.method(), headers: await request.allHeaders(), body: body ?? undefined }),
        env as Parameters<typeof worker.fetch>[1],
      );
      return route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: Buffer.from(await response.arrayBuffer()),
      });
    } finally {
      globalThis.fetch = original;
    }
  });
  return { foreign, resend };
}

const form = (page: Page) => page.getByRole('main').locator('form');

async function fillAnna(page: Page, fields: Partial<typeof anna> = {}) {
  const values = { ...anna, ...fields };
  await page.getByLabel('Vorname').fill(values.firstName);
  await page.getByLabel('Nachname').fill(values.lastName);
  await page.getByLabel('Mail-Adresse').fill(values.email);
  await page.getByLabel('Handynummer (freiwillig)').fill(values.phone);
  await page.getByLabel('Nachricht (freiwillig)').fill(values.message);
}

test.describe('offene Anmeldung', () => {
  test('Startseite zeigt „Jetzt anmelden“, der Knopf führt zur Anmeldung mit Fahrt und Anmeldeschluss (S1)', async ({ page }) => {
    await serveOpenRegistration(page);
    await page.goto(`${ORIGIN}/`);
    await page.getByRole('main').getByRole('link', { name: 'Jetzt anmelden' }).click();
    await expect(page).toHaveURL(`${ORIGIN}/anmeldung`);
    await expect(page).toHaveTitle('Anmeldung – Ski Club Piste&Prosecco');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmeldung');
    const main = page.getByRole('main');
    await expect(main).toContainText('Testfahrt 2099');
    await expect(main).toContainText('Anmeldeschluss: 31.12.2099');
  });

  test('Formular mit Pflicht- und freiwilligen Feldern, darunter der Hinweis zum Datenschutz (S1)', async ({ page }) => {
    await serveOpenRegistration(page);
    await page.goto(`${ORIGIN}/anmeldung`);
    for (const label of ['Vorname', 'Nachname', 'Mail-Adresse']) await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    for (const label of ['Handynummer (freiwillig)', 'Nachricht (freiwillig)']) await expect(page.getByLabel(label)).toBeVisible();
    await expect(page.getByLabel('Mail-Adresse')).toHaveAttribute('type', 'email');
    const button = form(page).getByRole('button', { name: 'Anmelden' });
    await expect(button).toBeVisible();
    const note = form(page).getByText(PRIVACY_NOTE);
    await expect(note).toBeVisible();
    await expect(note.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', '/datenschutz');
    expect((await note.boundingBox())!.y).toBeGreaterThan((await button.boundingBox())!.y);
  });

  test('Startseite und Anmeldung laden nichts von fremden Servern und setzen keine Cookies (S11)', async ({ page, context }) => {
    const { foreign } = await serveOpenRegistration(page);
    for (const path of ['/', '/anmeldung']) await page.goto(`${ORIGIN}${path}`, { waitUntil: 'networkidle' });
    expect(foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });

  test('nach dem Anmeldeschluss sind Knopf und Formular von selbst weg (S16)', async ({ page }) => {
    await serveOpenRegistration(page, () => new Date('2100-01-01T00:00:30+01:00'));
    await page.goto(`${ORIGIN}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ski Club Piste&Prosecco');
    await expect(page.getByRole('link', { name: 'Jetzt anmelden' })).toHaveCount(0);
    await page.goto(`${ORIGIN}/anmeldung`);
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist geschlossen.');
    await expect(form(page)).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Testfahrt 2099');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(scheme === 'light' ? 'hell' : 'dunkel', () => {
      test.use({ colorScheme: scheme });

      test('Formular, auch mit Meldungen, erfüllt Kontrast nach WCAG AA und passt in iPhone-Breite', async ({ page }) => {
        await serveOpenRegistration(page);
        await page.goto(`${ORIGIN}/anmeldung`);
        expect(await contrastProblems(page)).toEqual([]);
        await form(page).getByRole('button', { name: 'Anmelden' }).click();
        await expect(page.getByText('Bitte ausfüllen').first()).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    });
  }

  test.describe('ohne JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('anmelden, Mail bekommen, Link klicken: Sebastian bekommt die Anmeldung (S2, S3, S18)', async ({ page }) => {
      const { resend } = await serveOpenRegistration(page);
      await page.goto(`${ORIGIN}/anmeldung`);
      await fillAnna(page);
      await form(page).getByRole('button', { name: 'Anmelden' }).click();
      await expect(page).toHaveURL(`${ORIGIN}/anmeldung/fast-geschafft`);
      await expect(page.getByRole('main')).toContainText(ALMOST_DONE);
      expect(resend.mails.map((mail) => mail.to)).toEqual([[anna.email]]);

      await page.goto(confirmationLink(resend.mails[0]));
      await expect(page).toHaveURL(`${ORIGIN}/anmeldung/danke`);
      await expect(page.getByRole('main')).toContainText(
        'Danke, deine Anmeldung ist angekommen. Abmelden oder etwas ändern: schreib an kontakt@example.org.',
      );
      const toSebastian = resend.mails.filter((mail) => mail.to.includes(CONTACT));
      expect(toSebastian).toHaveLength(1);
      expect(toSebastian[0].text).toContain(anna.message);
    });

    test('fehlende oder ungültige Angaben: Meldung am Feld, Eingaben bleiben, nichts wird verschickt (S12)', async ({ page }) => {
      const { resend } = await serveOpenRegistration(page);
      await page.goto(`${ORIGIN}/anmeldung`);
      await form(page).getByRole('button', { name: 'Anmelden' }).click();
      await expect(page.getByText('Bitte ausfüllen')).toHaveCount(3);
      await expect(page.getByLabel('Vorname')).toHaveAttribute('aria-invalid', 'true');

      await fillAnna(page, { email: 'anna@example' });
      await form(page).getByRole('button', { name: 'Anmelden' }).click();
      await expect(page.getByText('Bitte ausfüllen')).toHaveCount(0);
      await expect(page.getByText('Bitte gib eine gültige Mail-Adresse ein.')).toBeVisible();
      await expect(page.getByLabel('Mail-Adresse')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.getByLabel('Vorname')).toHaveValue(anna.firstName);
      await expect(page.getByLabel('Nachricht (freiwillig)')).toHaveValue(anna.message);
      expect(resend.mails).toEqual([]);
    });
  });
});

test.describe('geschlossene Anmeldung (wie in den echten Einstellungen)', () => {
  test('/anmeldung sagt „Die Anmeldung ist geschlossen.“ und zeigt kein Formular (S10)', async ({ page }) => {
    expect((await page.goto('/anmeldung'))?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmeldung');
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist geschlossen.');
    await expect(form(page)).toHaveCount(0);
  });

  test('die Startseite zeigt keinen Knopf „Jetzt anmelden“ (S10)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ski Club Piste&Prosecco');
    await expect(page.getByRole('link', { name: 'Jetzt anmelden' })).toHaveCount(0);
  });

  test('/anmeldung lädt nichts von fremden Servern und setzt keine Cookies (S11)', async ({ page, context, baseURL }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
    });
    await page.goto('/anmeldung', { waitUntil: 'networkidle' });
    expect(foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('Meldungen nach dem Absenden und Klicken', () => {
  const results = [
    ['/anmeldung/fast-geschafft', 'S2, S7', ALMOST_DONE],
    ['/anmeldung/danke', 'S3, S14', 'Danke, deine Anmeldung ist angekommen. Abmelden oder etwas ändern: schreib an kontakt@example.org.'],
    ['/anmeldung/zu-viele', 'S8', 'Zu viele Anmeldungen in kurzer Zeit. Bitte versuch es später noch einmal.'],
    ['/anmeldung/abgelaufen', 'S13', 'Dieser Link ist abgelaufen. Bitte melde dich noch einmal an.'],
    [
      '/anmeldung/fehler',
      'S17',
      'Das hat nicht geklappt. Bitte versuch es später noch einmal oder schreib an kontakt@example.org.',
    ],
  ] as const;

  for (const [path, scenarios, text] of results) {
    test(`${path} zeigt den Wortlaut aus den Szenarien (${scenarios})`, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page).toHaveTitle('Anmeldung – Ski Club Piste&Prosecco');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmeldung');
      await expect(page.getByRole('main')).toContainText(text);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('nach einem abgelaufenen Link führt ein Link zurück zum Formular (S13)', async ({ page }) => {
    await page.goto('/anmeldung/abgelaufen');
    await page.getByRole('main').getByRole('link', { name: 'melde dich noch einmal an' }).click();
    await expect(page).toHaveURL('/anmeldung');
  });

  test('die Kontaktadresse in den Meldungen ist ein Mail-Link (S3, S17)', async ({ page }) => {
    for (const path of ['/anmeldung/danke', '/anmeldung/fehler']) {
      await page.goto(path);
      await expect(page.getByRole('main').getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute(
        'href',
        'mailto:kontakt@example.org',
      );
    }
  });
});
