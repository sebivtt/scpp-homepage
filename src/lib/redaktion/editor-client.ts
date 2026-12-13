/**
 * Laden und Speichern aus dem Browser über das Programm bei Cloudflare (#43, `editor-server.ts`). Der Browser schickt
 * nur den Zugang aus der Anmeldung mit, an dem das Programm die Person erkennt; mit GitHub spricht er dafür nicht mehr
 * selbst. Fehler kommen als `GitHubError` mit dem Status des Programms (401: Anmeldung abgelaufen) oder, für alle, die
 * nicht bearbeiten dürfen, als `NotUnlockedError`.
 */
import type { ChangePlan } from './editor.ts';
import { GitHubError, type Base, type EditorState, type SaveResult } from './github.ts';

/** Die Person ist nicht zum Bearbeiten freigeschaltet (S2, S5); `login` ist ihr GitHub-Name. */
export class NotUnlockedError extends Error {
  readonly login: string;

  constructor(login: string) {
    super(`${login} ist nicht freigeschaltet`);
    this.login = login;
  }
}

/** Die Meldung für alle, die nicht auf der Liste stehen (Wortlaut aus #43, Nachtrag zur Klärung). */
export const notUnlockedMessage = (login: string) =>
  `Dein GitHub-Konto „${login}“ ist nicht zum Bearbeiten freigeschaltet. Melde dich bei kontakt@scpisteundprosecco.de.`;

async function ask<T>(path: string, token: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const answer = (await response.json().catch(() => ({}))) as T & { login?: unknown; error?: unknown };
  if (response.status === 403 && typeof answer.login === 'string') throw new NotUnlockedError(answer.login);
  if (!response.ok) throw new GitHubError(response.status, `Das Programm antwortet ${response.status} auf ${path}: ${String(answer.error ?? '')}`);
  return answer;
}

/** Lädt den Stand zum Bearbeiten für die angemeldete Person. */
export const loadEditor = (token: string) => ask<EditorState>('/redaktion/laden', token, {});

/** Speichert `plan` auf dem geladenen Stand `base`; wer gespeichert hat, ermittelt das Programm selbst (S7). */
export const saveEditor = (token: string, base: Base, plan: ChangePlan) => ask<SaveResult>('/redaktion/speichern', token, { base, plan });
