// Umwandeln in und aus Base64 (src/lib/base64.ts, #84, Punkt 2): eine Fassung für den Bestätigungslink der Anmeldung,
// den Zugang der GitHub App und Dateien von GitHub. Die Werte sind erfunden.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fromBase64, toBase64Url } from '../../src/lib/base64.ts';

// Ergibt in der üblichen Schreibweise „+/+/vw==“, also alle Zeichen, die in Adressen stören.
const bytes = new Uint8Array([0xfb, 0xff, 0xbf, 0xbf]);

describe('Base64', () => {
  it('schreibt für Adressen ohne „+“, „/“ und „=“ und liest das unverändert zurück', () => {
    const text = toBase64Url(bytes);
    assert.doesNotMatch(text, /[+/=]/);
    assert.deepEqual(fromBase64(text), bytes);
  });

  it('liest Dateien von GitHub, die mit Zeilenumbrüchen kommen', () => {
    const wrapped = Buffer.from('Grüße aus dem Testtal', 'utf8').toString('base64').replace(/(.{10})/g, '$1\n');
    assert.equal(new TextDecoder().decode(fromBase64(`${wrapped}\n`)), 'Grüße aus dem Testtal');
  });

  it('meldet einen verstümmelten Text, statt still etwas Falsches zu liefern', () => {
    assert.throws(() => fromBase64('kein%Base64'));
  });
});
