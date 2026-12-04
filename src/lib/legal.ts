// Angaben für Impressum und Datenschutz (REC-01, Issue #3). Sie stehen nie im Repo, sondern in der
// GitHub-Umgebung „production“ und werden beim Veröffentlichen eingesetzt (docs/entscheidungen.md, Technik Nr. 4).
// Vorschau, Tests und lokaler Bau zeigen erkennbar erfundene Angaben, damit nie echte Daten dorthin gelangen.

/** Angaben für Impressum und Datenschutz. */
export interface LegalDetails {
  name: string;
  address: string;
  email: string;
}

/** Erkennbar erfundene Angaben für Vorschau, Tests und lokalen Bau (CLAUDE.md, „Datenschutz und Sicherheit“). */
const EXAMPLE: LegalDetails = {
  name: 'Erika Musterfrau',
  address: 'Musterstraße 1, 12345 Musterstadt',
  email: 'kontakt@example.org',
};

/** Name der Einstellung bei GitHub und Bezeichnung in der Fehlermeldung, je Angabe. */
const SETTINGS: Record<keyof LegalDetails, { variable: string; label: string }> = {
  name: { variable: 'IMPRINT_NAME', label: 'Name' },
  address: { variable: 'IMPRINT_ADDRESS', label: 'Anschrift' },
  email: { variable: 'IMPRINT_EMAIL', label: 'Kontakt' },
};

/**
 * Liest Name, Anschrift und Kontakt aus den Umgebungsvariablen beim Bauen.
 * Mit `IMPRINT_REQUIRED=true` (nur beim Veröffentlichen) bricht der Bau ab, wenn eine Angabe fehlt oder leer ist,
 * damit nie eine Seite mit erfundenen Angaben online geht; die bisherige Seite bleibt dann stehen.
 * Sonst ersetzt die erfundene Angabe jede fehlende.
 */
export function readLegalDetails(env: Record<string, string | undefined>): LegalDetails {
  const required = env.IMPRINT_REQUIRED === 'true';
  const details = { ...EXAMPLE };
  const missing: string[] = [];
  for (const key of Object.keys(SETTINGS) as (keyof LegalDetails)[]) {
    const { variable, label } = SETTINGS[key];
    const value = env[variable]?.trim();
    if (value) details[key] = value;
    else if (required) missing.push(`${label} (${variable})`);
  }
  if (missing.length > 0) {
    throw new Error(
      `Impressum: In der GitHub-Umgebung production fehlt ${missing.join(', ')}. ` +
        'Nachtragen nach docs/betrieb.md, Schritt C; die bisherige Seite bleibt online.',
    );
  }
  return details;
}

/** Die Angaben für diesen Bau; von Impressum und Datenschutz gemeinsam genutzt. */
export const legalDetails = (): LegalDetails => readLegalDetails(process.env);
