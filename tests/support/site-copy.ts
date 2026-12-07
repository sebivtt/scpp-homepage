// Baut eine Kopie der Seite mit erfundenen Abschnitten, ohne die echten Inhalte anzufassen. Genutzt von den Bau-Tests
// (tests/unit/abschnitte.test.ts, tests/unit/bilder.test.ts), den Rauchtests zu Bildern und zur Anmeldung und als
// Testseite aller Rauchtests (tests/support/test-site.ts), weil genau der Bau entscheidet, was online geht.
// Die echten Abschnitte kommen in keinem Test vor: Was unter /redaktion geändert werden darf, darf keinen Test rot
// machen (#41). Ob sie sich bauen lassen, prüft der Schritt „Bau mit den echten Inhalten“ in pruefungen.yml.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { deflateSync } from 'node:zlib';

const root = join(import.meta.dirname, '..', '..');
const sectionsDir = join('src', 'content', 'sections');

/** Ergebnis eines Baus: Rückgabewert, Ausgabe von Astro, fertige Startseite und Ordner der Kopie. */
export interface CopyBuild {
  status: number | null;
  output: string;
  html: string;
  /** Ordner mit dem fertigen Bau (`dist`); nur bei erfolgreichem Bau gefüllt. */
  dist: string;
  /** Löscht die Kopie wieder. */
  remove: () => void;
}

/**
 * Kopiert die Seite in einen leeren Ordner und baut sie. Statt der echten Abschnitte stehen dort die erfundenen aus
 * `testSectionFiles`, dazu und darüber die angegebenen Dateien (Namen relativ zum Ordner der Abschnitte, z. B.
 * `bilder/berg.png`); mit `onlyGiven` nur die angegebenen. Die Anmeldung ist geschlossen. `rootFiles` sind weitere
 * Dateien relativ zum Repo, z. B. die Einstellungen der Anmeldung `src/content/registration.json` (#34).
 */
export function buildCopy(
  files: Record<string, string | Uint8Array>,
  rootFiles: Record<string, string> = {},
  options: { onlyGiven?: boolean } = {},
): CopyBuild {
  const dir = mkdtempSync(join(tmpdir(), 'scpp-abschnitte-'));
  for (const entry of ['src', 'public', 'astro.config.mjs', 'tsconfig.json', 'package.json']) {
    if (existsSync(join(root, entry))) cpSync(join(root, entry), join(dir, entry), { recursive: true });
  }
  // Echte Inhalte raus: Abschnitte und Einstellungen der Anmeldung lassen sich unter /redaktion ändern (#41, #35).
  rmSync(join(dir, sectionsDir), { recursive: true, force: true });
  writeFileSync(join(dir, 'src', 'content', 'registration.json'), JSON.stringify({ open: false }));
  // Pakete einzeln verlinken statt des ganzen Ordners: So legt Astro seinen Zwischenspeicher (node_modules/.astro)
  // in der Kopie an und nicht im echten Checkout (unabhängige Prüfung zu #22).
  mkdirSync(join(dir, 'node_modules'));
  for (const name of readdirSync(join(root, 'node_modules'))) {
    if (name !== '.astro') symlinkSync(join(root, 'node_modules', name), join(dir, 'node_modules', name));
  }
  for (const [name, content] of Object.entries(options.onlyGiven ? files : { ...testSectionFiles(), ...files })) {
    const path = join(dir, sectionsDir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  for (const [name, content] of Object.entries(rootFiles)) writeFileSync(join(dir, name), content);
  const result = spawnSync(process.execPath, [join(root, 'node_modules', 'astro', 'bin', 'astro.mjs'), 'build'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, IMPRINT_REQUIRED: '' },
  });
  const output = `${result.stdout}\n${result.stderr}`;
  const dist = join(dir, 'dist');
  const html = result.status === 0 ? readFileSync(join(dist, 'index.html'), 'utf8') : '';
  return { status: result.status, output, html, dist, remove: () => rmSync(dir, { recursive: true, force: true }) };
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Ein Abschnitt einer PNG-Datei mit Typ, Inhalt und Prüfsumme (für Testbilder mit Zusatzangaben, #33). */
export function pngChunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/**
 * Ein erfundenes Testbild im Format PNG: eine Fläche in einer Farbe, mit einem dunklen Streifen oben, damit man
 * Hoch- und Querformat erkennt. Selbst erzeugt, damit kein echtes Foto ins Repo kommt.
 */
export function testPng(width: number, height: number, rgb: [number, number, number] = [120, 160, 200]): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 Bit je Farbe, RGB, ohne Zeilensprung
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y += 1) {
    const color = y < height / 10 ? [40, 40, 60] : rgb;
    const row = Buffer.alloc(1 + width * 3);
    for (let x = 0; x < width; x += 1) row.set(color, 1 + x * 3);
    rows.push(row);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.concat(rows))),
    pngChunk('IEND', new Uint8Array()),
  ]);
}

/** Eine Abschnitts-Datei mit Überschrift, Position und Text. */
export function sectionFile(title: string, position: number, text: string) {
  return `---\ntitle: ${title}\nposition: ${position}\n---\n\n${text}\n`;
}

/** Überschriften der erfundenen Abschnitte, in der Reihenfolge der Startseite; der letzte ist „Pisten-Bingo“ (`bingo.md`). */
export const testTitles = ['Willkommen', 'Testfahrt 2099', 'Testspiel'];

/**
 * Erfundene Abschnitte für alle Tests (#41): drei Abschnitte wie auf der echten Seite, der letzte mit der festen
 * Kennung `bingo`, dazu ein Link, ein Bild und eine Erklärung im Kopf einer Datei. Namen relativ zum Ordner der
 * Abschnitte. Wortlaut, Überschriften und Bild sind frei erfunden und dürfen sich nie nach den echten richten.
 */
export function testSectionFiles(): Record<string, string | Uint8Array> {
  return {
    'willkommen.md': sectionFile(testTitles[0], 10, 'Wir sind ein erfundener Club für die Tests.\n\nMitfahren kann, wer eingeladen wird.'),
    'testfahrt.md': sectionFile(
      testTitles[1],
      20,
      'Die erfundene Fahrt führt ins Testgebiet.\n\n![Blick ins Testtal](bilder/testtal.png)\n\nMehr dazu: [Testgebiet](https://example.org/testgebiet)',
    ),
    'bingo.md': `---\n# Erfundene Erklärung im Kopf der Datei.\ntitle: ${testTitles[2]}\nposition: 1000\n---\n\nEin erfundenes Spiel für die Fahrt.\n\n[Zum Testspiel](https://example.org/testspiel)\n`,
    'bilder/testtal.png': testPng(160, 90),
  };
}
