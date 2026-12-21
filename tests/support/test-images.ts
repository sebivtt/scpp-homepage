// Erfundene Testbilder mit Kameradaten für die Tests zum Einfügen von Bildern in /redaktion (Issue #33, Teil B von
// #25) und der Prüfer, ob ein gespeichertes Bild noch Kameradaten enthält (#71). Die Kameradaten nennen Hersteller
// (mit dem auffälligen Text `MARKER`), Modell, Aufnahmedatum und einen erfundenen Aufnahmeort (GPS). Keine echten Fotos.
import { pngChunk, testPng } from './site-copy.ts';

/** Steht in den erfundenen Kameradaten jedes Testbilds; darf nach dem Hochladen nirgends mehr vorkommen. */
export const MARKER = 'Musterkamera GPS 47.1234 N 11.8765 O';

/** Ein Eintrag in einem Verzeichnis der Zusatzdaten (EXIF): Kennung, Art, Anzahl und Inhalt, oder ein Unterverzeichnis. */
export type ExifEntry = { tag: number; type: number; count: number; data: Buffer } | { tag: number; ifd: ExifEntry[] };

const ASCII = 2;
const SHORT = 3;
const LONG = 4;
const RATIONAL = 5;

/** Kennungen der Einträge, die im Prüfer und in den Testbildern vorkommen (Namen wie im EXIF-Standard). */
export const TAG = {
  make: 0x010f,
  model: 0x0110,
  dateTime: 0x0132,
  exifIfd: 0x8769,
  gpsIfd: 0x8825,
  dateTimeOriginal: 0x9003,
  colorSpace: 0xa001,
  pixelXDimension: 0xa002,
  pixelYDimension: 0xa003,
  gpsLatitudeRef: 0x0001,
  gpsLatitude: 0x0002,
  gpsLongitudeRef: 0x0003,
  gpsLongitude: 0x0004,
} as const;

/** Hilfen für Einträge; `bigEndian` wie in der Datei, in die sie kommen. */
export const exifValue = {
  text: (tag: number, value: string): ExifEntry => {
    const data = Buffer.from(`${value}\0`, 'latin1');
    return { tag, type: ASCII, count: data.length, data };
  },
  short: (tag: number, value: number, bigEndian = false): ExifEntry => {
    const data = Buffer.alloc(2);
    if (bigEndian) data.writeUInt16BE(value);
    else data.writeUInt16LE(value);
    return { tag, type: SHORT, count: 1, data };
  },
  long: (tag: number, value: number, bigEndian = false): ExifEntry => {
    const data = Buffer.alloc(4);
    if (bigEndian) data.writeUInt32BE(value);
    else data.writeUInt32LE(value);
    return { tag, type: LONG, count: 1, data };
  },
  /** Grad, Minuten, Sekunden als drei Brüche (Zähler/Nenner), so wie GPS-Angaben gespeichert werden. */
  degrees: (tag: number, values: [number, number][], bigEndian = false): ExifEntry => {
    const data = Buffer.alloc(values.length * 8);
    values.forEach(([numerator, denominator], index) => {
      if (bigEndian) {
        data.writeUInt32BE(numerator, index * 8);
        data.writeUInt32BE(denominator, index * 8 + 4);
      } else {
        data.writeUInt32LE(numerator, index * 8);
        data.writeUInt32LE(denominator, index * 8 + 4);
      }
    });
    return { tag, type: RATIONAL, count: values.length, data };
  },
};

/**
 * Baut Zusatzdaten im Format EXIF (TIFF), wie sie in JPEG (Abschnitt APP1) und PNG (Abschnitt eXIf) stehen: Kopf
 * „II*“ (oder „MM“), das erste Verzeichnis direkt dahinter, längere Inhalte und Unterverzeichnisse danach.
 */
export function exifTiff(entries: ExifEntry[], bigEndian = false): Buffer {
  const chunks: Buffer[] = [];
  let size = 0;
  const place = (buffer: Buffer) => {
    const at = size;
    chunks.push(buffer);
    size += buffer.length;
    if (size % 2) place(Buffer.alloc(1)); // Inhalte beginnen an geraden Stellen
    return at;
  };
  const u16 = (buffer: Buffer, value: number, at: number) => (bigEndian ? buffer.writeUInt16BE(value, at) : buffer.writeUInt16LE(value, at));
  const u32 = (buffer: Buffer, value: number, at: number) => (bigEndian ? buffer.writeUInt32BE(value, at) : buffer.writeUInt32LE(value, at));

  const header = Buffer.alloc(8);
  header.write(bigEndian ? 'MM' : 'II', 0, 'latin1');
  u16(header, 42, 2);
  u32(header, 8, 4); // erstes Verzeichnis direkt dahinter
  place(header);

  const writeIfd = (list: ExifEntry[]): number => {
    const ifd = Buffer.alloc(2 + list.length * 12 + 4); // Anzahl, Einträge, 0 = kein weiteres Verzeichnis
    const at = place(ifd);
    u16(ifd, list.length, 0);
    list.forEach((entry, index) => {
      const offset = 2 + index * 12;
      u16(ifd, entry.tag, offset);
      if ('ifd' in entry) {
        u16(ifd, LONG, offset + 2);
        u32(ifd, 1, offset + 4);
        u32(ifd, writeIfd(entry.ifd), offset + 8);
      } else {
        u16(ifd, entry.type, offset + 2);
        u32(ifd, entry.count, offset + 4);
        if (entry.data.length <= 4) entry.data.copy(ifd, offset + 8);
        else u32(ifd, place(entry.data), offset + 8);
      }
    });
    return at;
  };
  writeIfd(entries);
  return Buffer.concat(chunks);
}

/**
 * Die erfundenen Kameradaten jedes Testbilds: Hersteller (`MARKER`), Modell, Aufnahmedatum (im ersten Verzeichnis und
 * im Verzeichnis für Aufnahmeangaben) und ein Aufnahmeort (GPS) mit erfundenen Zahlen.
 */
export function cameraExif(bigEndian = false): Buffer {
  const { text, degrees } = exifValue;
  return exifTiff(
    [
      text(TAG.make, MARKER),
      text(TAG.model, 'Musterkamera X1'),
      text(TAG.dateTime, '2027:02:19 10:30:00'),
      { tag: TAG.exifIfd, ifd: [text(TAG.dateTimeOriginal, '2027:02:19 10:30:00')] },
      {
        tag: TAG.gpsIfd,
        ifd: [
          text(TAG.gpsLatitudeRef, 'N'),
          degrees(TAG.gpsLatitude, [[47, 1], [7, 1], [2424, 100]], bigEndian),
          text(TAG.gpsLongitudeRef, 'E'),
          degrees(TAG.gpsLongitude, [[11, 1], [52, 1], [3540, 100]], bigEndian),
        ],
      },
    ],
    bigEndian,
  );
}

/**
 * Der Block, den WebKit auf Apple-Geräten beim Neuspeichern eines Bildes selbst schreibt (nachgeprüft bei der Klärung
 * von #71): nur Farbraum, Breite und Höhe im Verzeichnis für Aufnahmeangaben.
 */
export function webkitExif(width: number, height: number): Buffer {
  const { short, long } = exifValue;
  return exifTiff([{ tag: TAG.exifIfd, ifd: [short(TAG.colorSpace, 1), long(TAG.pixelXDimension, width), long(TAG.pixelYDimension, height)] }]);
}

/**
 * Der leere Photoshop-Block, den WebKit auf Apple-Geräten bei JPEG dazuschreibt: 8BIM 0x0404 mit Länge 0 und 0x0425
 * mit der Prüfsumme (MD5) eines leeren Inhalts.
 */
function webkitPhotoshopBlock(): Buffer {
  const resource = (id: number, data: Buffer) => {
    const head = Buffer.alloc(10);
    head.write('8BIM', 0, 'latin1');
    head.writeUInt16BE(id, 4);
    // Name leer (2 Byte), dann die Länge des Inhalts
    head.writeUInt32BE(data.length, 6);
    return Buffer.concat([head, data]);
  };
  const emptyMd5 = Buffer.from('d41d8cd98f00b204e9800998ecf8427e', 'hex');
  return Buffer.concat([Buffer.from('Photoshop 3.0\0', 'latin1'), resource(0x0404, Buffer.alloc(0)), resource(0x0425, emptyMd5)]);
}

/** Ein Abschnitt einer JPEG-Datei: Kennung, Länge, Inhalt. */
function jpegSegment(marker: number, payload: Buffer): Buffer {
  const header = Buffer.alloc(4);
  header.writeUInt16BE(marker, 0);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

const APP1 = 0xffe1;
const APP13 = 0xffed;

/** Setzt Zusatzdaten (EXIF, ohne Angabe die erfundenen Kameradaten) direkt hinter den Anfang einer JPEG-Datei. */
export function jpegWithExif(jpeg: Uint8Array, exif: Buffer = cameraExif()): Buffer {
  const segment = jpegSegment(APP1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), exif]));
  return Buffer.concat([Buffer.from(jpeg.subarray(0, 2)), segment, Buffer.from(jpeg.subarray(2))]);
}

/** Eine JPEG-Datei mit genau den Blöcken, die WebKit auf Apple-Geräten selbst schreibt (EXIF und leerer Photoshop-Block). */
export function jpegLikeWebkitOnMac(jpeg: Uint8Array, width: number, height: number): Buffer {
  const withExif = jpegWithExif(jpeg, webkitExif(width, height));
  return Buffer.concat([withExif.subarray(0, 2), jpegSegment(APP13, webkitPhotoshopBlock()), withExif.subarray(2)]);
}

/**
 * Ein PNG-Testbild (`testPng`) mit Zusatzdaten (eXIf, ohne Angabe die erfundenen Kameradaten) und, bei den
 * Kameradaten, einem Kommentar mit `MARKER`.
 */
export function pngWithExif(width: number, height: number, exif?: Buffer): Buffer {
  const png = testPng(width, height);
  const end = png.length - 12; // IEND: 4 Byte Länge, 4 Byte Typ, 4 Byte Prüfsumme
  const extra = exif ? [pngChunk('eXIf', exif)] : [pngChunk('eXIf', cameraExif()), pngChunk('tEXt', Buffer.from(`Comment\0${MARKER}`, 'latin1'))];
  return Buffer.concat([png.subarray(0, end), ...extra, png.subarray(end)]);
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

/** Alle EXIF-Blöcke (eXIf) einer PNG-Datei. */
function pngExifBlocks(data: Buffer): Buffer[] {
  const blocks: Buffer[] = [];
  for (let offset = 8; offset + 8 <= data.length; ) {
    const length = data.readUInt32BE(offset);
    if (data.subarray(offset + 4, offset + 8).toString('latin1') === 'eXIf') blocks.push(data.subarray(offset + 8, offset + 8 + length));
    offset += 12 + length;
  }
  return blocks;
}

/**
 * Alle EXIF-Blöcke (APP1 „Exif“) einer JPEG-Datei, ohne ihren Vorspann; `undefined`, wenn sich die Abschnitte nicht bis
 * zu den Bilddaten lesen lassen.
 */
function jpegExifBlocks(data: Buffer): Buffer[] | undefined {
  const blocks: Buffer[] = [];
  for (let offset = 2; ; ) {
    if (data[offset] !== 0xff) return undefined;
    while (data[offset + 1] === 0xff) offset += 1; // Füllbytes vor einer Kennung sind erlaubt
    const marker = data[offset + 1];
    if (marker === 0xda || marker === 0xd9) return blocks; // ab hier nur noch Bilddaten
    if (offset + 4 > data.length) return undefined;
    const length = data.readUInt16BE(offset + 2);
    const payload = data.subarray(offset + 4, offset + 2 + length);
    if (marker === 0xe1 && payload.subarray(0, 6).toString('latin1') === 'Exif\0\0') blocks.push(payload.subarray(6));
    offset += 2 + length;
  }
}

/** Alle EXIF-Blöcke einer PNG- oder JPEG-Datei; `undefined`, wenn sich eine JPEG-Datei nicht lesen lässt. */
function exifBlocks(data: Buffer): Buffer[] | undefined {
  if (data.subarray(1, 4).toString('latin1') === 'PNG') return pngExifBlocks(data);
  if (data[0] === 0xff && data[1] === 0xd8) return jpegExifBlocks(data);
  return [];
}

/** Einträge, die auf Kamera, Aufnahmeort oder Aufnahmedatum schließen lassen; alles andere (z. B. Farbraum, Breite, Höhe) ist erlaubt. */
const CAMERA_TAGS = new Set([
  TAG.make,
  TAG.model,
  TAG.dateTime,
  TAG.gpsIfd, // Aufnahmeort
  TAG.dateTimeOriginal,
  0x9004, // Datum der Digitalisierung
  0xa430, // Besitzer der Kamera
  0xa431, // Seriennummer der Kamera
  0xa433, // Hersteller des Objektivs
  0xa434, // Modell des Objektivs
  0xa435, // Seriennummer des Objektivs
]);

/** Ob ein EXIF-Block einen der `CAMERA_TAGS` enthält; durchsucht alle Verzeichnisse. Unlesbares gilt als gefunden. */
function exifHasCameraTags(tiff: Buffer): boolean {
  const order = tiff.subarray(0, 2).toString('latin1');
  if (order !== 'II' && order !== 'MM') return true;
  const bigEndian = order === 'MM';
  const u16 = (at: number) => (bigEndian ? tiff.readUInt16BE(at) : tiff.readUInt16LE(at));
  const u32 = (at: number) => (bigEndian ? tiff.readUInt32BE(at) : tiff.readUInt32LE(at));
  try {
    if (u16(2) !== 42) return true;
    const pending = [u32(4)];
    const seen = new Set<number>();
    while (pending.length > 0) {
      const at = pending.pop() as number;
      if (at === 0 || seen.has(at)) continue;
      seen.add(at);
      const count = u16(at);
      for (let index = 0; index < count; index += 1) {
        const tag = u16(at + 2 + index * 12);
        if (CAMERA_TAGS.has(tag)) return true;
        if (tag === TAG.exifIfd) pending.push(u32(at + 2 + index * 12 + 8));
      }
      pending.push(u32(at + 2 + count * 12)); // nächstes Verzeichnis (z. B. für ein Vorschaubild)
    }
    return false;
  } catch {
    return true; // Verweis zeigt aus dem Block heraus
  }
}

/**
 * Ob die Datei noch Kameradaten enthält (#71): den Text aus `MARKER` oder in einem EXIF-Block Angaben zur Kamera, einen
 * Aufnahmeort (GPS) oder ein Aufnahmedatum. Der Block, den WebKit auf Apple-Geräten selbst schreibt (Farbraum, Breite,
 * Höhe; bei JPEG dazu ein leerer Photoshop-Block), gilt als sauber. Unlesbares gilt als gefunden.
 */
export function hasCameraData(bytes: Uint8Array): boolean {
  const data = Buffer.from(bytes);
  if (data.toString('latin1').includes(MARKER)) return true;
  const blocks = exifBlocks(data);
  return blocks === undefined || blocks.some(exifHasCameraTags);
}
