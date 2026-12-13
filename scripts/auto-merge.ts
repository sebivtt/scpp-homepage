/**
 * Aufruf der automatischen Übernahme (Issue #24) im Ablauf `.github/workflows/automatisch-uebernehmen.yml`.
 * Liest den fertigen Prüflauf aus dem Ereignis, das GitHub dem Ablauf mitgibt, und schreibt das Ergebnis ins Protokoll.
 * Die Regel selbst steht in `src/lib/redaktion/auto-merge.ts`.
 */
import { readFileSync } from 'node:fs';
import { autoMerge } from '../src/lib/redaktion/auto-merge.ts';
import { createApi } from '../src/lib/redaktion/github.ts';

interface WorkflowRunEvent {
  workflow_run: {
    conclusion: string | null;
    event: string;
    head_sha: string;
    head_branch: string;
    head_repository: { full_name: string } | null;
    path: string;
    pull_requests: { number: number; base: { ref: string } }[];
  };
}

const { GITHUB_EVENT_PATH: eventPath, GITHUB_TOKEN: token } = process.env;
if (!eventPath || !token) throw new Error('GITHUB_EVENT_PATH und GITHUB_TOKEN fehlen; das Programm läuft nur auf GitHub.');

const { workflow_run: run } = JSON.parse(readFileSync(eventPath, 'utf8')) as WorkflowRunEvent;
const result = await autoMerge(createApi(token), {
  conclusion: run.conclusion,
  event: run.event,
  headSha: run.head_sha,
  headBranch: run.head_branch,
  headRepo: run.head_repository?.full_name,
  workflowPath: run.path,
  pullRequests: run.pull_requests.map((pull) => ({ number: pull.number, base: pull.base.ref })),
});

// Hinweise in dieser Form zeigt GitHub oben in der Übersicht des Laufs an.
process.stdout.write(
  result.status === 'merged'
    ? `::notice::Pull Request Nr. ${result.number} übernommen; „Veröffentlichen“ ist gestartet, prüft main und veröffentlicht dann.\n`
    : `::notice::Nicht automatisch übernommen: ${result.reason}.\n`,
);
