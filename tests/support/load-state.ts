// Laden mit dem Zugang einer Person direkt bei GitHub, für die Tests der Regeln in src/lib/redaktion/github.ts. Im
// Betrieb erkennt seit #43 das Programm bei Cloudflare die Person und lädt mit dem Zugang der App
// (src/lib/redaktion/editor-server.ts); die Regeln zum Laden und Speichern sind dieselben.
import { loadState, type GitHubApi } from '../../src/lib/redaktion/github.ts';

/** Fragt GitHub nach dem Namen der Person hinter `api` und lädt dann den Stand zum Bearbeiten. */
export async function loadAs(api: GitHubApi) {
  const { login } = await api<{ login: string }>('GET', '/user');
  return loadState(api, login);
}
