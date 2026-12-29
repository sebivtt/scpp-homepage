// Anmeldung zur Fahrt (SPT-01, Issue #34, Teil A von #8): was das Programm bei Cloudflare mit Formular und
// Bestätigungslink macht. Szenarien aus #8, Kommentar „Szenarien (06.12.2026)“; die Darstellung im Browser prüft
// tests/e2e/anmeldung.spec.ts. Mails gehen an einen Ersatz für Resend, der Speicher ist ein Ersatz für Cloudflare.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { createWorker } from '../../src/worker.ts';
import { anna, confirmationLink, fakeResend, fakeStore } from '../support/registration-fakes.ts';
import { buildCopy } from '../support/site-copy.ts';

const ORIGIN = 'https://scpisteundprosecco.de';
const SENDER = 'Ski Club Piste&Prosecco <anmeldung@scpisteundprosecco.de>';
const CONTACT = 'kontakt@scpisteundprosecco.de';
const OPEN = { open: true, trip: 'Fahrt 2028', deadline: '2027-09-30', section: 'testfahrt' };
const HOUR = 60 * 60 * 1000;

// Stark vereinfachte gebaute Seiten: nur die Stellen, die das Programm je nach Anmeldeschluss austauscht.
const builtPages: Record<string, string> = {
  '/': '<h1>Ski Club</h1><!--registration-button--><a href="/anmeldung">Jetzt anmelden</a><!--/registration-button--><h2>Willkommen</h2>',
  '/anmeldung':
    '<h1>Anmeldung</h1><!--registration-form--><p>Fahrt 2028</p><form method="post"></form><!--/registration-form--><footer>Datenschutz</footer>',
  '/anmeldung/bestaetigen': '<h1>Anmeldung</h1><!--registration-confirm--><!--/registration-confirm--><footer>Datenschutz</footer>',
};

let clock: Date;
/** Wartezeiten, die das Programm verlangt hat; die Tests warten sie nicht wirklich ab (#88). */
let waits: number[];
/** Was während einer Wartezeit passiert. */
let duringWait: () => Promise<void>;
let resend: ReturnType<typeof fakeResend>;
let store: ReturnType<typeof fakeStore>;
const originalFetch = globalThis.fetch;

beforeEach(() => {
  clock = new Date('2027-03-01T10:00:00+01:00');
  waits = [];
  duringWait = async () => undefined;
  resend = fakeResend();
  store = fakeStore();
  globalThis.fetch = resend.fetch as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function setup(registration: object = OPEN, overrides: Record<string, unknown> = {}) {
  const wait = async (ms: number) => {
    waits.push(ms);
    await duringWait();
  };
  const worker = createWorker({ registration, now: () => clock, wait });
  const env = {
    ASSETS: {
      fetch: async (request: Request) => {
        const page = builtPages[new URL(request.url).pathname] ?? 'Datei';
        return new Response(page, { status: 200, headers: { 'content-type': 'text/html', etag: '"gebaut"' } });
      },
    },
    REGISTRATION_STORE: store,
    RESEND_API_KEY: 're_beispielschluessel',
    REGISTRATION_SECRET: 'geheimnis-nur-fuer-tests-0123456789',
    ...overrides,
  };
  const call = (request: Request) => worker.fetch(request, env as Parameters<typeof worker.fetch>[1]);
  return {
    submit: (fields: Record<string, string> = anna, ip = '203.0.113.5') =>
      call(
        new Request(`${ORIGIN}/anmeldung`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': ip },
          body: new URLSearchParams({ website: '', ...fields }).toString(),
        }),
      ),
    /** Öffnet den Link nur, wie ein Mail-Programm oder Virenscanner (#78). */
    open: (link: string) => call(new Request(link)),
    /** Tippt auf „Anmeldung bestätigen“: schickt den Link als Formular ab (#78). */
    confirm: (link: string) =>
      call(new Request(`${ORIGIN}/anmeldung/bestaetigen`, { method: 'POST', body: new URLSearchParams({ link: tokenOf(link) }) })),
    get: (path: string) => call(new Request(`${ORIGIN}${path}`)),
  };
}

const mailsTo = (address: string) => resend.mails.filter((mail) => mail.to.includes(address));
const location = (response: Response) => response.headers.get('location');
/** Der verschlüsselte Teil des Links, den das Formular der Zwischenseite im verdeckten Feld mitschickt (#78). */
const tokenOf = (link: string) => new URL(link).searchParams.get('link') ?? '';

/** Meldet Anna an und liefert den Link aus der Mail an sie. */
async function registerAnna(site: ReturnType<typeof setup>, fields: Record<string, string> = anna) {
  const response = await site.submit(fields);
  assert.equal(location(response), `${ORIGIN}/anmeldung/fast-geschafft`);
  const mails = mailsTo(fields.email);
  return confirmationLink(mails[mails.length - 1]);
}

describe('Anmelden und Bestätigen', () => {
  it('nach dem Absenden bekommt die Person eine Mail mit einem Link; Sebastian noch nichts (S2, S9)', async () => {
    const site = setup();
    const response = await site.submit();
    assert.equal(response.status, 303);
    assert.equal(location(response), `${ORIGIN}/anmeldung/fast-geschafft`);
    assert.equal(resend.mails.length, 1);
    const [mail] = resend.mails;
    assert.deepEqual(mail.to, [anna.email]);
    assert.equal(mail.from, SENDER);
    assert.equal(mail.reply_to, CONTACT);
    assert.equal(mail.authorization, 'Bearer re_beispielschluessel');
    assert.match(mail.text, /^Hallo,\n/);
    assert.match(mail.text, /Fahrt 2028/);
    assert.match(mail.text, /24 Stunden/);
    assert.ok(confirmationLink(mail).startsWith(`${ORIGIN}/anmeldung/bestaetigen?`));
    assert.equal(mailsTo(CONTACT).length, 0);
  });

  it('nach dem Bestätigen bekommt Sebastian die Anmeldung, „Antworten“ geht an die Person (S3)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const response = await site.confirm(link);
    assert.equal(response.status, 303);
    assert.equal(location(response), `${ORIGIN}/anmeldung/danke`);
    const [mail] = mailsTo(CONTACT);
    assert.equal(mail.from, SENDER);
    assert.equal(mail.reply_to, anna.email);
    assert.match(mail.subject, /Fahrt 2028/);
    assert.match(mail.subject, /Anna Beispiel/);
    for (const text of ['Vorname: Anna', 'Nachname: Beispiel', `Mail-Adresse: ${anna.email}`]) assert.ok(mail.text.includes(text), text);
  });

  it('Handynummer und Nachricht stehen in Sebastians Mail (S4)', async () => {
    const site = setup();
    await site.confirm(await registerAnna(site));
    const [mail] = mailsTo(CONTACT);
    assert.ok(mail.text.includes(`Handynummer: ${anna.phone}`));
    assert.ok(mail.text.includes(anna.message));
  });

  it('ohne Handynummer und Nachricht kommt die Anmeldung trotzdem an', async () => {
    const site = setup();
    await site.confirm(await registerAnna(site, { ...anna, phone: '', message: '' }));
    const [mail] = mailsTo(CONTACT);
    assert.ok(mail.text.includes('Vorname: Anna'));
    assert.ok(!mail.text.includes(anna.message));
  });

  it('der Link verrät keine Angaben; gespeichert wird nur ein Kennzeichen ohne Personendaten (S14)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    for (const value of [anna.firstName, anna.lastName, anna.email, encodeURIComponent(anna.email), anna.phone]) {
      assert.ok(!link.includes(value), `Link enthält ${value}`);
    }
    await site.confirm(link);
    const stored = JSON.stringify([...store.entries]);
    for (const value of [anna.firstName, anna.lastName, anna.email, anna.phone, '203.0.113.5', link.split('?')[1]]) {
      assert.ok(!stored.includes(value), `Speicher enthält ${value}`);
    }
  });

  it('wer nicht bestätigt, schickt Sebastian nichts, auch nicht mit fremder Mail-Adresse (S9)', async () => {
    const site = setup();
    await site.submit({ ...anna, email: 'carla@example.org' });
    assert.equal(mailsTo('carla@example.org').length, 1);
    assert.equal(mailsTo(CONTACT).length, 0);
  });
});

describe('Grenzfälle beim Bestätigen', () => {
  it('der Link gilt 24 Stunden (S3)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    clock = new Date(clock.getTime() + 24 * HOUR - 60_000);
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('nach mehr als 24 Stunden ist der Link abgelaufen, Sebastian bekommt nichts (S13)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    clock = new Date(clock.getTime() + 24 * HOUR + 60_000);
    const response = await site.confirm(link);
    assert.equal(response.status, 303);
    assert.equal(location(response), `${ORIGIN}/anmeldung/abgelaufen`);
    assert.equal(mailsTo(CONTACT).length, 0);
  });

  it('ein veränderter oder fehlender Link gilt als abgelaufen', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const changed = link.slice(0, -4) + (link.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    assert.equal(location(await site.open(changed)), `${ORIGIN}/anmeldung/abgelaufen`);
    assert.equal(location(await site.get('/anmeldung/bestaetigen')), `${ORIGIN}/anmeldung/abgelaufen`);
    assert.equal(mailsTo(CONTACT).length, 0);
  });

  it('zweimal bestätigt: zweimal „Danke“, Sebastian bekommt nur eine Mail (S14)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(mailsTo(CONTACT).length, 1);
    // Auch wenn zwei Klicks so schnell kommen, dass der Speicher noch nichts weiß: Resend verschickt dieselbe Mail
    // nur einmal, wenn das Kennzeichen gleich ist.
    assert.ok(mailsTo(CONTACT)[0].idempotencyKey);
    const lifetimes = [...store.entries.values()].map((entry) => entry.expirationTtl ?? Infinity);
    assert.ok(lifetimes.some((ttl) => ttl > 23 * 60 * 60 && ttl <= 24 * 60 * 60), `Lebensdauer: ${lifetimes.join(', ')}`);
  });

  it('ein am Ende unmerklich veränderter Link ist derselbe Link: Sebastian bekommt nur eine Mail (S14, unabhängige Prüfung, Befund 2)', async () => {
    // Im letzten Zeichen des Links zählen nicht alle Bits; ändert man nur die überzähligen, ergibt er dieselben Angaben.
    // Das geht nur, wenn die Länge kein Vielfaches von 4 ist; die Nachricht wird verlängert, bis das zutrifft.
    const site = setup();
    let link = '';
    for (let extra = 0; extra < 4 && (link === '' || link.split('link=')[1].length % 4 === 0); extra += 1) {
      link = await registerAnna(site, { ...anna, message: `${anna.message}${'!'.repeat(extra)}` });
    }
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const changed = link.slice(0, -1) + alphabet[alphabet.indexOf(link.slice(-1)) ^ 1];
    assert.notEqual(changed, link);
    assert.equal(location(await site.confirm(changed)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('zwei Klicks im selben Moment: der Speicher nimmt den zweiten Eintrag nicht an, trotzdem „Danke“ (S14, unabhängige Prüfung, Befund 3)', async () => {
    // Cloudflare KV nimmt höchstens einen Schreibvorgang je Sekunde auf denselben Eintrag an und meldet sonst einen Fehler.
    // Die Mail ist dann schon verschickt; Resend verschickt sie wegen desselben Kennzeichens kein zweites Mal.
    const site = setup();
    const link = await registerAnna(site);
    const put = store.put;
    store.put = async (key, value, options) => {
      if (key.startsWith('link:')) throw new Error('429 Too Many Requests');
      return put(key, value, options);
    };
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('zweimal angemeldet und beide Male bestätigt: Sebastian bekommt zwei Mails (S15)', async () => {
    const site = setup();
    const first = await registerAnna(site);
    const second = await registerAnna(site);
    await site.confirm(first);
    await site.confirm(second);
    assert.equal(mailsTo(CONTACT).length, 2);
    assert.notEqual(mailsTo(CONTACT)[0].idempotencyKey, mailsTo(CONTACT)[1].idempotencyKey);
  });
});

// Issue #88, Kommentar „Szenarien (21.12.2026)“: „Danke“ nur, wenn Resend die Mail angenommen hat. Die Nummern S1–S6
// in diesem Block sind die aus #88, nicht die aus #8.
describe('„Danke“ nur nach angenommener Mail (#88)', () => {
  const DANKE = `${ORIGIN}/anmeldung/danke`;
  const FEHLER = `${ORIGIN}/anmeldung/fehler`;
  const remembered = () => [...store.entries.keys()].some((key) => key.startsWith('link:'));

  /** Erster Klick, dessen Auftrag bei Resend so lange läuft, bis der Test ihn mit `finish` entscheidet. */
  async function clickInProgress(site: ReturnType<typeof setup>, link: string) {
    const { promise, resolve } = Promise.withResolvers<boolean>();
    resend.state.hold = promise;
    const before = resend.bodies.length;
    const click = site.confirm(link);
    // Kommt bei Resend nichts an, soll der Test scheitern statt ewig zu warten (#78).
    const giveUp = Date.now() + 2000;
    while (resend.bodies.length === before) {
      assert.ok(Date.now() < giveUp, 'der Klick hat bei Resend nichts ausgelöst');
      await new Promise((done) => setImmediate(done));
    }
    return {
      finish: async (works: boolean) => {
        resend.state.hold = undefined;
        resolve(works);
        return location(await click);
      },
    };
  }

  it('#88 S1: ein Klick: „Danke“, und Sebastians Mail nennt die Zeit, zu der das Formular abgeschickt wurde', async () => {
    const site = setup();
    const link = await registerAnna(site);
    clock = new Date(clock.getTime() + 3 * HOUR);
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
    assert.equal(mailsTo(CONTACT)[0].text.split('\n')[0], 'Neue Anmeldung für „Fahrt 2028“, abgeschickt am 01.03.2027, 10:00 Uhr.');
  });

  it('#88 S2: klappt der erste Versand, während der zweite Klick wartet, sagen beide „Danke“ und es kommt eine Mail', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const first = await clickInProgress(site, link);
    let firstPage: string | null = null;
    duringWait = async () => {
      firstPage ??= await first.finish(true);
    };
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(firstPage, DANKE);
    assert.equal(waits.length, 1);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#88 S3: scheitert der erste Versand nach dem zweiten Klick, geht die Anmeldung nicht verloren', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const first = await clickInProgress(site, link);
    assert.equal(location(await site.confirm(link)), FEHLER);
    assert.equal(await first.finish(false), FEHLER);
    assert.equal(mailsTo(CONTACT).length, 0);
    assert.ok(!remembered(), 'der Link ist nicht gemerkt');
    clock = new Date(clock.getTime() + 10 * 60_000);
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#88 S3: scheitert der erste Versand, während der zweite Klick noch wartet, verschickt der zweite die Mail', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const first = await clickInProgress(site, link);
    let firstPage: string | null = null;
    duringWait = async () => {
      firstPage ??= await first.finish(false);
    };
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(firstPage, FEHLER);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#88 S4: läuft der erste Versand auch nach etwa 5 Sekunden noch, kommt die Fehlermeldung; der nächste Klick sagt „Danke“', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const first = await clickInProgress(site, link);
    assert.equal(location(await site.confirm(link)), FEHLER);
    const total = waits.reduce((sum, ms) => sum + ms, 0);
    assert.ok(total >= 4000 && total <= 6000, `gewartet: ${total} ms`);
    assert.ok(!remembered(), 'der Link ist nicht gemerkt');
    assert.equal(await first.finish(true), DANKE);
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#88 S4: auch wenn Resend langsam antwortet, fragt das Programm nach etwa 5 Sekunden nicht mehr (unabhängige Prüfung, Befund 1)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    mock.timers.enable({ apis: ['Date'], now: clock.getTime() });
    try {
      const start = Date.now();
      let lastRequest = 0;
      resend.state.conflict = () => {
        lastRequest = Date.now() - start;
        mock.timers.tick(2000);
        return Response.json({ statusCode: 409, name: 'concurrent_idempotent_requests' }, { status: 409 });
      };
      duringWait = async () => mock.timers.tick(waits[waits.length - 1]);
      assert.equal(location(await site.confirm(link)), FEHLER);
      assert.ok(waits.length > 0, 'fragt erneut');
      assert.ok(lastRequest <= 5000, `letzte Anfrage nach ${lastRequest} ms`);
      assert.ok(!remembered(), 'der Link ist nicht gemerkt');
    } finally {
      mock.timers.reset();
    }
  });

  it('#88 S5: ein Klick am nächsten Tag ohne gemerkten Link schickt denselben Inhalt; „Danke“, keine zweite Mail', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const put = store.put;
    store.put = async () => {
      throw new Error('Speicher nicht erreichbar');
    };
    assert.equal(location(await site.confirm(link)), DANKE);
    store.put = put;
    assert.ok(!remembered(), 'der Link ist nicht gemerkt');
    clock = new Date(clock.getTime() + 23 * HOUR);
    assert.equal(location(await site.confirm(link)), DANKE);
    const [firstBody, secondBody] = resend.bodies.slice(-2);
    assert.equal(secondBody, firstBody);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  for (const [name, answer] of [
    ['„dasselbe Kennzeichen, anderer Inhalt“', () => Response.json({ statusCode: 409, name: 'invalid_idempotent_request' }, { status: 409 })],
    ['ohne lesbaren Grund', () => new Response('Conflict', { status: 409 })],
  ] as const) {
    it(`#88 S6: Antwort 409 ${name}: Fehlermeldung ohne Warten, Link nicht gemerkt`, async () => {
      const site = setup();
      const link = await registerAnna(site);
      resend.state.conflict = answer;
      assert.equal(location(await site.confirm(link)), FEHLER);
      assert.deepEqual(waits, []);
      assert.ok(!remembered(), 'der Link ist nicht gemerkt');
    });
  }
});

// Issue #78, Kommentar „Szenarien (21.12.2026)“: Öffnen des Links zeigt nur eine Seite mit Knopf, erst der Knopf meldet
// an. Die Nummern S1–S11 in diesem Block sind die aus #78, nicht die aus #8; S3 und S12 prüft tests/e2e/anmeldung.spec.ts.
describe('Bestätigen erst mit dem Knopf (#78)', () => {
  const DANKE = `${ORIGIN}/anmeldung/danke`;
  const ABGELAUFEN = `${ORIGIN}/anmeldung/abgelaufen`;
  const FEHLER = `${ORIGIN}/anmeldung/fehler`;
  const QUESTION = 'Fast fertig: Tippe auf den Knopf, damit deine Anmeldung zu „Fahrt 2028“ bei uns ankommt.';
  const remembered = () => [...store.entries.keys()].some((key) => key.startsWith('link:'));

  /** Prüft, dass die Antwort die Zwischenseite mit Knopf ist, und liefert ihr HTML. */
  async function confirmPage(response: Response) {
    assert.equal(response.status, 200, `Weiterleitung nach ${location(response)}`);
    const html = await response.text();
    assert.ok(html.includes(QUESTION), html);
    assert.match(html, /<button type="submit">Anmeldung bestätigen<\/button>/);
    return html;
  }

  /** Eine Anmeldung mit verändertem Link; das veränderte Zeichen liegt mitten im Link und zählt deshalb immer. */
  const changedLink = (link: string) => {
    const at = link.length - 20;
    return link.slice(0, at) + (link[at] === 'A' ? 'B' : 'A') + link.slice(at + 1);
  };

  it('#78 S1: der Link öffnet eine Seite mit Text und Knopf, ohne persönliche Angaben; Sebastian bekommt noch nichts', async () => {
    const site = setup();
    const response = await site.open(await registerAnna(site));
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const html = await confirmPage(response);
    assert.ok(html.includes('<h1>Anmeldung</h1>'));
    assert.ok(html.includes('<footer>Datenschutz</footer>'), 'der Rest der Seite bleibt');
    for (const value of [anna.firstName, anna.lastName, anna.email, anna.phone, anna.message]) assert.ok(!html.includes(value), value);
    assert.equal(mailsTo(CONTACT).length, 0);
  });

  it('#78 S1: Sonderzeichen im Namen der Fahrt erscheinen als Text, nicht als Teil der Seite', async () => {
    const site = setup({ ...OPEN, trip: 'Piste & <b>Prosecco</b>' });
    const html = await (await site.open(await registerAnna(site))).text();
    assert.ok(html.includes('„Piste &amp; &lt;b&gt;Prosecco&lt;/b&gt;“'), html);
  });

  it('#78 S2: das Formular der Seite abgeschickt: Sebastian bekommt die Anmeldung, die Person landet auf „Danke“', async () => {
    const site = setup();
    const html = await confirmPage(await site.open(await registerAnna(site)));
    assert.match(html, /<form [^>]*method="post" action="\/anmeldung\/bestaetigen"/);
    const token = html.match(/<input type="hidden" name="link" value="([^"]+)">/)?.[1] ?? '';
    const response = await site.confirm(`${ORIGIN}/anmeldung/bestaetigen?link=${token}`);
    assert.equal(response.status, 303);
    assert.equal(location(response), DANKE);
    assert.deepEqual(mailsTo(CONTACT).map((mail) => mail.subject), ['Anmeldung: Fahrt 2028 – Anna Beispiel']);
  });

  it('#78 S4: öffnet ein Prüfprogramm den Link mehrmals, passiert nichts; danach kann die Person bestätigen', async () => {
    const site = setup();
    const link = await registerAnna(site);
    for (let i = 0; i < 3; i += 1) await site.open(link);
    assert.equal(mailsTo(CONTACT).length, 0);
    assert.ok(!remembered(), 'der Link ist nicht gemerkt');
    await confirmPage(await site.open(link));
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#78 S5: ein veränderter Link gilt beim Öffnen und beim Absenden als abgelaufen; Sebastian bekommt nichts', async () => {
    const site = setup();
    const changed = changedLink(await registerAnna(site));
    assert.equal(location(await site.open(changed)), ABGELAUFEN);
    assert.equal(location(await site.confirm(changed)), ABGELAUFEN);
    assert.equal(location(await site.confirm(`${ORIGIN}/anmeldung/bestaetigen`)), ABGELAUFEN);
    assert.equal(mailsTo(CONTACT).length, 0);
  });

  it('#78 S6: nach 25 Stunden geöffnet: gleich „abgelaufen“, ohne Knopf', async () => {
    const site = setup();
    const link = await registerAnna(site);
    clock = new Date(clock.getTime() + 25 * HOUR);
    assert.equal(location(await site.open(link)), ABGELAUFEN);
  });

  it('#78 S7: nach dem Bestätigen noch einmal geöffnet: gleich „Danke“, ohne Knopf und ohne zweite Mail', async () => {
    const site = setup();
    const link = await registerAnna(site);
    await site.confirm(link);
    assert.equal(location(await site.open(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#78 S8: läuft der Link zwischen Öffnen und Tippen ab, kommt „abgelaufen“ und keine Mail', async () => {
    const site = setup();
    const link = await registerAnna(site);
    clock = new Date(clock.getTime() + 24 * HOUR - 60_000);
    await confirmPage(await site.open(link));
    clock = new Date(clock.getTime() + 2 * 60_000);
    assert.equal(location(await site.confirm(link)), ABGELAUFEN);
    assert.equal(mailsTo(CONTACT).length, 0);
  });

  it('#78 S9: zweimal schnell getippt: beide Male „Danke“, Sebastian bekommt nur eine Mail', async () => {
    const site = setup();
    const link = await registerAnna(site);
    await confirmPage(await site.open(link));
    const pages = await Promise.all([site.confirm(link), site.confirm(link)]);
    assert.deepEqual(pages.map(location), [DANKE, DANKE]);
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('#78 S10: ist Resend beim Tippen nicht erreichbar, kommt die Fehlermeldung; später zeigt der Link wieder den Knopf und es klappt', async () => {
    const site = setup();
    const link = await registerAnna(site);
    resend.state.fail = true;
    assert.equal(location(await site.confirm(link)), FEHLER);
    resend.state.fail = false;
    await confirmPage(await site.open(link));
    assert.equal(location(await site.confirm(link)), DANKE);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  for (const missing of ['RESEND_API_KEY', 'REGISTRATION_SECRET', 'REGISTRATION_STORE']) {
    it(`#78 S11: fehlt ${missing} bei Cloudflare, zeigen Öffnen und Tippen die Fehlermeldung`, async () => {
      const link = await registerAnna(setup());
      const site = setup(OPEN, { [missing]: undefined });
      assert.equal(location(await site.open(link)), FEHLER);
      assert.equal(location(await site.confirm(link)), FEHLER);
      assert.equal(mailsTo(CONTACT).length, 0);
    });
  }
});

describe('Schutz vor Programmen', () => {
  it('ist das unsichtbare Feld ausgefüllt, geht keine Mail raus, die Seite sagt trotzdem „Fast geschafft“ (S7)', async () => {
    const response = await setup().submit({ ...anna, website: 'https://spam.example.org' });
    assert.equal(location(response), `${ORIGIN}/anmeldung/fast-geschafft`);
    assert.equal(resend.mails.length, 0);
  });

  it('die sechste Anmeldung innerhalb einer Stunde von derselben Verbindung wird abgelehnt (S8)', async () => {
    const site = setup();
    for (let i = 0; i < 5; i += 1) {
      assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung/fast-geschafft`);
      clock = new Date(clock.getTime() + 60_000);
    }
    const response = await site.submit();
    assert.equal(response.status, 303);
    assert.equal(location(response), `${ORIGIN}/anmeldung/zu-viele`);
    assert.equal(resend.mails.length, 5);
    assert.equal(location(await site.submit(anna, '198.51.100.7')), `${ORIGIN}/anmeldung/fast-geschafft`);
  });

  it('nach einer Stunde geht es von derselben Verbindung wieder (S8)', async () => {
    const site = setup();
    for (let i = 0; i < 5; i += 1) await site.submit();
    clock = new Date(clock.getTime() + HOUR + 60_000);
    assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung/fast-geschafft`);
    const lifetimes = [...store.entries.values()].map((entry) => entry.expirationTtl ?? Infinity);
    assert.ok(lifetimes.every((ttl) => ttl <= 24 * 60 * 60), `Lebensdauer: ${lifetimes.join(', ')}`);
  });
});

// Issue #79, Kommentar „Szenarien (21.12.2026)“: keine Mails mit eigenem Text und nicht in großer Menge. Die Nummern
// S1–S10 in diesem Block sind die aus #79, nicht die aus #8.
describe('Formular nicht für Mails an Fremde nutzbar (#79)', () => {
  const FAST_GESCHAFFT = `${ORIGIN}/anmeldung/fast-geschafft`;
  const ZU_VIELE = `${ORIGIN}/anmeldung/zu-viele`;
  const MINUTE = 60_000;

  /** Meldet `count` Leute an, jede von einer eigenen Verbindung und mit einer Minute Abstand; alle müssen durchkommen. */
  async function registerOthers(site: ReturnType<typeof setup>, count: number) {
    for (let i = 1; i <= count; i += 1) {
      const response = await site.submit({ ...anna, email: `person${i}@example.org` }, `198.51.100.${i}`);
      assert.equal(location(response), FAST_GESCHAFFT, `Anmeldung ${i}`);
      clock = new Date(clock.getTime() + MINUTE);
    }
  }

  it('#79 S1: die Mail an die Person beginnt mit „Hallo,“, nennt den Vornamen nicht und verlangt den Tipp auf „Anmeldung bestätigen“ (Wortlaut #78 Nr. 5)', async () => {
    const site = setup();
    const link = await registerAnna(site);
    const [mail] = resend.mails;
    assert.equal(mail.subject, 'Bitte bestätige deine Anmeldung: Fahrt 2028');
    assert.equal(
      mail.text,
      [
        'Hallo,',
        '',
        'du hast dich für „Fahrt 2028“ angemeldet. Bitte öffne diesen Link und tippe dort auf „Anmeldung bestätigen“:',
        '',
        link,
        '',
        'Der Link gilt 24 Stunden. Erst nach dem Tipp auf den Knopf kommt deine Anmeldung bei uns an.',
        '',
        'Hast du dich nicht angemeldet? Dann ignoriere diese Mail einfach; ohne Bestätigung passiert nichts.',
        '',
        'Viele Grüße',
        'Ski Club Piste&Prosecco',
      ].join('\n'),
    );
  });

  it('#79 S2: Sebastians Mail nennt Vorname und übrige Angaben wie bisher', async () => {
    const site = setup();
    await site.confirm(await registerAnna(site));
    const [mail] = mailsTo(CONTACT);
    assert.equal(mail.subject, 'Anmeldung: Fahrt 2028 – Anna Beispiel');
    for (const text of ['Vorname: Anna', 'Nachname: Beispiel', `Mail-Adresse: ${anna.email}`, `Handynummer: ${anna.phone}`, anna.message]) {
      assert.ok(mail.text.includes(text), text);
    }
  });

  it('#79 S3: 30 Anmeldungen in einer Stunde von verschiedenen Verbindungen: alle bekommen ihre Mail', async () => {
    await registerOthers(setup(), 30);
    assert.equal(resend.mails.length, 30);
  });

  it('#79 S4: Werbung im Vornamen kommt bei der fremden Adresse nicht an', async () => {
    await setup().submit({ ...anna, firstName: 'Gewinnspiel unter example.com', email: 'carla@example.org' });
    const [mail] = mailsTo('carla@example.org');
    assert.ok(mail.text.startsWith('Hallo,\n'));
    assert.doesNotMatch(`${mail.subject}\n${mail.text}`, /Gewinnspiel|example\.com/);
  });

  it('#79 S5: die 31. Anmeldung in einer Stunde wird abgelehnt, auch von einer neuen Verbindung; gespeichert sind nur Zeitpunkte', async () => {
    const site = setup();
    await registerOthers(site, 30);
    const response = await site.submit();
    assert.equal(response.status, 303);
    assert.equal(location(response), ZU_VIELE);
    assert.equal(resend.mails.length, 30);
    for (const [key, entry] of store.entries) {
      assert.ok((JSON.parse(entry.value) as unknown[]).every((time) => typeof time === 'number'), key);
      assert.equal(entry.expirationTtl, 60 * 60, key);
    }
  });

  it('#79 S6: die 6. Anmeldung einer Verbindung wird abgelehnt und zählt nicht zur Obergrenze für alle', async () => {
    const site = setup();
    for (let i = 0; i < 5; i += 1) assert.equal(location(await site.submit()), FAST_GESCHAFFT);
    assert.equal(location(await site.submit()), ZU_VIELE);
    await registerOthers(site, 25);
    assert.equal(resend.mails.length, 30);
    assert.equal(location(await site.submit(anna, '192.0.2.9')), ZU_VIELE);
  });

  it('#79 S7: eine Stunde nach der ältesten der 30 Anmeldungen geht es wieder, auch nach mehreren abgelehnten Versuchen', async () => {
    const site = setup();
    const start = clock.getTime();
    await registerOthers(site, 30);
    for (let i = 0; i < 6; i += 1) assert.equal(location(await site.submit()), ZU_VIELE);
    clock = new Date(start + HOUR - 1000);
    assert.equal(location(await site.submit()), ZU_VIELE);
    clock = new Date(start + HOUR);
    assert.equal(location(await site.submit()), FAST_GESCHAFFT);
    assert.equal(mailsTo(anna.email).length, 1);
  });

  it('#79 S8: 30 Formulare ohne Mail-Adresse zählen nicht', async () => {
    const site = setup();
    for (let i = 1; i <= 30; i += 1) assert.equal((await site.submit({ ...anna, email: '' }, `198.51.100.${i}`)).status, 400);
    await registerOthers(site, 29);
    assert.equal(location(await site.submit()), FAST_GESCHAFFT);
    assert.equal(mailsTo(anna.email).length, 1);
  });

  it('#79 S9: 30 vom unsichtbaren Feld abgefangene Anmeldungen zählen nicht', async () => {
    const site = setup();
    for (let i = 1; i <= 30; i += 1) await site.submit({ ...anna, website: 'https://spam.example.org' }, `198.51.100.${i}`);
    assert.equal(resend.mails.length, 0);
    await registerOthers(site, 29);
    assert.equal(location(await site.submit()), FAST_GESCHAFFT);
    assert.equal(mailsTo(anna.email).length, 1);
  });

  it('#79 S10: bei geschlossener Anmeldung geht es zu /anmeldung, und nichts wird gezählt', async () => {
    assert.equal(location(await setup({ open: false }).submit()), `${ORIGIN}/anmeldung`);
    assert.equal(store.entries.size, 0);
    assert.equal(resend.mails.length, 0);
  });

  // Cloudflare KV nimmt höchstens einen Schreibvorgang je Sekunde auf denselben Eintrag an und meldet sonst einen Fehler.
  it('#79 S3: melden sich zwei Leute in derselben Sekunde an, bekommen beide ihre Mail', async () => {
    const site = setup();
    const written = new Set<string>();
    const put = store.put;
    store.put = async (key, value, options) => {
      if (written.has(key)) throw new Error('429 Too Many Requests');
      written.add(key);
      return put(key, value, options);
    };
    duringWait = async () => written.clear();
    assert.equal(location(await site.submit()), FAST_GESCHAFFT);
    assert.equal(location(await site.submit({ ...anna, email: 'ben@example.org' }, '198.51.100.7')), FAST_GESCHAFFT);
    assert.equal(mailsTo('ben@example.org').length, 1);
    assert.ok(waits.length === 1 && waits[0] >= 1000, `gewartet: ${waits.join(', ')} ms`);
  });

  it('#79 S3: melden sich mehrere in derselben Sekunde an, versucht es das Programm bis zu dreimal noch einmal (unabhängige Prüfung, Befund 3)', async () => {
    const site = setup();
    const put = store.put;
    let conflicts = 3;
    store.put = async (key, value, options) => {
      if (key === 'alle' && conflicts > 0) {
        conflicts -= 1;
        throw new Error('429 Too Many Requests');
      }
      return put(key, value, options);
    };
    assert.equal(location(await site.submit()), FAST_GESCHAFFT);
    assert.equal(waits.length, 3);
    assert.ok(waits.every((ms) => ms >= 1000), `gewartet: ${waits.join(', ')} ms`);
    assert.equal(resend.mails.length, 1);
  });

  it('#79 S5: wird während der Pause der letzte Platz vergeben, kommt „zu viele“ (unabhängige Prüfung, Befund 2)', async () => {
    const site = setup();
    await registerOthers(site, 29);
    const put = store.put;
    store.put = async () => {
      throw new Error('429 Too Many Requests');
    };
    duringWait = async () => {
      store.put = put;
      const times = JSON.parse((await store.get('alle')) ?? '[]') as number[];
      await put('alle', JSON.stringify([...times, clock.getTime()]));
    };
    assert.equal(location(await site.submit()), ZU_VIELE);
    assert.equal(mailsTo(anna.email).length, 0);
    assert.equal((JSON.parse((await store.get('alle')) ?? '[]') as number[]).length, 30);
  });

  it('#79 S4: Werbung als Name vor der Mail-Adresse gilt als ungültige Adresse (unabhängige Prüfung, Befund 1)', async () => {
    for (const email of ['Gewinnspiel-unter-example.com<carla@example.org>', '"Gewinnspiel"carla@example.org', 'carla@example.org,ben.example.org', 'carla@example.org;ben.example.org']) {
      const response = await setup().submit({ ...anna, email });
      assert.equal(response.status, 400, email);
      assert.ok((await response.text()).includes('Bitte gib eine gültige Mail-Adresse ein.'), email);
    }
    assert.equal(resend.requests.length, 0);
    assert.equal(location(await setup().submit({ ...anna, email: "anna.o'neil+ski@mail.example.org" })), FAST_GESCHAFFT);
  });

  it('#79 S5: lässt sich die Anmeldung nicht mitzählen, geht auch keine Mail raus', async () => {
    const site = setup();
    store.put = async () => {
      throw new Error('429 Too Many Requests');
    };
    assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung/fehler`);
    assert.equal(resend.mails.length, 0);
  });
});

describe('Eingaben prüfen', () => {
  it('ein leeres Pflichtfeld zeigt „Bitte ausfüllen“, die Eingaben bleiben stehen, nichts wird verschickt (S12)', async () => {
    const response = await setup().submit({ ...anna, firstName: '', lastName: '  ' });
    assert.equal(response.status, 400);
    const html = await response.text();
    assert.equal(html.split('Bitte ausfüllen').length - 1, 2);
    assert.ok(html.includes(`value="${anna.email}"`));
    assert.ok(html.includes(anna.message));
    assert.ok(html.includes('<footer>Datenschutz</footer>'), 'der Rest der Seite bleibt');
    assert.equal(resend.mails.length, 0);
  });

  it('eine ungültige Mail-Adresse zeigt „Bitte gib eine gültige Mail-Adresse ein.“ (S12)', async () => {
    for (const email of ['anna', 'anna@', 'anna@example', 'anna @example.org', '']) {
      const response = await setup().submit({ ...anna, email });
      assert.equal(response.status, 400, email);
      const html = await response.text();
      assert.ok(html.includes(email ? 'Bitte gib eine gültige Mail-Adresse ein.' : 'Bitte ausfüllen'), email);
    }
    assert.equal(resend.mails.length, 0);
  });

  it('Eingaben mit spitzen Klammern erscheinen als Text, nicht als Teil der Seite', async () => {
    const response = await setup().submit({ ...anna, email: '', firstName: '<script>alert(1)</script>"' });
    const html = await response.text();
    assert.ok(!html.includes('<script>alert(1)'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;&quot;'));
  });
});

describe('Anmeldeschluss und geschlossene Anmeldung', () => {
  it('am Tag des Anmeldeschlusses ist die Anmeldung noch offen', async () => {
    clock = new Date('2027-09-30T23:30:00+02:00');
    const site = setup();
    assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung/fast-geschafft`);
    assert.ok((await (await site.get('/')).text()).includes('Jetzt anmelden'));
  });

  it('nach dem Anmeldeschluss schließt das Formular von selbst, auch der Knopf ist weg (S16)', async () => {
    clock = new Date('2027-10-01T00:00:30+02:00');
    const site = setup();
    const form = await (await site.get('/anmeldung')).text();
    assert.ok(form.includes('Die Anmeldung ist geschlossen.'));
    assert.ok(!form.includes('<form'));
    assert.ok(!form.includes('Fahrt 2028'));
    assert.ok(form.includes('<footer>Datenschutz</footer>'));
    const home = await (await site.get('/')).text();
    assert.ok(!home.includes('Jetzt anmelden'));
    assert.ok(home.includes('Willkommen'));
    const response = await site.submit();
    assert.equal(location(response), `${ORIGIN}/anmeldung`);
    assert.equal(resend.mails.length, 0);
  });

  it('ein vor dem Anmeldeschluss abgeschickter Link gilt danach noch bis zu 24 Stunden (S16)', async () => {
    clock = new Date('2027-09-30T22:00:00+02:00');
    const site = setup();
    const link = await registerAnna(site);
    clock = new Date('2027-10-01T09:00:00+02:00');
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.match(mailsTo(CONTACT)[0].subject, /Fahrt 2028/);
  });

  it('ist die Anmeldung geschlossen, wird nichts verschickt und die Seite bleibt, wie sie gebaut ist (S10)', async () => {
    const site = setup({ open: false });
    assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung`);
    assert.equal(resend.mails.length, 0);
    assert.equal(await (await site.get('/anmeldung')).text(), builtPages['/anmeldung']);
  });

  it('vor dem Anmeldeschluss liefert das Programm die gebauten Seiten unverändert aus', async () => {
    const site = setup();
    assert.equal(await (await site.get('/')).text(), builtPages['/']);
    assert.equal(await (await site.get('/anmeldung')).text(), builtPages['/anmeldung']);
  });
});

describe('Wenn Resend nicht erreichbar ist (S17)', () => {
  it('beim Absenden: Fehlermeldung, keine Mail', async () => {
    const site = setup();
    resend.state.fail = true;
    const response = await site.submit();
    assert.equal(location(response), `${ORIGIN}/anmeldung/fehler`);
    assert.equal(resend.mails.length, 0);
  });

  it('beim Bestätigen: Fehlermeldung, und der Link funktioniert später noch', async () => {
    const site = setup();
    const link = await registerAnna(site);
    resend.state.fail = true;
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/fehler`);
    resend.state.fail = false;
    assert.equal(location(await site.confirm(link)), `${ORIGIN}/anmeldung/danke`);
    assert.equal(mailsTo(CONTACT).length, 1);
  });

  it('bricht die Verbindung zu Resend ab, kommt dieselbe Fehlermeldung', async () => {
    const site = setup();
    globalThis.fetch = (async () => {
      throw new TypeError('Netzwerk weg');
    }) as typeof fetch;
    assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung/fehler`);
  });

  for (const missing of ['RESEND_API_KEY', 'REGISTRATION_SECRET', 'REGISTRATION_STORE']) {
    it(`fehlt ${missing} bei Cloudflare, kommt die Fehlermeldung statt einer kaputten Seite`, async () => {
      const site = setup(OPEN, { [missing]: undefined });
      assert.equal(location(await site.submit()), `${ORIGIN}/anmeldung/fehler`);
      assert.equal(resend.requests.length, 0);
    });
  }
});

// Vorschau (06.12.2026), Sebastian: „Den Anmeldebutton würde ich immer direkt zur nächsten Aktion stellen.“ Gewählt:
// Die Einstellungen nennen den Abschnitt der Fahrt; dort steht der Knopf am Ende (Kommentar „Vorschau“ in #34).
describe('Knopf am Abschnitt der Fahrt (Bau der Startseite)', () => {
  const settings = (value: object) => ({ 'src/content/registration.json': JSON.stringify(value) });

  it('steht am Ende des eingestellten Abschnitts, nach dessen Text, und nur dort', () => {
    const build = buildCopy({}, settings(OPEN));
    try {
      assert.equal(build.status, 0, build.output);
      const section = build.html.slice(build.html.indexOf('id="testfahrt"'));
      const end = section.indexOf('</section>');
      const button = section.indexOf('Jetzt anmelden');
      assert.ok(button > section.indexOf('Mehr dazu:'), 'nach dem Text des Abschnitts');
      assert.ok(button < end, 'im Abschnitt');
      assert.equal(build.html.split('Jetzt anmelden').length - 1, 1);
    } finally {
      build.remove();
    }
  });

  it('ohne Abschnitt der Fahrt oder mit unbekanntem Abschnitt bricht der Bau mit Hinweis ab', () => {
    for (const value of [{ ...OPEN, section: undefined }, { ...OPEN, section: 'gibt-es-nicht' }]) {
      const build = buildCopy({}, settings(value));
      try {
        assert.notEqual(build.status, 0);
        assert.match(build.output, /Abschnitt der Fahrt \("section"\)/);
      } finally {
        build.remove();
      }
    }
  });

  it('bei geschlossener Anmeldung steht kein Knopf auf der Startseite (S10)', () => {
    const build = buildCopy({}, settings({ open: false }));
    try {
      assert.equal(build.status, 0, build.output);
      assert.ok(!build.html.includes('Jetzt anmelden'));
    } finally {
      build.remove();
    }
  });
});
