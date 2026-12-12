/**
 * Aufruf der Prüfung „Passt der offene Vorschlag aus /redaktion noch zu main?“ (Issue #42, S5) im Ablauf
 * `.github/workflows/vorschlag-pruefen.yml`. Ändern er und `main` dieselbe Stelle, endet das Programm mit Fehler; dann ist der
 * Ablauf rot, und GitHub schickt der Person, die `main` geändert hat (Sebastian), eine Mail. Die Regel steht in
 * `src/lib/redaktion/proposal-merge.ts`.
 */
import { checkProposal, createApi } from '../src/lib/redaktion/github.ts';

const { GITHUB_TOKEN: token } = process.env;
if (!token) throw new Error('GITHUB_TOKEN fehlt; das Programm läuft nur auf GitHub.');

const titles = await checkProposal(createApi(token));
// Hinweise in dieser Form zeigt GitHub oben in der Übersicht des Laufs an.
if (titles.length === 0) {
  process.stdout.write('::notice::Der offene Vorschlag aus /redaktion passt zu main, oder es ist keiner offen.\n');
} else {
  const list = titles.map((title) => `„${title}“`).join(', ');
  process.stdout.write(
    `::error::Der offene Vorschlag aus /redaktion und main ändern dieselben Stellen bei ${list}. Bitte /redaktion öffnen; das holt den Stand von main in den Vorschlag (docs/betrieb.md, „Wenn etwas schiefgeht“).\n`,
  );
  process.exitCode = 1;
}
