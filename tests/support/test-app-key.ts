// Erfundener Schlüssel der GitHub App für die Tests (#43). Das Programm bei Cloudflare meldet sich damit bei GitHub
// als App an; das nachgebaute GitHub prüft die Unterschrift mit dem passenden öffentlichen Schlüssel. Er wird bei jedem
// Testlauf neu erzeugt und steht nie im Repo.
import { generateKeyPairSync } from 'node:crypto';

const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });

/** Client ID der erfundenen App; GitHub erlaubt sie als Absender der Anmeldung der App. */
export const TEST_APP_CLIENT_ID = 'Iv1.testapp';
/** Geheimer Schlüssel (Client Secret) der erfundenen App; damit fragt das Programm GitHub, ob ein Zugang von ihr stammt. */
export const TEST_APP_CLIENT_SECRET = 'geheim-beispiel';
/** Öffentlicher Schlüssel, mit dem das nachgebaute GitHub die Anmeldung der App prüft. */
export const testAppPublicKey = pair.publicKey;
/** Der private Schlüssel so, wie GitHub ihn als Datei `.pem` herausgibt (Form „RSA PRIVATE KEY“). */
export const TEST_APP_PRIVATE_KEY = pair.privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();
/** Derselbe Schlüssel in der Form „PRIVATE KEY“, falls jemand ihn vorher umgewandelt hat. */
export const TEST_APP_PRIVATE_KEY_PKCS8 = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
