/**
 * Aufruf der automatischen Übernahme (Issue #24) im Ablauf `.github/workflows/automatisch-uebernehmen.yml`.
 * Liest den fertigen Prüflauf aus dem Ereignis, das GitHub dem Ablauf mitgibt, und schreibt das Ergebnis ins Protokoll.
 * Die Regel selbst steht in `src/lib/redaktion/auto-merge.ts`.
 */
import { readFileSync } from 'node:fs';
import { autoMerge, checksRunFromEvent, type WorkflowRunEvent } from '../src/lib/redaktion/auto-merge.ts';
import { createApi } from '../src/lib/redaktion/github.ts';

const { GITHUB_EVENT_PATH: eventPath, GITHUB_TOKEN: token } = process.env;
if (!eventPath || !token) throw new Error('GITHUB_EVENT_PATH und GITHUB_TOKEN fehlen; das Programm läuft nur auf GitHub.');

const event = JSON.parse(readFileSync(eventPath, 'utf8')) as WorkflowRunEvent;
const result = await autoMerge(createApi(token), checksRunFromEvent(event));

// Hinweise in dieser Form zeigt GitHub oben in der Übersicht des Laufs an.
process.stdout.write(
  result.status === 'merged'
    ? `::notice::Pull Request Nr. ${result.number} übernommen; „Veröffentlichen“ ist gestartet, prüft main und veröffentlicht dann.\n`
    : `::notice::Nicht automatisch übernommen: ${result.reason}.\n`,
);
