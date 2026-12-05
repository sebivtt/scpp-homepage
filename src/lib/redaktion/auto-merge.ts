/**
 * Automatische Übernahme von Textänderungen aus dem Bearbeitungsbereich (SPT-02 Teil C, Issue #24).
 * Gerüst für die Tests; umgesetzt im folgenden Commit.
 */
import type { GitHubApi } from './github.ts';

/** Ein fertiger Lauf der Prüfungen, wie GitHub ihn dem Ablauf „Automatisch übernehmen“ meldet. */
export interface ChecksRun {
  conclusion: string | null;
  event: string;
  headSha: string;
  headBranch: string;
  headRepo: string | undefined;
}

/** Ergebnis: übernommen (mit Nummer des Pull Requests) oder übersprungen (mit Grund fürs Protokoll). */
export type AutoMergeResult = { status: 'merged'; number: number } | { status: 'skipped'; reason: string };

/** Noch nicht umgesetzt. */
export async function autoMerge(api: GitHubApi, run: ChecksRun): Promise<AutoMergeResult> {
  void api;
  void run;
  return { status: 'skipped', reason: 'noch nicht umgesetzt' };
}
