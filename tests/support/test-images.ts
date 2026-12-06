// Erfundene Testbilder mit Kameradaten für die Tests zum Einfügen von Bildern in /redaktion (Issue #33, Teil B von
// #25). Die Kameradaten enthalten einen auffälligen Text (`MARKER`); steht er nach dem Hochladen noch in der Datei,
// wurden Kameradaten oder Aufnahmeort nicht entfernt (S3). Keine echten Fotos.
import { pngChunk, testPng } from './site-copy.ts';

/** Steht in den erfundenen Kameradaten jedes Testbilds; darf nach dem Hochladen nirgends mehr vorkommen. */
export const MARKER = 'Musterkamera GPS 47.1234 N 11.8765 O';

/**
 * Kameradaten im Format EXIF (Hersteller = `MARKER`), wie sie in JPEG (Abschnitt APP1) und PNG (Abschnitt eXIf)
 * stehen: Kopf „II*“, ein Verzeichnis mit einem Eintrag, dahinter der Text.
 */
function exifTiff(): Buffer {
  const text = Buffer.from(`${MARKER}\0`, 'latin1');
  const tiff = Buffer.alloc(26);
  tiff.write('II', 0, 'latin1');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4); // Verzeichnis direkt dahinter
  tiff.writeUInt16LE(1, 8); // ein Eintrag
  tiff.writeUInt16LE(0x010f, 10); // Hersteller der Kamera
  tiff.writeUInt16LE(2, 12); // Text
  tiff.writeUInt32LE(text.length, 14);
  tiff.writeUInt32LE(26, 18); // Text steht hinter dem Verzeichnis
  tiff.writeUInt32LE(0, 22); // kein weiteres Verzeichnis
  return Buffer.concat([tiff, text]);
}

/** Setzt Kameradaten (EXIF mit `MARKER`) direkt hinter den Anfang einer JPEG-Datei. */
export function jpegWithExif(jpeg: Uint8Array): Buffer {
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), exifTiff()]);
  const header = Buffer.alloc(4);
  header.writeUInt16BE(0xffe1, 0);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([Buffer.from(jpeg.subarray(0, 2)), header, payload, Buffer.from(jpeg.subarray(2))]);
}

/** Ein PNG-Testbild (`testPng`) mit Kameradaten (eXIf) und einem Kommentar, beide mit `MARKER`. */
export function pngWithExif(width: number, height: number): Buffer {
  const png = testPng(width, height);
  const end = png.length - 12; // IEND: 4 Byte Länge, 4 Byte Typ, 4 Byte Prüfsumme
  return Buffer.concat([
    png.subarray(0, end),
    pngChunk('eXIf', exifTiff()),
    pngChunk('tEXt', Buffer.from(`Comment\0${MARKER}`, 'latin1')),
    png.subarray(end),
  ]);
}

/** Breite und Höhe einer PNG- oder JPEG-Datei, gelesen aus ihrem Kopf. */
export function imageSize(bytes: Uint8Array): { width: number; height: number; type: 'png' | 'jpeg' } {
  const data = Buffer.from(bytes);
  if (data.subarray(1, 4).toString('latin1') === 'PNG') return { width: data.readUInt32BE(16), height: data.readUInt32BE(20), type: 'png' };
  if (data[0] !== 0xff || data[1] !== 0xd8) throw new Error('weder PNG noch JPEG');
  for (let offset = 2; offset < data.length; ) {
    const marker = data[offset + 1];
    const length = data.readUInt16BE(offset + 2);
    // SOF0 bis SOF15 ohne DHT (C4), JPG (C8) und DAC (CC): dort stehen Höhe und Breite.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: data.readUInt16BE(offset + 5), width: data.readUInt16BE(offset + 7), type: 'jpeg' };
    }
    offset += 2 + length;
  }
  throw new Error('JPEG ohne Angabe der Größe');
}

/** Ob die Datei noch Kameradaten oder den Text aus `MARKER` enthält. */
export function hasCameraData(bytes: Uint8Array): boolean {
  const text = Buffer.from(bytes).toString('latin1');
  return text.includes(MARKER) || text.includes('Exif\0') || text.includes('eXIf');
}
