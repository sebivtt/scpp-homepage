// Angaben für Impressum und Datenschutz (REC-01, Issue #3, Szenarien S6, S7, S9, S11).
// Name, Anschrift und Kontakt kommen beim Bauen aus der GitHub-Umgebung „production“; sonst stehen erfundene Angaben da.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { readLegalDetails } from '../../src/lib/legal.ts';

const real = {
  IMPRINT_REQUIRED: 'true',
  IMPRINT_NAME: 'Erika Müller-Lüdenscheidt',
  IMPRINT_ADDRESS: 'Musterstraße 1\n12345 Musterstadt',
  IMPRINT_EMAIL: 'kontakt@example.org',
};

describe('Angaben für Impressum und Datenschutz', () => {
  it('Vorschau, Tests und lokaler Bau zeigen erkennbar erfundene Angaben (S6)', () => {
    assert.deepEqual(readLegalDetails({}), {
      name: 'Erika Musterfrau',
      address: 'Musterstraße 1, 12345 Musterstadt',
      email: 'kontakt@example.org',
    });
  });

  it('beim Veröffentlichen stehen die eingetragenen Angaben unverändert da, auch mit Umlauten (S11)', () => {
    assert.deepEqual(readLegalDetails(real), {
      name: 'Erika Müller-Lüdenscheidt',
      address: 'Musterstraße 1\n12345 Musterstadt',
      email: 'kontakt@example.org',
    });
  });

  for (const [variable, label] of [
    ['IMPRINT_NAME', 'Name'],
    ['IMPRINT_ADDRESS', 'Anschrift'],
    ['IMPRINT_EMAIL', 'Kontakt'],
  ]) {
    it(`fehlt beim Veröffentlichen die Angabe „${label}“, bricht der Bau mit ihrem Namen ab (S9)`, () => {
      assert.throws(() => readLegalDetails({ ...real, [variable]: undefined }), (error: Error) => {
        assert.ok(error.message.includes(variable), error.message);
        assert.ok(error.message.includes(label), error.message);
        assert.ok(error.message.includes('production'), error.message);
        return true;
      });
    });
  }

  it('eine Angabe nur aus Leerzeichen gilt beim Veröffentlichen als fehlend (S9)', () => {
    assert.throws(() => readLegalDetails({ ...real, IMPRINT_ADDRESS: '   ' }), /IMPRINT_ADDRESS/);
  });

  it('fehlen beim Veröffentlichen mehrere Angaben, nennt die Meldung alle (S9)', () => {
    assert.throws(() => readLegalDetails({ IMPRINT_REQUIRED: 'true' }), (error: Error) => {
      for (const variable of ['IMPRINT_NAME', 'IMPRINT_ADDRESS', 'IMPRINT_EMAIL']) {
        assert.ok(error.message.includes(variable), error.message);
      }
      return true;
    });
  });

  it('die Beispieldatei für lokale Angaben enthält nur erfundene Werte (S7)', () => {
    const example = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8');
    assert.match(example, /^IMPRINT_NAME="Erika Musterfrau"$/m);
    assert.match(example, /^IMPRINT_EMAIL="kontakt@example\.org"$/m);
  });
});
