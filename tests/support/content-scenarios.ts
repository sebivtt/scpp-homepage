// Spielt die Änderungen aus #41, Szenarien S1–S5 („Szenarien (07.12.2026)“) an einem Ordner mit Abschnitten nach,
// so wie /redaktion sie speichern würde. S6 (#56) öffnet dazu die Anmeldung zur Fahrt in `registration.json` neben
// dem Ordner, wie es der Bereich „Anmeldung“ in /redaktion täte (#35). Auf GitHub läuft danach im Job „inhalte-frei“
// (pruefungen.yml) die ganze Prüfung; bleibt sie grün, schreibt kein Test mehr den Inhalt fest. Die Änderungen richten
// sich nach dem, was gerade im Ordner steht, damit das auch nach künftigen Änderungen unter /redaktion funktioniert.
// Grenze von S6: Die Rauchtests bauen eine eigene Testseite mit geschlossener Anmeldung (site-copy.ts); S6 fängt vor
// allem den Bau mit den echten Inhalten und Tests ab, die die echte Datei lesen.
//
// Aufruf (ändert die Dateien im angegebenen Ordner, deshalb nur in einer Kopie des Repos, z. B. auf GitHub):
//   node tests/support/content-scenarios.ts S1 src/content/sections   (S6 ändert src/content/registration.json)
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { planRegistration } from '../../src/lib/redaktion/registration.ts';
import { parseSectionFile, writeSectionFile, type SectionContent } from '../../src/lib/redaktion/section-file.ts';
import { IMAGE_DIR, MAX_IMAGES_PER_SECTION, sectionImageNames } from '../../src/lib/section-images.ts';
import { lastSectionId } from '../../src/lib/sections.ts';
import { testPng } from './site-copy.ts';

/** S1–S5 ändern Abschnitte (#41), S6 die Anmeldung (#56). */
export const SECTION_SCENARIOS = ['S1', 'S2', 'S3', 'S4', 'S5'] as const;
export const SCENARIOS = [...SECTION_SCENARIOS, 'S6'] as const;
export type Scenario = (typeof SCENARIOS)[number];

interface Section extends SectionContent {
  id: string;
  original: string;
}

/** Die Abschnitte im Ordner in der Reihenfolge der Startseite, Pisten-Bingo zuletzt. */
function readSections(dir: string): Section[] {
  const sections = readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const original = readFileSync(join(dir, name), 'utf8');
      return { id: name.slice(0, -3), original, ...parseSectionFile(original) };
    });
  const isLast = (section: Section) => section.id === lastSectionId;
  const others = sections.filter((section) => !isLast(section)).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  return [...others, ...sections.filter(isLast)];
}

const save = (dir: string, section: Section) => writeFileSync(join(dir, `${section.id}.md`), writeSectionFile(section, section.original));

/** Die Einstellungen der Anmeldung liegen neben dem Ordner der Abschnitte, wie `src/content/registration.json`. */
const registrationPath = (dir: string) => join(dir, '..', 'registration.json');

/** Der Abschnitt, an dem die Anmeldung hängt, falls sie offen ist; ihn zu löschen hielte den Bau auf (#34). */
function registrationSection(dir: string): string | undefined {
  const path = registrationPath(dir);
  if (!existsSync(path)) return undefined;
  const settings = JSON.parse(readFileSync(path, 'utf8')) as { open?: boolean; section?: string };
  return settings.open ? settings.section : undefined;
}

/** S1: ein Wort im Text des ersten Abschnitts ändern, nicht in Links oder Bildern. */
function changeWord(dir: string) {
  const [first] = readSections(dir);
  const lines = first.body.split('\n');
  const index = lines.findIndex((line) => !line.includes('](') && /[a-zäöüß]{4,}/.test(line));
  if (index >= 0) lines[index] = lines[index].replace(/[a-zäöüß]{4,}/, (word) => (word === 'zwölf' ? 'zehn' : 'zwölf'));
  else lines.push('', 'Neu: zwölf.');
  save(dir, { ...first, body: lines.join('\n') });
}

/** Legt einen neuen Abschnitt vor Pisten-Bingo an; ist der Dateiname `baseId` vergeben, mit angehängter Nummer. */
function createSection(dir: string, baseId: string, title: string, body: string) {
  const sections = readSections(dir);
  let id = baseId;
  for (let n = 2; sections.some((section) => section.id === id); n += 1) id = `${baseId}-${n}`;
  const position = Math.max(0, ...sections.filter((section) => section.id !== lastSectionId).map((section) => section.position)) + 10;
  writeFileSync(join(dir, `${id}.md`), writeSectionFile({ title, position, body }));
}

/** S2: Abschnitt „Nächste Fahrt 2028“ mit Termin, Kosten und Mail-Adresse anlegen (alles erfunden). */
function addSection(dir: string) {
  const body = [
    'Termin: **14.–21. Januar 2028**, Kosten etwa 650 Euro pro Person.',
    '',
    'Anmelden per Mail an [anna@example.org](mailto:anna@example.org).',
  ].join('\n');
  createSection(dir, 'naechste-fahrt-2028', 'Nächste Fahrt 2028', body);
}

/** S3: die Überschrift des ersten Abschnitts ändern, dazu die von Pisten-Bingo, damit auch dessen Inhalt frei bleibt. */
function renameTitle(dir: string) {
  const sections = readSections(dir);
  const [first] = sections;
  save(dir, { ...first, title: first.title === 'Wer wir sind' ? 'Über uns' : 'Wer wir sind' });
  const bingo = sections.find((section) => section.id === lastSectionId);
  if (bingo && bingo !== first) save(dir, { ...bingo, title: bingo.title === 'Bingo auf der Piste' ? 'Pisten-Bingo' : 'Bingo auf der Piste' });
}

/** S4: den letzten Abschnitt vor Pisten-Bingo nach ganz oben schieben und einen anderen löschen, mit seinen Bildern. */
function moveAndDelete(dir: string) {
  const others = readSections(dir).filter((section) => section.id !== lastSectionId);
  const moved = others.at(-1);
  if (!moved) return;
  save(dir, { ...moved, position: Math.min(...others.map((section) => section.position)) - 10 });
  const deleted = others.find((section) => section !== moved && section.id !== registrationSection(dir));
  if (!deleted) return;
  rmSync(join(dir, `${deleted.id}.md`));
  const stillUsed = new Set(readSections(dir).flatMap((section) => sectionImageNames(section.body)));
  for (const name of sectionImageNames(deleted.body)) if (!stillUsed.has(name)) rmSync(join(dir, IMAGE_DIR, name), { force: true });
}

/**
 * S5: ein Foto einfügen, als Datei im Bilder-Ordner wie aus /redaktion (#33). Es kommt in den ersten Abschnitt mit
 * Platz. Sind alle voll, kommt es in einen neuen, erfundenen Abschnitt „Fotos 2028“ vor Pisten-Bingo (#91): Ein viertes
 * Bild in einem Abschnitt ließe /redaktion nicht zu, und der Bau bräche ab, ohne dass am Code etwas falsch ist.
 */
function addPhoto(dir: string) {
  const target = readSections(dir).find((section) => sectionImageNames(section.body).length < MAX_IMAGES_PER_SECTION);
  const name = 'bild-2027-01-10-ab12.png';
  mkdirSync(join(dir, IMAGE_DIR), { recursive: true });
  writeFileSync(join(dir, IMAGE_DIR, name), testPng(1600, 1067));
  const photo = `![Blick vom Gipfel](${IMAGE_DIR}/${name})`;
  if (target) save(dir, { ...target, body: `${target.body}\n\n${photo}` });
  else createSection(dir, 'fotos-2028', 'Fotos 2028', `Erfundene Fotos von der Piste.\n\n${photo}`);
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * S6 (#56): die Anmeldung für die erfundene „Fahrt 2028“ öffnen, Knopf am ersten Abschnitt der Startseite,
 * Anmeldeschluss 60 Tage nach `now`, damit er bei keinem Lauf abgelaufen ist. Geschrieben wird mit denselben Regeln
 * wie in /redaktion (`planRegistration`), also auch in derselben Form.
 */
function openRegistration(dir: string, now: Date) {
  const sections = readSections(dir).map((section) => ({ key: section.id, id: section.id, title: section.title, body: section.body }));
  const deadline = new Date(now.getTime() + 60 * DAY).toISOString().slice(0, 10);
  const path = registrationPath(dir);
  const original = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
  const registration = { open: true, trip: 'Fahrt 2028', deadline, section: sections[0].key };
  for (const { content } of planRegistration(registration, sections, [], original).writes) writeFileSync(path, content);
}

const apply: Record<Scenario, (dir: string, now: Date) => void> = {
  S1: changeWord,
  S2: addSection,
  S3: renameTitle,
  S4: moveAndDelete,
  S5: addPhoto,
  S6: openRegistration,
};

/** Ändert die Abschnitte im Ordner `dir` (bei S6 die Anmeldung daneben) wie im Szenario beschrieben. */
export function applyContentScenario(scenario: Scenario, dir: string, now = new Date()) {
  apply[scenario](dir, now);
}

if (process.argv[1] === import.meta.filename) {
  const [scenario, dir] = process.argv.slice(2);
  if (!SCENARIOS.includes(scenario as Scenario) || !dir) {
    process.stderr.write(`Aufruf: node tests/support/content-scenarios.ts <${SCENARIOS.join('|')}> <Ordner der Abschnitte>\n`);
    process.exit(1);
  }
  applyContentScenario(scenario as Scenario, dir);
  process.stdout.write(`Szenario ${scenario} auf ${dir} angewendet.\n`);
}
