/**
 * Zugang der GitHub App für das Programm bei Cloudflare (#43). Damit lädt und speichert `/redaktion`, statt mit dem
 * Zugang der angemeldeten Person; so brauchen Mitpflegende kein Schreibrecht im Repo. Die App meldet sich mit ihrem
 * privaten Schlüssel an (eine unterschriebene Anmeldung, „JWT“, 10 Minuten gültig) und bekommt dafür einen Zugang, der
 * nur für dieses Repo und nur für Inhalte und Pull Requests gilt und nach einer Stunde abläuft. Der Schlüssel steht
 * nur bei Cloudflare (`docs/betrieb.md`, Schritt D).
 */
import { createApi, REPO, type GitHubApi } from './github.ts';

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const textBase64url = (text: string) => base64url(new TextEncoder().encode(text));

/** Länge eines Teils in der Form, in der Schlüsseldateien sie schreiben (DER). */
function derLength(length: number): number[] {
  if (length < 0x80) return [length];
  const bytes: number[] = [];
  for (let rest = length; rest > 0; rest >>= 8) bytes.unshift(rest & 0xff);
  return [0x80 | bytes.length, ...bytes];
}

const der = (tag: number, content: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array([tag, ...derLength(content.length), ...content]);

/**
 * Packt einen Schlüssel der Form „RSA PRIVATE KEY“ (so gibt GitHub ihn aus) in die Form „PRIVATE KEY“, die der Browser-
 * Standard zum Unterschreiben (Web Crypto) verlangt. Der Schlüssel selbst bleibt unverändert.
 */
function wrapRsaKey(rsaKey: Uint8Array): Uint8Array<ArrayBuffer> {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  // Kennung „RSA“ (1.2.840.113549.1.1.1) mit leerem Zusatz.
  const algorithm = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  return der(0x30, new Uint8Array([...version, ...algorithm, ...der(0x04, rsaKey)]));
}

/**
 * Liest den privaten Schlüssel aus dem Text der Datei `.pem`. Zeilenumbrüche dürfen fehlen oder als Leerzeichen
 * dastehen; beim Einfügen bei Cloudflare gehen sie manchmal verloren.
 */
async function importKey(pem: string): Promise<CryptoKey> {
  const match = /-----BEGIN (RSA )?PRIVATE KEY-----([\s\S]*?)-----END (RSA )?PRIVATE KEY-----/.exec(pem);
  if (!match) throw new Error('Der Schlüssel der GitHub App bei Cloudflare ist keine Datei „.pem“.');
  const bytes = Uint8Array.from(atob(match[2].replace(/\\n|\s/g, '')), (char) => char.charCodeAt(0));
  const pkcs8 = match[1] ? wrapRsaKey(bytes) : bytes;
  return crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}

/** Die unterschriebene Anmeldung der App; `clientId` ist die Client ID der App, die GitHub dafür annimmt. */
async function appJwt(clientId: string, privateKey: string, now: number): Promise<string> {
  const header = textBase64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  // Eine Minute zurück, falls die Uhr bei GitHub etwas nachgeht; GitHub erlaubt höchstens 10 Minuten.
  const payload = textBase64url(JSON.stringify({ iat: now - 60, exp: now + 9 * 60, iss: clientId }));
  const key = await importKey(privateKey);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${base64url(new Uint8Array(signature))}`;
}

/** Rechte, die ein Zugang der App verlangt (Namen wie in der Doku von GitHub). */
export type AppPermissions = Record<string, 'read' | 'write'>;

/** Zum Laden und Speichern: nur Inhalte und Pull Requests (#43). */
const CONTENT_PERMISSIONS: AppPermissions = { contents: 'write', pull_requests: 'write' };

/**
 * Holt einen Zugang der App für dieses Repo und gibt die Schnittstelle von GitHub damit zurück. Ohne `permissions`
 * verlangt er nur Inhalte und Pull Requests; Abläufe (`.github/workflows/`) und Einstellungen darf er nicht ändern. Hat
 * die App ein verlangtes Recht nicht, lehnt GitHub den Zugang ab (`GitHubError`).
 */
export async function appApi(clientId: string, privateKey: string, fetcher: typeof fetch, permissions = CONTENT_PERMISSIONS): Promise<GitHubApi> {
  const asApp = createApi(await appJwt(clientId, privateKey, Math.floor(Date.now() / 1000)), fetcher);
  const installation = await asApp<{ id: number }>('GET', `/repos/${REPO}/installation`);
  const { token } = await asApp<{ token: string }>('POST', `/app/installations/${installation.id}/access_tokens`, {
    repositories: [REPO.slice(REPO.indexOf('/') + 1)],
    permissions,
  });
  return createApi(token, fetcher);
}
