// Gerüst für die Tests zu #3; die Umsetzung folgt im nächsten Commit.

/** Angaben für Impressum und Datenschutz. */
export interface LegalDetails {
  name: string;
  address: string;
  email: string;
}

/** Liest die Angaben aus den Umgebungsvariablen beim Bauen. */
export function readLegalDetails(env: Record<string, string | undefined>): LegalDetails {
  throw new Error(`noch nicht umgesetzt (${Object.keys(env).length})`);
}
