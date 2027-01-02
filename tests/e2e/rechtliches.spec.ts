// Rauchtests für Impressum und Datenschutz (REC-01 bis REC-03, Issue #3, Szenarien S1–S11)
// mit WebKit in iPhone-Größe, gegen den lokalen Bau mit erfundenen Angaben.
import { expect, test, type Page } from '@playwright/test';
import { expectHomeLinkAtEnd } from '../support/home-link.ts';

const pages = ['/impressum', '/datenschutz'];

/**
 * Prüft, dass unten auf der Seite „Impressum · Datenschutz“ steht und beide Links zur richtigen Adresse führen.
 * Seit #4 steht daneben der Copyright-Hinweis; deshalb nur „enthält“ statt des ganzen Texts (Issue #4, 04.12.2026).
 */
async function expectLegalFooter(page: Page) {
  const footer = page.getByRole('contentinfo');
  await expect(footer).toContainText('Impressum · Datenschutz');
  await expect(footer.getByRole('link', { name: 'Impressum' })).toHaveAttribute('href', '/impressum');
  await expect(footer.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', '/datenschutz');
}

test('Impressum und Datenschutz sind von der Startseite aus verlinkt (S1)', async ({ page }) => {
  await page.goto('/');
  await expectLegalFooter(page);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Impressum' }).click();
  await expect(page).toHaveURL('/impressum');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Impressum');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Datenschutz' }).click();
  await expect(page).toHaveURL('/datenschutz');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datenschutz');
});

test('Impressum und Datenschutz sind auch von der Fehlerseite aus verlinkt (S1)', async ({ page }) => {
  await page.goto('/gibt-es-nicht');
  await expectLegalFooter(page);
});

test('Impressum nennt Verantwortlichen, Anschrift und Kontakt und gilt auch für Bingo (S2, S6, S11)', async ({ page }) => {
  await page.goto('/impressum');
  await expect(page).toHaveTitle('Impressum – Ski Club Piste&Prosecco');
  const main = page.getByRole('main');
  await expect(main).toContainText('Erika Musterfrau');
  await expect(main).toContainText('Musterstraße 1, 12345 Musterstadt');
  await expect(main.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
  await expect(main).toContainText('bingo.scpisteundprosecco.de');
  await expect(main).not.toContainText(/Telefon/i);
});

test('Datenschutz erklärt Bingo: was, wo, wie lange, mit Stand-Datum (S3)', async ({ page }) => {
  await page.goto('/datenschutz');
  await expect(page).toHaveTitle('Datenschutz – Ski Club Piste&Prosecco');
  await expect(page.getByRole('heading', { level: 2, name: 'Vereinsseite' })).toBeVisible();
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  await expect(bingo).toContainText(/Stand: \d{2}\.\d{2}\.\d{4}/);
  for (const text of ['Supabase', 'Frankfurt', 'Resend', 'Irland', 'USA', '30 Tage nach Spielende', 'Anzeigename', 'IP-Adresse und Browser', 'Erinnerungsmails']) {
    await expect(bingo).toContainText(text);
  }
});

// Issue #34 (Teil A von #8): neuer Abschnitt „Anmeldung zur Fahrt“, Akzeptanzkriterium „Datenschutzerklärung“.
test('Datenschutz erklärt die Anmeldung zur Fahrt: welche Angaben, Resend und Cloudflare, nur Sebastian, Löschung', async ({ page }) => {
  await page.goto('/datenschutz');
  const registration = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Anmeldung zur Fahrt' }) });
  await expect(registration.getByRole('link', { name: '/anmeldung' })).toHaveAttribute('href', '/anmeldung');
  for (const text of [
    'Vorname, Nachname und Mail-Adresse',
    'Handynummer und Nachricht',
    'Resend',
    'Cloudflare',
    'nur ich',
    'spätestens 3 Monate nach der Fahrt',
    '24 Stunden',
  ]) {
    await expect(registration).toContainText(text);
  }
  await expect(registration.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
});

// Issue #78, Nr. 6: Erst der Knopf schickt die Angaben ab, nicht das Öffnen des Links.
test('Datenschutz sagt, dass erst der Tipp auf „Anmeldung bestätigen“ die Angaben abschickt (#78)', async ({ page }) => {
  await page.goto('/datenschutz');
  const registration = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Anmeldung zur Fahrt' }) });
  await expect(registration.getByRole('listitem').filter({ hasText: 'Ablauf:' })).toContainText(
    'Erst wenn du den Link öffnest und dort auf „Anmeldung bestätigen“ tippst, schickt sie deine Angaben per Mail an mich. Tust du das nicht, kommt nichts bei mir an.',
  );
});

test('Datenschutz sagt, dass sich die Seite den Link erst nach dem Tipp auf den Knopf merkt (#78, unabhängige Prüfung, Befund 1)', async ({ page }) => {
  await page.goto('/datenschutz');
  const registration = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Anmeldung zur Fahrt' }) });
  const protection = registration.getByRole('listitem').filter({ hasText: 'Schutz vor Missbrauch:' });
  await expect(protection).toContainText(
    'Nach dem Tipp auf „Anmeldung bestätigen“ merkt sie sich bis zu 24 Stunden eine Kennung des Links ohne deine Angaben, damit ein zweiter Tipp keine zweite Mail auslöst.',
  );
  await expect(registration).not.toContainText('Klick auf den Link');
});

test('Datenschutz nennt die Kontaktadresse für eine Löschung (S4)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  await expect(bingo.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
  await expect(bingo).toContainText('schreib an kontakt@example.org');
  await expect(page.getByRole('main')).toContainText('Aufsichtsbehörde');
});

// Issue #81, Szenarien S1–S4 (Kommentar „Szenarien (21.12.2026)“): Bearbeitungsbereich wie seit #43, Dienste in den USA.
test('Datenschutz beschreibt den Bearbeitungsbereich, wie er seit #43 arbeitet (S1)', async ({ page }) => {
  await page.goto('/datenschutz');
  const club = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Vereinsseite' }) });
  const editor = club.getByRole('listitem').filter({ hasText: '/redaktion' });
  await expect(editor).toHaveCount(1);
  for (const text of [
    'zur Seite von GitHub',
    'IP-Adresse und die Anmeldung',
    'Programm der Seite bei Cloudflare',
    'mit deinem Zugang',
    'liest und schreibt mit dem Zugang der GitHub App',
    'den Tab schließt',
    'kein Cookie',
    'mit deinem GitHub-Namen öffentlich',
    'Art. 6 Abs. 1 lit. f DSGVO',
    '§ 25 Abs. 2 Nr. 2 TDDDG',
  ]) {
    await expect(editor).toContainText(text);
  }
  await expect(page.getByRole('main')).not.toContainText('spricht direkt mit GitHub');
});

test('Datenschutz nennt den Bearbeitungsbereich nicht als Ausnahme, die von fremden Servern lädt (S2)', async ({ page }) => {
  await page.goto('/datenschutz');
  const club = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Vereinsseite' }) });
  const noForeign = club.getByRole('listitem').filter({ hasText: 'lädt nichts von fremden Servern' });
  await expect(noForeign).toHaveCount(1);
  await expect(noForeign).not.toContainText('Ausnahme');
  await expect(noForeign).toContainText('Anmeldeseite von GitHub');
});

test('Datenschutz nennt an genau einer Stelle die Grundlage für Dienste in den USA, für die ganze Seite (S3)', async ({ page }) => {
  await page.goto('/datenschutz');
  await expect(page.getByRole('heading', { name: 'Dienste in den USA' })).toHaveCount(1);
  const usa = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Dienste in den USA' }) });
  for (const text of ['Cloudflare', 'GitHub', 'Resend', 'Supabase', 'EU-US Data Privacy Framework', 'Standardvertragsklauseln', 'Vereinsseite', 'Anmeldung zur Fahrt', 'Bingo']) {
    await expect(usa).toContainText(text);
  }
  await expect(usa).toContainText('Eine Kopie bekommst du auf Anfrage an kontakt@example.org.');
  await expect(usa.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
  const main = (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
  expect(main.split('Data Privacy Framework').length - 1).toBe(1);
  expect(main.split('Standardvertragsklauseln').length - 1).toBe(1);
});

// Das Stand-Datum prüfte hier bis #36 „04.12.2026“ (Bingo unverändert durch #81); seit #36 prüft es der Test zu dessen S3.
test('Datenschutz nennt die Grundlage für die USA nicht im Abschnitt „Bingo“, sondern danach, direkt vor „Deine Rechte“ (S4)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  await expect(bingo).not.toContainText('Data Privacy Framework');
  const headings = await page.getByRole('heading', { level: 2 }).allInnerTexts();
  expect(headings.indexOf('Dienste in den USA')).toBe(headings.indexOf('Deine Rechte') - 1);
  expect(headings.indexOf('Bingo')).toBeLessThan(headings.indexOf('Dienste in den USA'));
});

// Issue #36, Szenarien S1–S3 (Kommentar „Szenarien (07.12.2026)“): Abschnitt „Bingo“ nach sebivtt/bingo#37.
test('Datenschutz: Bingo speichert, wer aus einem Spiel entfernt wurde; nur der Ersteller sieht es; wie lange (S1)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  // Über die Überschrift gesucht: „entfernt“ und „Ersteller“ stehen seit #111 auch unter „Wie lange“.
  const removed = bingo.getByRole('listitem').filter({ has: page.getByText('Aus einem Spiel entfernt:', { exact: true }) });
  await expect(removed).toHaveCount(1);
  for (const text of [
    'speichert Bingo das',
    'Sehen kann das nur der Ersteller',
    'bis er dich wieder zulässt oder bis das Spiel oder dein Konto gelöscht wird',
  ]) {
    await expect(removed).toContainText(text);
  }
});

test('Datenschutz: Beim Austreten oder Entfernen sind Spielstände, Fotos und Videos sofort weg; „bis du um Löschung bittest“ gilt nur für das Übrige (S2)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  const howLong = bingo.getByRole('listitem').filter({ hasText: 'Wie lange:' });
  await expect(howLong).toContainText(
    'Trittst du aus einem Spiel aus oder wirst du entfernt, werden deine Spielstände, Fotos und Videos in diesem Spiel sofort gelöscht.',
  );
  await expect(howLong).toContainText('Alles Übrige, also Mail-Adresse, Anzeigename und deine übrigen Spielstände, bleibt, bis du um Löschung bittest.');
  await expect(bingo).not.toContainText('Mail-Adresse, Anzeigename und Spielstände bleiben, bis du um Löschung bittest');
});

// Bis #106 stand hier „22.12.2026“ (#36), bis #111 „29.12.2026“; das Datum wechselt mit jeder Änderung am Abschnitt.
// #111 und #107 fallen auf denselben Tag („30.12.2026“), ebenso #136 bis #140 („31.12.2026“, bis #142).
// #142 setzte „01.01.2027“, bis #151.
test('Datenschutz: Bei „Stand:“ im Abschnitt „Bingo“ steht das Datum der Änderung (#36 S3, #106 S5, #111 S3, #107 S5, #136 bis #140, #142 S5, #151)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  await expect(bingo).toContainText('Stand: 02.01.2027');
});

// Issue #106, Szenarien S1 bis S4 und S6 (Kommentare „Szenarien (29.12.2026)“ und „…, Ergänzung“): letzter Besuch und
// Bestätigungen nach sebivtt/bingo#8.
test.describe('Datenschutz zu letztem Besuch und Bestätigungen in Bingo (#106)', () => {
  /** Ein Punkt der Liste im Abschnitt „Bingo“, gefunden über seine fett gesetzte Überschrift. */
  function bingoItem(page: Page, title: string) {
    const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
    return bingo.getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) });
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/datenschutz');
  });

  test('Anna liest, dass Bingo ihren letzten Besuch speichert: wozu, wer ihn sieht, wie lange, Grund (S1)', async ({ page }) => {
    await expect(bingoItem(page, 'Letzter Besuch:')).toHaveText(
      'Letzter Besuch: Bingo speichert zu deinem Konto, wann du die App zuletzt geöffnet hast, um dir neue Bingos seit deinem letzten Besuch zu zeigen. ' +
        'Kein Mitspieler sieht den Zeitpunkt, auch nicht der Ersteller eines Spiels. Er wird mit deinem Konto gelöscht. ' +
        'Grund: mein berechtigtes Interesse, dir Neues im Spiel zu zeigen (Art. 6 Abs. 1 lit. f DSGVO).',
    );
    const titles = await page
      .locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) })
      .locator('li > strong')
      .allInnerTexts();
    expect(titles.indexOf('Letzter Besuch:')).toBe(titles.indexOf('Aus einem Spiel entfernt:') + 1);
  });

  test('Ben liest, dass alle die Bitte um Bestätigung sehen, den Zeugen aber nur, wer gefragt hat, und der Zeuge selbst (S2)', async ({ page }) => {
    await expect(bingoItem(page, 'Was:')).toContainText(
      'sehen alle Mitspieler deines Spiels. Bittest du um eine Bestätigung, sehen auch das alle Mitspieler deines Spiels; ' +
        'wen du als Zeugen nennst, sieht nur diese Person.',
    );
  });

  test('Carla liest, wer ihren Namen sieht, wenn sie ablehnt, und dass den Grund nur sieht, wer gefragt hat (S3)', async ({ page }) => {
    await expect(bingoItem(page, 'Was:')).toContainText(
      'Bestätigst du oder lehnst du ab, sieht deinen Namen, wer gefragt hat, und wer danach noch antworten will. ' +
        'Schreibst du beim Ablehnen einen Grund dazu, sieht ihn nur, wer gefragt hat.',
    );
  });

  test('Zeuge und Ablehnungsgrund sind als freiwillig genannt, nicht als nötig zum Mitspielen (unabhängige Prüfung, Befund 1)', async ({ page }) => {
    await expect(bingoItem(page, 'Was:')).toContainText(
      'Den Zeugen und den Ablehnungsgrund gibst du freiwillig an. Grund: Ohne diese Angaben kannst du nicht mitspielen',
    );
  });

  test('Ben liest, was nach Austritt oder Entfernen bleibt: bestätigte Felder ohne seinen Namen, der Ablehnungsgrund, bis neu gefragt wird (S4)', async ({ page }) => {
    await expect(bingoItem(page, 'Wie lange:')).toContainText(
      'in diesem Spiel sofort gelöscht. Felder, die du anderen bestätigt hast, bleiben erledigt, aber ohne deinen Namen. ' +
        'Dein Name verschwindet auch bei Feldern, die du abgelehnt hast oder bei denen du als Zeuge genannt bist. ' +
        'Hast du beim Ablehnen einen Grund geschrieben, bleibt er ohne deinen Namen gespeichert, bis neu gefragt wird.',
    );
  });

  test('Carla liest, dass dasselbe gilt, wenn ihr Konto gelöscht wird (S6)', async ({ page }) => {
    await expect(bingoItem(page, 'Wie lange:')).toContainText(
      'bis neu gefragt wird. All das gilt auch, wenn dein Konto gelöscht wird.',
    );
  });
});

// Issue #111, Szenarien S1 und S2 (Kommentar „Szenarien (30.12.2026)“): Mit dem Konto eines Erstellers verschwinden seine
// Spiele für alle. S3 prüft der Test zu „Stand:“ oben.
test.describe('Datenschutz zum gelöschten Konto eines Erstellers in Bingo (#111)', () => {
  /** Der Punkt „Wie lange“ im Abschnitt „Bingo“. */
  function howLong(page: Page) {
    const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
    return bingo.getByRole('listitem').filter({ has: page.getByText('Wie lange:', { exact: true }) });
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/datenschutz');
  });

  test('Anna liest, dass mit den Spielen eines gelöschten Erstellers auch ihre Spielstände, Fotos und Videos verschwinden (S1)', async ({ page }) => {
    await expect(howLong(page)).toContainText('Damit verschwinden dort auch die Spielstände, Fotos und Videos aller Mitspieler.');
  });

  test('Tom liest als Ausnahme direkt nach „bis du um Löschung bittest“, dass alle seine Spiele gelöscht werden, laufende wie beendete (S2)', async ({ page }) => {
    await expect(howLong(page)).toContainText(
      'bis du um Löschung bittest. Ausnahme: Wird das Konto eines Erstellers gelöscht, werden auch alle Spiele gelöscht, ' +
        'die er angelegt hat, laufende wie beendete.',
    );
  });
});

// Issue #107, Szenarien S1 bis S4 und G4 (Kommentar „Szenarien (30.12.2026)“): nächtliche Sicherung nach sebivtt/bingo#23.
// S5 prüft der Test zu „Stand:“ oben.
test.describe('Datenschutz zur nächtlichen Sicherung von Bingo (#107)', () => {
  /** Der Abschnitt mit dieser Überschrift. */
  function section(page: Page, name: string) {
    return page.locator('section', { has: page.getByRole('heading', { level: 2, name, exact: true }) });
  }

  /** Ein Punkt der Liste im Abschnitt „Bingo“, gefunden über seine fett gesetzte Überschrift. */
  function bingoItem(page: Page, title: string) {
    return section(page, 'Bingo').getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) });
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/datenschutz');
  });

  test('Anna liest direkt nach „Wo“, dass die Sicherung bei Supabase in Frankfurt entsteht; GitHub kommt bei Bingo nicht vor (S1)', async ({ page }) => {
    await expect(bingoItem(page, 'Sicherung:')).toContainText(
      'Sicherung: Damit keine Spielstände verloren gehen, entsteht jede Nacht eine Sicherung ohne Fotos und Videos; ' +
        'deine Mail-Adresse ist darin enthalten. Sie entsteht bei Supabase in Frankfurt, wo die Daten ohnehin liegen.',
    );
    const titles = await section(page, 'Bingo').locator('li > strong').allInnerTexts();
    expect(titles.indexOf('Sicherung:')).toBe(titles.indexOf('Wo:') + 1);
    await expect(section(page, 'Bingo')).not.toContainText('GitHub');
  });

  test('Anna liest, dass die Sicherung danach 30 Tage nicht öffentlich in der EU bei Cloudflare liegt, und warum (S2)', async ({ page }) => {
    const backup = bingoItem(page, 'Sicherung:');
    await expect(backup).toContainText(
      'Danach liegt sie nicht öffentlich bei Cloudflare, in einem auf die EU festgelegten Speicher, und wird nach 30 Tagen gelöscht.',
    );
    await expect(backup).toContainText(
      'Grund: mein berechtigtes Interesse, Spielstände vor Verlust zu schützen (Art. 6 Abs. 1 lit. f DSGVO).',
    );
  });

  test('Ben liest, dass Gelöschtes spätestens 30 Tage später auch aus den Sicherungen verschwunden ist (S3)', async ({ page }) => {
    await expect(bingoItem(page, 'Sicherung:')).toContainText(
      'Was bei Bingo gelöscht wird, ist deshalb spätestens 30 Tage später auch aus den Sicherungen verschwunden.',
    );
  });

  test('Carla liest unter „Dienste in den USA“ die Sicherung bei Cloudflare, bei GitHub nur den Bearbeitungsbereich (S4)', async ({ page }) => {
    await expect(section(page, 'Dienste in den USA')).toContainText(
      'Cloudflare (liefert die Seiten aus, führt ihr Programm aus, leitet Mails weiter und speichert die nächtliche ' +
        'Sicherung von Bingo in der EU), GitHub (Bearbeitungsbereich), Resend',
    );
  });

  test('Die Sicherung steht bei Bingo nur in ihrem eigenen Punkt, nicht mehr unter „Wie lange“ (G4)', async ({ page }) => {
    await expect(section(page, 'Bingo').getByRole('listitem').filter({ hasText: /Sicherung/ })).toHaveCount(1);
    await expect(bingoItem(page, 'Wie lange:')).not.toContainText('Sicherung');
  });
});

// Issues #136 bis #140, je Kommentar „Szenarien (31.12.2026)“: Warteschlange ohne Netz, Mitteilungen über Apple,
// Erinnerungsmails, Kopieren und Zurückspielen einer Sicherung in Bingo. Das Datum prüft der Test zu „Stand:“ oben.
test.describe('Datenschutz zu Neuem in Bingo (#136 bis #140)', () => {
  /** Der Abschnitt mit dieser Überschrift. */
  function section(page: Page, name: string) {
    return page.locator('section', { has: page.getByRole('heading', { level: 2, name, exact: true }) });
  }

  /** Ein Punkt der Liste im Abschnitt „Bingo“, gefunden über seine fett gesetzte Überschrift. */
  function bingoItem(page: Page, title: string) {
    return section(page, 'Bingo').getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) });
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/datenschutz');
  });

  test('Carla liest, dass ohne Netz Gemachtes bis zum Senden auf ihrem Handy wartet und niemand sonst es sieht (#136, S1)', async ({ page }) => {
    await expect(bingoItem(page, 'Im Browser:')).toContainText(
      'damit du auch ohne Netz spielen kannst. Was du ohne Netz abhakst, aufnimmst oder anfragst, wartet dort, bis es gesendet ist; ' +
        'so lange sieht es niemand außer dir.',
    );
  });

  test('Anna liest, was mit nicht mehr angenommenen Fotos und Videos geschieht, Ben, dass Abmelden alles Wartende löscht (#136, S2, G1, G2)', async ({ page }) => {
    await expect(bingoItem(page, 'Im Browser:')).toContainText(
      'Kann es nicht mehr angenommen werden, etwa weil es zu spät ankommt oder du nicht mehr mitspielst, bleiben Fotos und Videos nur auf ' +
        'deinem Handy, bis du sie sicherst oder verwirfst. Beim Abmelden wird all das gelöscht. All das ist technisch nötig, ' +
        'dafür brauchst du nicht einzuwilligen (§ 25 Abs. 2 Nr. 2 TDDDG).',
    );
  });

  test('Carla liest vor dem Einschalten, was Bingo für Mitteilungen speichert, was Apple erfährt, wann es gelöscht wird und wie sie es zurücknimmt (#137, S1 bis S3, G1)', async ({ page }) => {
    await expect(bingoItem(page, 'Mitteilungen aufs Handy:')).toHaveText(
      'Mitteilungen aufs Handy: Nur wenn du sie einschaltest, speichert Bingo eine Zustelladresse deines Geräts. ' +
        'Änderst du, welche Mitteilungen du aus einem Spiel möchtest, speichert Bingo auch das. ' +
        'Zugestellt werden sie über Apple, ein US-Unternehmen. Apple erfährt dabei die Zustelladresse, den Zeitpunkt und dass die ' +
        'Mitteilung von Bingo kommt; der Inhalt (Namen, Aufgabe und Spieltitel) ist verschlüsselt. ' +
        'Die Zustelladresse löscht Bingo, wenn du dich abmeldest oder dein Konto gelöscht wird, sonst, sobald Apple meldet, dass dein ' +
        'Gerät keine Mitteilungen mehr annimmt. Grund: deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO); du kannst sie jederzeit in den ' +
        'Einstellungen deines iPhones oder iPads zurücknehmen.',
    );
  });

  test('Carla liest unter „Dienste in den USA“, was Apple macht und dass es mit Apple keinen eigenen Vertrag gibt (#137, S4, V1)', async ({ page }) => {
    const usa = section(page, 'Dienste in den USA');
    await expect(usa).toContainText(
      'Supabase (speichert die Daten von Bingo in Frankfurt) und Apple (stellt die Mitteilungen von Bingo zu).',
    );
    await expect(usa).toContainText(
      'Mit Apple habe ich keinen eigenen Vertrag: Apple stützt sich nach eigenen Angaben ebenfalls auf die Standardklauseln der EU; ' +
        'eine Kopie davon bekommst du bei Apple.',
    );
  });

  test('Ben liest, dass Resend die Mails selbst speichert, was in den Erinnerungsmails steht und was Bingo sich dazu merkt (#138, S1, S2)', async ({ page }) => {
    await expect(bingoItem(page, 'Wo:')).toContainText(
      'die verschickten Mails mit deiner Adresse speichert Resend 30 Tage in den USA. ' +
        'In den Erinnerungsmails stehen der Titel des Spiels und, wer gewonnen hat. Bingo merkt sich, welche Erinnerung du schon ' +
        'bekommen hast, damit jede nur einmal kommt; das sieht kein Mitspieler, und es wird mit dem Spiel oder deinem Konto gelöscht.',
    );
  });

  test('Ben liest, was sich in ein neues Spiel kopieren lässt, wer es dort sieht, dass die Kopie bleibt und was nicht mitkommt (#139, S1, S2, G1)', async ({ page }) => {
    await expect(bingoItem(page, 'Was:')).toContainText(
      '(Art. 6 Abs. 1 lit. b DSGVO). Titel, Aufgaben und Einstellungen eines Spiels kann jeder, der die Aufgaben sehen darf, in ein ' +
        'eigenes neues Spiel kopieren. Dort sehen sie dessen Mitspieler, und die Kopie bleibt, auch wenn das erste Spiel gelöscht wird. ' +
        'Spielstände, Fotos und Videos werden nicht kopiert.',
    );
  });

  test('Ben liest, dass eine Sicherung zum Zurückspielen kurz auf Sebastians Rechner liegt (#140, S1)', async ({ page }) => {
    await expect(bingoItem(page, 'Sicherung:')).toContainText(
      'Muss ich eine Sicherung zurückspielen, liegt sie dafür kurz auf meinem Rechner. Grund:',
    );
  });
});

// Issue #142, Szenarien S1 bis S4 (Kommentar „Szenarien (01.01.2027)“): Der Betreiber sieht alles, was Bingo bei Supabase
// speichert. S5 prüft der Test zu „Stand:“ oben, S6 der Test zur iPhone-Breite unten.
test.describe('Datenschutz zu dem, was der Betreiber von Bingo sieht (#142)', () => {
  /** Der Abschnitt „Bingo“. */
  function bingoSection(page: Page) {
    return page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo', exact: true }) });
  }

  /** Ein Punkt der Liste im Abschnitt „Bingo“, gefunden über seine fett gesetzte Überschrift. */
  function bingoItem(page: Page, title: string) {
    return bingoSection(page).getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) });
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/datenschutz');
  });

  test('Anna liest unter „Was“, dass kein Mitspieler ihre Mail-Adresse sieht, nur Sebastian als Betreiber (S1)', async ({ page }) => {
    await expect(bingoItem(page, 'Was:')).toContainText(
      'Was: Zum Anmelden deine Mail-Adresse; die sieht kein Mitspieler, nur ich als Betreiber. Bei der Anmeldung speichert Supabase',
    );
    await expect(page.getByRole('main')).not.toContainText('die siehst nur du');
  });

  test('Ben liest direkt nach „Was“, was Sebastian als Betreiber einsehen kann und dass er nur nachsieht, wenn es nötig ist (S2)', async ({ page }) => {
    await expect(bingoItem(page, 'Was ich als Betreiber sehe:')).toHaveText(
      'Was ich als Betreiber sehe: Ich kann alles einsehen, was Bingo bei Supabase speichert, auch Mail-Adressen, Fotos, Videos, ' +
        'Zeugen und Ablehnungsgründe. Das gilt auch dort, wo hier steht, dass es nur bestimmte Mitspieler sehen. ' +
        'Ich sehe nur nach, wenn es nötig ist, zum Beispiel bei einer Störung oder wenn du um Löschung bittest.',
    );
    const titles = await bingoSection(page).locator('li > strong').allInnerTexts();
    expect(titles.indexOf('Was ich als Betreiber sehe:')).toBe(titles.indexOf('Was:') + 1);
  });

  test('Carla liest die „nur“-Sätze zu Zeuge, Ablehnungsgrund und Entfernen weiter, und dass Sebastian es trotzdem einsehen kann (S3, S4)', async ({ page }) => {
    await expect(bingoItem(page, 'Was:')).toContainText('wen du als Zeugen nennst, sieht nur diese Person.');
    await expect(bingoItem(page, 'Was:')).toContainText('sieht ihn nur, wer gefragt hat.');
    await expect(bingoItem(page, 'Aus einem Spiel entfernt:')).toContainText('Sehen kann das nur der Ersteller.');
    await expect(bingoItem(page, 'Was ich als Betreiber sehe:')).toContainText(
      'Das gilt auch dort, wo hier steht, dass es nur bestimmte Mitspieler sehen.',
    );
  });
});

// Issue #151 („Szenarien: keine.“, Wortlaut im Text des Issues): angefangene Videos nach sebivtt/bingo#74. Das Datum prüft
// der Test zu „Stand:“ oben.
test('Carla liest unter „Wo“ direkt nach Supabase und Cloudflare, was mit dem angekommenen Teil eines abgebrochenen Videos geschieht (#151)', async ({ page }) => {
  await page.goto('/datenschutz');
  const bingo = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Bingo' }) });
  const where = bingo.getByRole('listitem').filter({ has: page.getByText('Wo:', { exact: true }) });
  await expect(where).toContainText(
    'Die App selbst liefert Cloudflare aus, wie die Vereinsseite. Bricht das Hochladen eines Videos ab, bleibt der ' +
      'angekommene Teil bei Supabase, damit es dort weitergehen kann. Kein Mitspieler kann ihn ansehen. Wird das Video ' +
      'nicht fertig, löscht Supabase den Teil automatisch; eine feste Frist dafür nennt Supabase nicht. Die Anmelde-Mails',
  );
  // Ein eigener Absatz, nicht an den Satz davor angehängt.
  await expect(where.getByRole('paragraph').first()).toHaveText(/^\s*Bricht das Hochladen .* nennt Supabase nicht\.\s*$/s);
});

// Issue #143, Szenarien S1 bis S3, S5, G1 bis G4 (Kommentar „Szenarien (01.01.2027)“): Links zu den Abschnitten und kurze
// Absätze. S4 prüft tests/e2e/anmeldung.spec.ts, V2 der Test zu „Stand:“ oben. V1 (kein Wort geändert) ist ein einmaliger
// Vergleich mit dem Stand davor; das Ergebnis steht im Pull Request.
/** Die fünf Links in der Reihenfolge der Seite; ihre Adressen sind fest (docs/entscheidungen.md, Eintrag zu #143). */
const sectionLinks = [
  { name: 'Vereinsseite', hash: '#vereinsseite' },
  { name: 'Anmeldung zur Fahrt', hash: '#anmeldung' },
  { name: 'Bingo', hash: '#bingo' },
  { name: 'Dienste in den USA', hash: '#usa' },
  { name: 'Deine Rechte', hash: '#rechte' },
];

/** Die Links unter „Direkt zum Abschnitt:“. */
const sectionNav = (page: Page) => page.getByRole('navigation', { name: 'Direkt zum Abschnitt:' });

/** Prüft, dass die Überschrift des Abschnitts zu sehen ist und die Seite dafür gesprungen ist. */
async function expectAtSection(page: Page, { name, hash }: { name: string; hash: string }) {
  await expect(page).toHaveURL(`/datenschutz${hash}`);
  await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
}

test.describe('Datenschutz: Links zu den Abschnitten und kurze Absätze (#143)', () => {
  test('Anna sieht nach dem Einleitungssatz „Direkt zum Abschnitt:“ und genau fünf Links untereinander in der Reihenfolge der Seite (S2)', async ({ page }) => {
    await page.goto('/datenschutz');
    const nav = sectionNav(page);
    await expect(nav.getByText('Direkt zum Abschnitt:', { exact: true })).toBeVisible();
    const links = nav.getByRole('link');
    await expect(links).toHaveText(sectionLinks.map(({ name }) => name));
    expect(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual(sectionLinks.map(({ hash }) => hash));
    const tops = await links.evaluateAll((all) => all.map((link) => link.getBoundingClientRect().top));
    for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1]);

    const headings = await page.getByRole('heading', { level: 2 }).allInnerTexts();
    expect(headings).toEqual(['Wer verantwortlich ist', ...sectionLinks.map(({ name }) => name)]);
    const navTop = (await nav.boundingBox())!.y;
    expect(navTop).toBeGreaterThan((await page.getByText('Hier steht, welche Daten').boundingBox())!.y);
    expect(navTop).toBeLessThan((await page.getByRole('heading', { name: 'Wer verantwortlich ist' }).boundingBox())!.y);
  });

  for (const link of sectionLinks) {
    test(`Ein Tipp auf „${link.name}“ führt zu diesem Abschnitt (S1, S2)`, async ({ page }) => {
      await page.goto('/datenschutz');
      await sectionNav(page).getByRole('link', { name: link.name, exact: true }).click();
      await expectAtSection(page, link);
    });

    test(`/datenschutz${link.hash} öffnet direkt den Abschnitt „${link.name}“ (S3)`, async ({ page }) => {
      await page.goto(`/datenschutz${link.hash}`);
      await expectAtSection(page, link);
    });
  }

  test('Ben landet so, dass die Überschrift „Bingo“ oben auf dem Bildschirm steht (S1)', async ({ page }) => {
    await page.goto('/datenschutz');
    await sectionNav(page).getByRole('link', { name: 'Bingo' }).click();
    await expect(page).toHaveURL('/datenschutz#bingo');
    const { y } = (await page.getByRole('heading', { level: 2, name: 'Bingo', exact: true }).boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThan(100);
  });

  test('Kein Absatz und kein Listenpunkt ohne Absätze hat mehr als 60 Wörter (S5)', async ({ page }) => {
    await page.goto('/datenschutz');
    const blocks = await page.getByRole('main').evaluate((main) => {
      // Jeder Text zählt zum nächsten Element, das einen eigenen Block bildet; so zählt bei einem Punkt mit Absätzen
      // der Text vor dem ersten Absatz für sich.
      const texts = new Map<Element, string>();
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        let block = walker.currentNode.parentElement!;
        while (getComputedStyle(block).display === 'inline') block = block.parentElement!;
        texts.set(block, (texts.get(block) ?? '') + walker.currentNode.textContent);
      }
      return [...texts.values()].map((text) => text.trim());
    });
    expect(blocks.length).toBeGreaterThan(20);
    const tooLong = blocks
      .map((text) => ({ words: text.split(/\s+/).length, start: text.slice(0, 60) }))
      .filter(({ words }) => words > 60);
    expect(tooLong).toEqual([]);
  });

  test('Unter „Wie lange“ steht im selben Absatz, dass der Name nur nach Austritt oder Entfernen verschwindet (unabhängige Prüfung, Befund 1)', async ({ page }) => {
    await page.goto('/datenschutz');
    const paragraph = page.getByRole('paragraph').filter({ hasText: 'bleiben erledigt, aber ohne deinen Namen' });
    await expect(paragraph).toHaveCount(1);
    await expect(paragraph).toContainText('Trittst du aus einem Spiel aus oder wirst du entfernt');
  });

  test('Carla erreicht alle fünf Links mit der Tastatur und sieht, welcher ausgewählt ist (G2)', async ({ page }) => {
    await page.goto('/datenschutz');
    const links = sectionNav(page).getByRole('link');
    await expect(links).toHaveCount(5);
    const reached: string[] = [];
    // Davor liegt nur das Logo; zehn Schritte reichen sicher.
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const element = document.activeElement!;
        return { hash: element.getAttribute('href') ?? '', outline: getComputedStyle(element).outlineStyle };
      });
      if (!focused.hash.startsWith('#')) continue;
      expect(focused.outline).toBe('solid');
      reached.push(focused.hash);
    }
    expect(reached).toEqual(sectionLinks.map(({ hash }) => hash));
  });

  test('Auch auf einem schmalen iPhone (320 Pixel) muss Anna nicht seitlich wischen (G3)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/datenschutz');
    await expect(sectionNav(page).getByRole('link')).toHaveCount(5);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  for (const path of ['/datenschutz', '/datenschutz#gibt-es-nicht']) {
    test(`${path} beginnt am Seitenanfang, ohne Fehlermeldung (G4)`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(errors).toEqual([]);
    });
  }
});

for (const path of pages) {
  test(`${path} endet mit dem Link „Zur Startseite“ (#128, Kommentar „Szenarien (30.12.2026)“, S4)`, async ({ page }) => {
    await page.goto(path);
    await expectHomeLinkAtEnd(page);
  });

  test(`${path} passt in iPhone-Breite ohne seitliches Wischen (S5)`, async ({ page }) => {
    expect((await page.goto(path))?.status()).toBe(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test(`${path} lädt nichts von fremden Servern und setzt keine Cookies (S8)`, async ({ page, context, baseURL }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL ?? '').origin && url.protocol !== 'data:') foreign.push(request.url());
    });
    expect((await page.goto(path, { waitUntil: 'networkidle' }))?.status()).toBe(200);
    expect(foreign).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
}

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const path of pages) {
    test(`${path} ist vollständig lesbar (S10)`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('main')).toContainText('Erika Musterfrau');
      await expectLegalFooter(page);
    });
  }

  for (const link of sectionLinks) {
    test(`Tom kommt auch ohne JavaScript über „${link.name}“ zum Abschnitt (#143, G1)`, async ({ page }) => {
      await page.goto('/datenschutz');
      await sectionNav(page).getByRole('link', { name: link.name, exact: true }).click();
      await expect(page).toHaveURL(`/datenschutz${link.hash}`);
      await expect(page.getByRole('heading', { level: 2, name: link.name, exact: true })).toBeInViewport({ ratio: 1 });
    });
  }
});
