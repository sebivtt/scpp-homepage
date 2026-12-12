/**
 * Ob ein Stand nur Abschnitte der Startseite, ihre Bilder und die Anmeldung zur Fahrt (#35) ändert (Issue #41, S6 und
 * S7), für die Prüfungen auf GitHub (`.github/workflows/pruefungen.yml`). Liest die geänderten Dateien zeilenweise (aus `git diff --name-only`) und
 * schreibt `only_sections=true` oder `only_sections=false` in der Form, die GitHub als Ergebnis eines Schritts liest.
 * Ohne Dateien gilt „nein“, damit im Zweifel alle Prüfungen laufen. Die Regel selbst steht in
 * `src/lib/redaktion/github.ts` (`pathsOutsideSections`), dieselbe wie bei der automatischen Übernahme (#24).
 */
import { readFileSync } from 'node:fs';
import { pathsOutsideSections } from '../src/lib/redaktion/github.ts';

const paths = readFileSync(0, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean);
const onlySections = paths.length > 0 && pathsOutsideSections(paths).length === 0;
process.stdout.write(`only_sections=${onlySections}\n`);
