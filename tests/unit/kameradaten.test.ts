// Der Prüfer `hasCameraData` (tests/support/test-images.ts), mit dem die Rauchtests S1, S3 und S12 in
// tests/e2e/redaktion-bilder.spec.ts prüfen, dass gespeicherte Bilder aus /redaktion keine Kameradaten mehr enthalten
// (#71). Szenarien aus #71, Kommentar „Szenarien (13.12.2026)“: S4 (der Block, den WebKit auf Apple-Geräten selbst
// schreibt, gilt als sauber) und S5 (Kamera, Aufnahmeort, Aufnahmedatum oder Markierung schlagen Alarm). Alle Bilder
// und Angaben sind erfunden.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cameraExif,
  type ExifEntry,
  exifTiff,
  exifValue,
  hasCameraData,
  jpegLikeWebkitOnMac,
  jpegWithExif,
  pngWithExif,
  TAG,
  webkitExif,
} from '../support/test-images.ts';
import { testPng } from '../support/site-copy.ts';

/** Kleinste JPEG-Hülle (Anfang und Ende); der Prüfer liest nur die Abschnitte dazwischen. */
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

describe('Prüfer für Kameradaten in gespeicherten Bildern (#71)', () => {
  it('meldet beim unbearbeiteten Testbild „gefunden“, als JPEG und als PNG (S5)', () => {
    assert.equal(hasCameraData(jpegWithExif(JPEG)), true);
    assert.equal(hasCameraData(pngWithExif(80, 50)), true);
  });

  it('meldet bei einem JPEG nur mit dem Block von WebKit (Farbraum, Breite, Höhe, leerer Photoshop-Block) „nichts gefunden“ (S4)', () => {
    assert.equal(hasCameraData(jpegLikeWebkitOnMac(JPEG, 1600, 1067)), false);
  });

  it('meldet bei einem PNG nur mit dem Block von WebKit „nichts gefunden“ (S4)', () => {
    assert.equal(hasCameraData(pngWithExif(800, 500, webkitExif(800, 500))), false);
  });

  it('meldet bei einem Bild ganz ohne Zusatzdaten „nichts gefunden“', () => {
    assert.equal(hasCameraData(JPEG), false);
    assert.equal(hasCameraData(testPng(80, 50)), false);
  });

  // Jede Angabe allein, ohne die Markierung: So zeigt der Test, dass der Prüfer die Angabe selbst erkennt (S5).
  const { text, degrees } = exifValue;
  const alone: [string, ExifEntry[]][] = [
    ['nur einem Aufnahmeort (GPS)', [{ tag: TAG.gpsIfd, ifd: [text(TAG.gpsLatitudeRef, 'N'), degrees(TAG.gpsLatitude, [[47, 1], [7, 1], [2424, 100]])] }]],
    ['nur einem Aufnahmedatum', [{ tag: TAG.exifIfd, ifd: [text(TAG.dateTimeOriginal, '2027:02:19 10:30:00')] }]],
    ['nur dem Hersteller der Kamera', [text(TAG.make, 'Beispielwerk')]],
    ['nur dem Modell der Kamera', [text(TAG.model, 'Musterkamera X1')]],
  ];
  for (const [what, entries] of alone) {
    it(`meldet bei einem Bild mit ${what} „gefunden“ (S5)`, () => {
      const exif = exifTiff(entries);
      assert.equal(hasCameraData(jpegWithExif(JPEG, exif)), true);
      assert.equal(hasCameraData(pngWithExif(80, 50, exif)), true);
    });
  }

  it('erkennt Kameradaten auch in der Schreibweise „MM“ (viele Kameras), ohne Markierung (S5)', () => {
    const exif = cameraExif(true);
    const withoutMarker = exifTiff(
      [{ tag: TAG.gpsIfd, ifd: [degrees(TAG.gpsLongitude, [[11, 1], [52, 1], [3540, 100]], true)] }],
      true,
    );
    assert.equal(hasCameraData(jpegWithExif(JPEG, exif)), true);
    assert.equal(hasCameraData(jpegWithExif(JPEG, withoutMarker)), true);
  });

  it('meldet einen unlesbaren EXIF-Block vorsichtshalber als „gefunden“', () => {
    assert.equal(hasCameraData(jpegWithExif(JPEG, Buffer.from('kaputt', 'latin1'))), true);
    const pointsOutside = webkitExif(800, 500);
    pointsOutside.writeUInt32LE(9999, 4); // erstes Verzeichnis hinter dem Ende des Blocks
    assert.equal(hasCameraData(pngWithExif(80, 50, pointsOutside)), true);
  });
});
