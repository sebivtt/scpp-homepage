// Rauchtests zur Anmeldung zur Fahrt (SPT-01, Issue #34, Teil A von #8) mit WebKit in iPhone-Größe.
// Szenarien aus #8, Kommentar „Szenarien (06.12.2026)“: S1, S2, S3, S10–S13, S16–S18 (S4–S9, S14, S15 prüft
// tests/unit/anmeldung.test.ts ohne Browser). Mit „#78“ davor: die Szenarien aus #78, Kommentar „Szenarien (21.12.2026)“;
// mit „#128“ davor: die aus #128, Kommentar „Szenarien (30.12.2026)“ (S4 steht in tests/e2e/rechtliches.spec.ts);
// mit „#129“ davor: die aus #129 (die übrigen stehen in tests/e2e/abschnitte.spec.ts und tests/unit/abschnitte.test.ts).
// mit „#146“ und „#147“ davor: die aus #146 und #147, jeweils Kommentar „Szenarien (01.01.2027)“.
// mit „#158“ davor: die aus #158, Kommentar „Szenarien (02.01.2027)“;
// mit „#148“ davor: S4 aus #148 bei offener Anmeldung (die übrigen stehen in tests/e2e/redaktion-anmeldung.spec.ts).
// In den echten Einstellungen ist die Anmeldung geschlossen. Für die offene Anmeldung baut dieser Test eine Kopie der
// Seite mit erfundener Fahrt und schickt jede Anfrage des Browsers durch das Programm von Cloudflare (src/worker.ts),
// das hier im Test hinter einem kleinen Server auf dem Rechner läuft. Mails gehen an einen Ersatz für Resend; nichts verlässt den Rechner.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { createWorker } from '../../src/worker.ts';
import { contrastProblems } from '../support/contrast.ts';
import { expectHomeLinkAtEnd, homeLink } from '../support/home-link.ts';
import { anna, confirmationLink, fakeResend, fakeStore } from '../support/registration-fakes.ts';
import { buildCopy, type CopyBuild } from '../support/site-copy.ts';

const OPEN = { open: true, trip: 'Testfahrt 2099', deadline: '2099-12-31', section: 'testfahrt' };
const CONTACT = 'kontakt@scpisteundprosecco.de';
const PRIVACY_NOTE = 'Deine Angaben nutzen wir nur, um die Fahrt zu organisieren. Mehr dazu im Datenschutz.';
const CONFIRM_QUESTION = 'Fast fertig: Tippe auf den Knopf, damit deine Anmeldung zu „Testfahrt 2099“ bei uns ankommt.';
// Seit #146 in zwei Absätzen; ersetzt den Wortlaut aus S2 und S7 in #8.
const ALMOST_DONE = [
  'Fast geschafft: Bitte bestätige deine Anmeldung über den Link in der Mail, die wir dir geschickt haben. Erst dann kommt deine Anmeldung bei uns an. Der Link gilt 24 Stunden.',
  'Keine Mail da? Schau bitte auch im Spam-Ordner nach. Findest du sie dort nicht, schreib an kontakt@example.org.',
];
// Seit #158 in zwei Absätzen, zuerst für alle, die schon bestätigt haben; ersetzt den Wortlaut aus #147.
const EXPIRED = [
  'Dieser Link ist abgelaufen. Hast du deine Anmeldung schon bestätigt, musst du nichts mehr tun.',
  'Sonst melde dich bitte noch einmal an. Ist die Anmeldung schon geschlossen, schreib an kontakt@example.org.',
];
const AGAIN = 'melde dich bitte noch einmal an';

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

const servers: Server[] = [];
const originalFetch = globalThis.fetch;

test.afterEach(async () => {
  globalThis.fetch = originalFetch;
  // `close` allein wartet, bis der Browser jede Verbindung beendet. Er öffnet manche auf Vorrat und schickt nie eine
  // Anfrage; bis Node 24 hielt so eine das Aufräumen über die Zeitgrenze hinaus auf (#160).
  const closed = servers.splice(0).map((server) => {
    const done = new Promise((resolve) => server.close(resolve));
    server.closeAllConnections();
    return done;
  });
  await Promise.all(closed);
});

/**
 * Startet auf dem Rechner einen kleinen Server, der jede Anfrage durch das Programm von Cloudflare mit der gebauten
 * Kopie schickt, so wie Cloudflare es täte. Ein echter Server statt abgefangener Anfragen, weil der Browser sonst
 * Weiterleitungen nach dem Öffnen einer Adresse nicht folgt. Anfragen an fremde Adressen werden gesammelt.
 */
async function serveOpenRegistration(page: Page, now = () => new Date()) {
  const resend = fakeResend();
  globalThis.fetch = resend.fetch as typeof fetch;
  const worker = createWorker({ registration: OPEN, now });
  const env = {
    ASSETS: assets(build.dist),
    REGISTRATION_STORE: fakeStore(),
    RESEND_API_KEY: 're_beispielschluessel',
    REGISTRATION_SECRET: 'geheimnis-nur-fuer-tests-0123456789',
  };
  const server = createServer(async (incoming, outgoing) => {
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) chunks.push(chunk as Buffer);
    const body = chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
    const headers = Object.entries(incoming.headers).map(([name, value]) => [name, String(value)] as [string, string]);
    const request = new Request(`http://${incoming.headers.host}${incoming.url}`, { method: incoming.method, headers, body });
    const response = await worker.fetch(request, env as Parameters<typeof worker.fetch>[1]);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== origin && url.protocol !== 'data:') foreign.push(url.href);
  });
  return { origin, foreign, resend };
}

const form = (page: Page) => page.getByRole('main').locator('form');

/** Die Seite zeigt genau diese Absätze und darunter in einer eigenen Zeile „Zur Startseite“. */
const expectParagraphs = (page: Page, paragraphs: readonly string[]) =>
  expect(page.getByRole('main').getByRole('paragraph')).toHaveText([...paragraphs, 'Zur Startseite']);

async function fillAnna(page: Page, fields: Partial<typeof anna> = {}) {
  const values = { ...anna, ...fields };
  await page.getByLabel('Vorname').fill(values.firstName);
  await page.getByLabel('Nachname').fill(values.lastName);
  await page.getByLabel('Mail-Adresse').fill(values.email);
  await page.getByLabel('Handynummer (freiwillig)').fill(values.phone);
  await page.getByLabel('Nachricht (freiwillig)').fill(values.message);
}

test.describe('offene Anmeldung', () => {
  // Vorschau (06.12.2026): Der Knopf steht am Ende des eingestellten Abschnitts der Fahrt, nicht oben auf der Seite.
  test('Startseite zeigt „Jetzt anmelden“ am Ende des Abschnitts der Fahrt, der Knopf führt zur Anmeldung (S1)', async ({ page }) => {
    const site = await serveOpenRegistration(page);
    await page.goto(`${site.origin}/`);
    await expect(page.getByRole('main').getByRole('link', { name: 'Jetzt anmelden' })).toHaveCount(1);
    const trip = page.getByRole('region', { name: 'Testfahrt 2099' });
    const button = trip.getByRole('link', { name: 'Jetzt anmelden' });
    await expect(button).toBeVisible();
    const lastParagraph = trip.locator('p').filter({ hasNotText: 'Jetzt anmelden' }).last();
    expect((await button.boundingBox())!.y).toBeGreaterThan((await lastParagraph.boundingBox())!.y);
    await button.click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung`);
    await expect(page).toHaveTitle('Anmeldung – Ski Club Piste&Prosecco');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmeldung');
    const main = page.getByRole('main');
    await expect(main).toContainText('Testfahrt 2099');
    await expect(main).toContainText('Anmeldeschluss: 31.12.2099');
  });

  test('Formular mit Pflicht- und freiwilligen Feldern, darunter der Hinweis zum Datenschutz (S1)', async ({ page }) => {
    const site = await serveOpenRegistration(page);
    await page.goto(`${site.origin}/anmeldung`);
    for (const label of ['Vorname', 'Nachname', 'Mail-Adresse']) await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    for (const label of ['Handynummer (freiwillig)', 'Nachricht (freiwillig)']) await expect(page.getByLabel(label)).toBeVisible();
    await expect(page.getByLabel('Mail-Adresse')).toHaveAttribute('type', 'email');
    const button = form(page).getByRole('button', { name: 'Anmelden' });
    await expect(button).toBeVisible();
    const note = form(page).getByText(PRIVACY_NOTE);
    await expect(note).toBeVisible();
    // Seit #143 direkt zum Abschnitt „Anmeldung zur Fahrt“ statt an den Anfang der Seite.
    await expect(note.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', '/datenschutz#anmeldung');
    expect((await note.boundingBox())!.y).toBeGreaterThan((await button.boundingBox())!.y);
  });

  test('Der Link „Datenschutz“ unter dem Formular führt direkt zu „Anmeldung zur Fahrt“ (#143, S4)', async ({ page }) => {
    const site = await serveOpenRegistration(page);
    await page.goto(`${site.origin}/anmeldung`);
    await form(page).getByText(PRIVACY_NOTE).getByRole('link', { name: 'Datenschutz' }).click();
    await expect(page).toHaveURL(`${site.origin}/datenschutz#anmeldung`);
    await expect(page.getByRole('heading', { level: 2, name: 'Anmeldung zur Fahrt' })).toBeInViewport({ ratio: 1 });
  });

  test('#148 S4: Anna sieht den Hinweis für die Redaktion weder auf der Startseite noch im Anmeldeformular', async ({ page }) => {
    const site = await serveOpenRegistration(page);
    for (const path of ['/', '/anmeldung']) {
      await page.goto(`${site.origin}${path}`);
      await expect(page.getByRole('main')).toContainText('Testfahrt 2099');
      await expect(page.locator('body')).not.toContainText('Pass ihn beim Öffnen und Schließen selbst an');
    }
  });

  test('Startseite und Anmeldung laden nichts von fremden Servern und setzen keine Cookies (S11)', async ({ page, context }) => {
    const site = await serveOpenRegistration(page);
    for (const path of ['/', '/anmeldung']) await page.goto(`${site.origin}${path}`, { waitUntil: 'networkidle' });
    await expect(form(page)).toBeVisible();
    expect(site.foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });

  test('nach dem Anmeldeschluss sind Knopf und Formular von selbst weg (S16)', async ({ page }) => {
    const site = await serveOpenRegistration(page, () => new Date('2100-01-01T00:00:30+01:00'));
    await page.goto(`${site.origin}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Ski Club Piste&Prosecco');
    await expect(page.getByRole('link', { name: 'Jetzt anmelden' })).toHaveCount(0);
    await page.goto(`${site.origin}/anmeldung`);
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist geschlossen.');
    await expect(form(page)).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Testfahrt 2099');
  });

  test('nach dem Anmeldeschluss führt „Zur Startseite“ unter der Meldung zurück (#128 S2)', async ({ page }) => {
    const site = await serveOpenRegistration(page, () => new Date('2100-01-01T00:00:30+01:00'));
    await page.goto(`${site.origin}/anmeldung`);
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist geschlossen.');
    await expectHomeLinkAtEnd(page);
  });

  test('das offene Formular hat keinen Link „Zur Startseite“, auch nicht mit Hinweisen (#128 S5)', async ({ page }) => {
    const site = await serveOpenRegistration(page);
    await page.goto(`${site.origin}/anmeldung`);
    await expect(form(page)).toBeVisible();
    await expect(homeLink(page)).toHaveCount(0);
    await form(page).getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByText('Bitte ausfüllen')).toHaveCount(3);
    await expect(homeLink(page)).toHaveCount(0);
  });

  /** Meldet Anna an und öffnet den Link aus der Mail, sodass die Zwischenseite mit dem Knopf da ist (#78). */
  async function openConfirmPage(page: Page) {
    const site = await serveOpenRegistration(page);
    await page.goto(`${site.origin}/anmeldung`);
    await fillAnna(page);
    const submit = form(page).getByRole('button', { name: 'Anmelden' });
    const look = await buttonLook(submit);
    await submit.click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung/fast-geschafft`);
    await page.goto(confirmationLink(site.resend.mails[0]));
    return { ...site, submitLook: look };
  }

  const HOUR = 60 * 60 * 1000;

  /** Meldet Anna zum Zeitpunkt `start` an und stellt die Uhr erst danach mit `wait` weiter. */
  async function registerAt(page: Page, start: Date) {
    let time = start.getTime();
    const site = await serveOpenRegistration(page, () => new Date(time));
    await page.goto(`${site.origin}/anmeldung`);
    await fillAnna(page);
    await form(page).getByRole('button', { name: 'Anmelden' }).click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung/fast-geschafft`);
    return { ...site, link: confirmationLink(site.resend.mails[0]), wait: (hours: number) => (time += hours * HOUR) };
  }

  // Vier Stunden vor dem Anmeldeschluss: 25 Stunden später ist die Anmeldung geschlossen.
  const SHORTLY_BEFORE_DEADLINE = new Date('2099-12-31T20:00:00+01:00');

  test('Link nach 25 Stunden, Anmeldung noch offen: „melde dich bitte noch einmal an“ führt zum Formular (#147 S1)', async ({ page }) => {
    const site = await registerAt(page, new Date());
    site.wait(25);
    await page.goto(site.link);
    await expect(page).toHaveURL(`${site.origin}/anmeldung/abgelaufen`);
    await expectParagraphs(page, EXPIRED);
    await page.getByRole('main').getByRole('link', { name: AGAIN }).click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung`);
    await expect(form(page)).toBeVisible();
  });

  test('Link nach 25 Stunden, Anmeldung inzwischen geschlossen: derselbe Text, die Kontaktadresse ist ein Mail-Link (#147 S2)', async ({ page }) => {
    const site = await registerAt(page, SHORTLY_BEFORE_DEADLINE);
    site.wait(25);
    await page.goto(site.link);
    await expect(page).toHaveURL(`${site.origin}/anmeldung/abgelaufen`);
    await expectParagraphs(page, EXPIRED);
    await expect(page.getByRole('main').getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
    await page.getByRole('main').getByRole('link', { name: AGAIN }).click();
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist geschlossen.');
  });

  test('Link läuft ab, bevor „Anmeldung bestätigen“ angetippt wird: dieselbe Meldung, Sebastian bekommt nichts (#147 S3)', async ({ page }) => {
    const site = await registerAt(page, SHORTLY_BEFORE_DEADLINE);
    await page.goto(site.link);
    site.wait(25);
    await form(page).getByRole('button', { name: 'Anmeldung bestätigen' }).click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung/abgelaufen`);
    await expectParagraphs(page, EXPIRED);
    expect(site.resend.mails.filter((mail) => mail.to.includes(CONTACT))).toEqual([]);
  });

  const mailsToContact = (site: { resend: ReturnType<typeof fakeResend> }) => site.resend.mails.filter((mail) => mail.to.includes(CONTACT));

  /** Öffnet den Link aus der Mail und bestätigt mit dem Knopf. */
  async function confirmLink(page: Page, site: { origin: string; link: string }) {
    await page.goto(site.link);
    await form(page).getByRole('button', { name: 'Anmeldung bestätigen' }).click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung/danke`);
  }

  test('schon bestätigt, Link nach 25 Stunden noch einmal geöffnet: Anna liest, dass sie nichts mehr tun muss; keine zweite Mail an Sebastian (#158 S1)', async ({ page }) => {
    const site = await registerAt(page, new Date());
    await confirmLink(page, site);
    site.wait(25);
    await page.goto(site.link);
    await expect(page).toHaveURL(`${site.origin}/anmeldung/abgelaufen`);
    await expectParagraphs(page, EXPIRED);
    expect(mailsToContact(site)).toHaveLength(1);
  });

  test('nicht bestätigt, Link nach 25 Stunden geöffnet: derselbe Text, ein Link zum Formular und einer ins Mail-Programm (#158 S2)', async ({ page }) => {
    const site = await registerAt(page, new Date());
    site.wait(25);
    await page.goto(site.link);
    await expectParagraphs(page, EXPIRED);
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
    await main.getByRole('link', { name: AGAIN }).click();
    await expect(form(page)).toBeVisible();
  });

  test('schon bestätigt, Link nach 2 Stunden noch einmal geöffnet: weiter „Danke, deine Anmeldung ist angekommen.“ (#158 S3)', async ({ page }) => {
    const site = await registerAt(page, new Date());
    await confirmLink(page, site);
    site.wait(2);
    await page.goto(site.link);
    await expect(page).toHaveURL(`${site.origin}/anmeldung/danke`);
    await expect(page.getByRole('main')).toContainText('Danke, deine Anmeldung ist angekommen.');
    expect(mailsToContact(site)).toHaveLength(1);
  });

  test('mit dem abgelaufenen Link lässt sich nicht mehr bestätigen: neuer Text, keine Anmeldung bei Sebastian (#158 S4)', async ({ page }) => {
    const site = await registerAt(page, new Date());
    await page.goto(site.link);
    site.wait(25);
    await form(page).getByRole('button', { name: 'Anmeldung bestätigen' }).click();
    await expectParagraphs(page, EXPIRED);
    expect(mailsToContact(site)).toEqual([]);
  });

  test('unvollständig kopierter, nicht abgelaufener Link: derselbe Text (#158 S5)', async ({ page }) => {
    const site = await registerAt(page, new Date());
    await page.goto(site.link.slice(0, -10));
    await expect(page).toHaveURL(`${site.origin}/anmeldung/abgelaufen`);
    await expectParagraphs(page, EXPIRED);
    expect(mailsToContact(site)).toEqual([]);
  });

  /** Farben, Schrift und Abstände eines Knopfs. */
  const buttonLook = (button: Locator) =>
    button.evaluate((element) => {
      const { backgroundColor, color, fontFamily, fontSize, fontWeight, padding, borderRadius } = getComputedStyle(element);
      return { backgroundColor, color, fontFamily, fontSize, fontWeight, padding, borderRadius };
    });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`Startseite ${colorScheme === 'light' ? 'hell' : 'dunkel'}: „Jetzt anmelden“ und „Zum Pisten-Bingo“ sehen gleich aus, jeder in seinem Abschnitt (#129 S3)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      const site = await serveOpenRegistration(page);
      await page.goto(`${site.origin}/`);
      const register = page.getByRole('region', { name: 'Testfahrt 2099' }).getByRole('link', { name: 'Jetzt anmelden' });
      const bingo = page.getByRole('region', { name: 'Testspiel' }).getByRole('link', { name: 'Zum Pisten-Bingo' });
      await expect(bingo).toBeVisible();
      expect(await buttonLook(bingo)).toEqual(await buttonLook(register));
      expect((await bingo.boundingBox())!.height).toBe((await register.boundingBox())!.height);
      expect((await bingo.boundingBox())!.y).toBeGreaterThan((await register.boundingBox())!.y);
    });
  }

  test('Link aus der Mail: Überschrift, Text und Knopf, keine persönlichen Angaben; der Knopf meldet an (#78 S1, S2)', async ({ page, context }) => {
    const site = await openConfirmPage(page);
    await expect(page).toHaveTitle('Anmeldung – Ski Club Piste&Prosecco');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmeldung');
    const main = page.getByRole('main');
    await expect(main).toContainText(CONFIRM_QUESTION);
    for (const value of [anna.firstName, anna.lastName, anna.email, anna.phone, anna.message]) await expect(main).not.toContainText(value);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    expect(site.resend.mails).toHaveLength(1);
    await form(page).getByRole('button', { name: 'Anmeldung bestätigen' }).click();
    await expect(page).toHaveURL(`${site.origin}/anmeldung/danke`);
    expect(site.resend.mails.filter((mail) => mail.to.includes(CONTACT))).toHaveLength(1);
    expect(site.foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });

  test('die Seite mit „Anmeldung bestätigen“ hat keinen Link „Zur Startseite“ (#128 S6)', async ({ page }) => {
    await openConfirmPage(page);
    await expect(form(page).getByRole('button', { name: 'Anmeldung bestätigen' })).toBeVisible();
    await expect(homeLink(page)).toHaveCount(0);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(scheme === 'light' ? 'hell' : 'dunkel', () => {
      test.use({ colorScheme: scheme });

      test('Formular, auch mit Meldungen, erfüllt Kontrast nach WCAG AA und passt in iPhone-Breite', async ({ page }) => {
        const site = await serveOpenRegistration(page);
        await page.goto(`${site.origin}/anmeldung`);
        expect(await contrastProblems(page)).toEqual([]);
        await form(page).getByRole('button', { name: 'Anmelden' }).click();
        await expect(page.getByText('Bitte ausfüllen').first()).toBeVisible();
        expect(await contrastProblems(page)).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });

      test('Zwischenseite: Knopf sieht aus wie „Anmelden“ und ist gut antippbar, Kontrast nach WCAG AA, passt in iPhone-Breite (#78 S12)', async ({ page }) => {
        const { submitLook } = await openConfirmPage(page);
        const button = form(page).getByRole('button', { name: 'Anmeldung bestätigen' });
        await expect(button).toBeVisible();
        expect(await buttonLook(button)).toEqual(submitLook);
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await contrastProblems(page)).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    });
  }

  test.describe('ohne JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('anmelden, Mail bekommen, Link öffnen, bestätigen: Sebastian bekommt die Anmeldung (S2, S3, S18; #78 S1–S3; #146 S1)', async ({ page }) => {
      const site = await serveOpenRegistration(page);
      const { resend } = site;
      await page.goto(`${site.origin}/anmeldung`);
      await fillAnna(page);
      await form(page).getByRole('button', { name: 'Anmelden' }).click();
      await expect(page).toHaveURL(`${site.origin}/anmeldung/fast-geschafft`);
      await expectParagraphs(page, ALMOST_DONE);
      expect(resend.mails.map((mail) => mail.to)).toEqual([[anna.email]]);

      await page.goto(confirmationLink(resend.mails[0]));
      await expect(page.getByRole('main')).toContainText(CONFIRM_QUESTION);
      expect(resend.mails).toHaveLength(1);
      await form(page).getByRole('button', { name: 'Anmeldung bestätigen' }).click();
      await expect(page).toHaveURL(`${site.origin}/anmeldung/danke`);
      await expect(page.getByRole('main')).toContainText(
        'Danke, deine Anmeldung ist angekommen. Abmelden oder etwas ändern: schreib an kontakt@example.org.',
      );
      const toSebastian = resend.mails.filter((mail) => mail.to.includes(CONTACT));
      expect(toSebastian).toHaveLength(1);
      expect(toSebastian[0].text).toContain(anna.message);
    });

    test('füllt ein Programm das unsichtbare Feld aus, sieht es dieselbe Seite wie Anna, und es geht keine Mail raus (#146 S3)', async ({ page }) => {
      const site = await serveOpenRegistration(page);
      await page.goto(`${site.origin}/anmeldung`);
      await fillAnna(page);
      await form(page).locator('input[name="website"]').fill('https://spam.example.org', { force: true });
      await form(page).getByRole('button', { name: 'Anmelden' }).click();
      await expect(page).toHaveURL(`${site.origin}/anmeldung/fast-geschafft`);
      await expectParagraphs(page, ALMOST_DONE);
      expect(site.resend.mails).toEqual([]);
    });

    test('wer „Fast geschafft“ direkt aufruft, sieht denselben Text, und es geht keine Mail raus (#146 S5)', async ({ page }) => {
      const site = await serveOpenRegistration(page);
      await page.goto(`${site.origin}/anmeldung/fast-geschafft`);
      await expectParagraphs(page, ALMOST_DONE);
      expect(site.resend.mails).toEqual([]);
    });

    test('fehlende oder ungültige Angaben: Meldung am Feld, Eingaben bleiben, nichts wird verschickt (S12)', async ({ page }) => {
      const site = await serveOpenRegistration(page);
      const { resend } = site;
      await page.goto(`${site.origin}/anmeldung`);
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

  test('unter „Die Anmeldung ist geschlossen.“ führt „Zur Startseite“ zurück (#128 S1)', async ({ page }) => {
    await page.goto('/anmeldung');
    await expect(page.getByRole('main')).toContainText('Die Anmeldung ist geschlossen.');
    await expectHomeLinkAtEnd(page);
  });

  test('die Startseite zeigt keinen Knopf „Jetzt anmelden“ (S10)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Ski Club Piste&Prosecco');
    await expect(page.getByRole('link', { name: 'Jetzt anmelden' })).toHaveCount(0);
  });

  test('/anmeldung lädt nichts von fremden Servern und setzt keine Cookies (S11)', async ({ page, context, baseURL }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
    });
    expect((await page.goto('/anmeldung', { waitUntil: 'networkidle' }))?.status()).toBe(200);
    expect(foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('Meldungen nach dem Absenden und Klicken', () => {
  const results = [
    ['/anmeldung/fast-geschafft', '#146 S1', ALMOST_DONE],
    ['/anmeldung/danke', 'S3, S14', ['Danke, deine Anmeldung ist angekommen. Abmelden oder etwas ändern: schreib an kontakt@example.org.']],
    ['/anmeldung/zu-viele', 'S8', ['Zu viele Anmeldungen in kurzer Zeit. Bitte versuch es später noch einmal.']],
    ['/anmeldung/abgelaufen', '#147 S4, #158', EXPIRED],
    [
      '/anmeldung/fehler',
      'S17',
      ['Das hat nicht geklappt. Bitte versuch es später noch einmal oder schreib an kontakt@example.org.'],
    ],
  ] as const;

  for (const [path, scenarios, paragraphs] of results) {
    test(`${path} zeigt den Wortlaut aus den Szenarien (${scenarios})`, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page).toHaveTitle('Anmeldung – Ski Club Piste&Prosecco');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmeldung');
      await expectParagraphs(page, paragraphs);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test(`${path} endet mit dem Link „Zur Startseite“ (#128 S3)`, async ({ page }) => {
      await page.goto(path);
      await expectHomeLinkAtEnd(page);
    });
  }

  for (const [path, scenario] of [
    ['/anmeldung/fast-geschafft', '#146 S4'],
    ['/anmeldung/abgelaufen', '#147 S5, #158 S6'],
  ]) {
    test(`${path} passt samt Mail-Adresse auf ein schmales iPhone (320 Pixel), „Zur Startseite“ steht darunter (${scenario})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(path);
      await expect(page.getByRole('main').getByRole('link', { name: 'kontakt@example.org' })).toBeVisible();
      for (const element of await page.getByRole('main').locator('p, a').all()) {
        const box = (await element.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(320);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await expectHomeLinkAtEnd(page);
    });
  }

  test('nach einem abgelaufenen Link steht „Zur Startseite“ in einer eigenen Zeile unter „melde dich bitte noch einmal an“ (#128 S7)', async ({ page }) => {
    await page.goto('/anmeldung/abgelaufen');
    const again = page.getByRole('main').getByRole('link', { name: AGAIN });
    await expect(again).toHaveAttribute('href', '/anmeldung');
    await expect(page.getByRole('main').getByRole('paragraph')).toHaveText([...EXPIRED, 'Zur Startseite']);
  });

  // Die Testseite läuft ohne das Programm von Cloudflare, zeigt also, was ohne dessen Zutun in der Zwischenseite steht.
  test('die Zwischenseite zeigt ohne gültigen Link nur die Absätze zum abgelaufenen Link, ohne leere darum (#146, unabhängige Prüfung)', async ({ page }) => {
    await page.goto('/anmeldung/bestaetigen');
    await expect(page.getByRole('main').locator('p')).toHaveText(EXPIRED);
  });

  test('nach einem abgelaufenen Link führt ein Link zurück zum Formular (S13)', async ({ page }) => {
    await page.goto('/anmeldung/abgelaufen');
    await page.getByRole('main').getByRole('link', { name: AGAIN }).click();
    await expect(page).toHaveURL('/anmeldung');
  });

  test('die Kontaktadresse in den Meldungen ist ein Mail-Link (S3, S17; #146 S2; #147 S2)', async ({ page }) => {
    for (const path of ['/anmeldung/fast-geschafft', '/anmeldung/danke', '/anmeldung/abgelaufen', '/anmeldung/fehler']) {
      await page.goto(path);
      await expect(page.getByRole('main').getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute(
        'href',
        'mailto:kontakt@example.org',
      );
    }
  });
});
