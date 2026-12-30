/**
 * Umwandeln in und aus Base64, der Schreibweise für beliebige Daten als Text. Genutzt für den Bestätigungslink der
 * Anmeldung zur Fahrt (#34), den Zugang der GitHub App (#43) und Dateien von GitHub (#23).
 */

/** Schreibt Daten als Base64 für Adressen: ohne `+`, `/` und `=`, die dort eine eigene Bedeutung haben. */
export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Liest Base64, in der üblichen Schreibweise wie in der für Adressen (`toBase64Url`). Zeilenumbrüche dürfen darin
 * stehen; bei anderen fremden Zeichen wirft es.
 */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
}
