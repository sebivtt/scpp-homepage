/**
 * Regeln für Bilder im Bearbeitungsbereich (Issue #33, Teil B von #25), ohne Browser, damit sie sich einzeln testen
 * lassen: welche Dateien erlaubt sind, wie groß ein Bild gespeichert wird, wie es in den Text kommt und wie die Datei
 * heißt. Das Verkleinern selbst macht `image-file.ts` im Browser. Warum so: `docs/entscheidungen.md`, Eintrag zu #33.
 */
import { IMAGE_DIR } from '../section-images.ts';
import type { Edit } from './formatting.ts';

/** Größte erlaubte Datei beim Hochladen (Klärung von #25, Frage 6). */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
/** Breiter wird kein Bild gespeichert (Klärung von #25, Frage 6). */
const MAX_IMAGE_WIDTH = 1600;

/** Erlaubte Fotos: JPEG, PNG und HEIC (so speichern iPhones). */
type UploadKind = 'jpeg' | 'png' | 'heic';

const kindByType: Record<string, UploadKind> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heic',
};
const kindByExtension: Record<string, UploadKind> = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', heic: 'heic', heif: 'heic' };

/** Erlaubte Arten und Endungen für die Dateiauswahl im Browser (`accept`); die Endungen, weil nicht jeder HEIC als Art kennt. */
export const UPLOAD_ACCEPT = [...Object.keys(kindByType), ...Object.keys(kindByExtension).map((extension) => `.${extension}`)].join(',');

/**
 * Welche Art Foto eine gewählte Datei ist, oder `undefined`, wenn sie sich nicht verwenden lässt (S8): andere Art,
 * leer oder größer als 20 MB. Die Art kommt vom Browser; fehlt sie (manche Browser kennen HEIC nicht), zählt die
 * Endung. Ob der Browser das Bild wirklich lesen kann, zeigt sich erst beim Verkleinern.
 */
export function uploadKind(file: { name: string; type: string; size: number }): UploadKind | undefined {
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) return undefined;
  if (file.type) return kindByType[file.type.toLowerCase()];
  return kindByExtension[file.name.split('.').at(-1)?.toLowerCase() ?? ''];
}

/** Größe, in der ein Bild gespeichert wird: höchstens 1600 Pixel breit, gleiche Proportionen, nie vergrößert (S12). */
export function scaledSize(width: number, height: number): { width: number; height: number } {
  if (width <= MAX_IMAGE_WIDTH) return { width, height };
  return { width: MAX_IMAGE_WIDTH, height: Math.round((height * MAX_IMAGE_WIDTH) / width) };
}

/**
 * Schützt Zeichen, die Markdown sonst als Gestaltung liest, damit die Beschreibung so ankommt, wie sie getippt wurde.
 * Zeilenumbrüche werden zu Leerzeichen: Eine leere Zeile würde das Bild sonst in zwei Absätze zerreißen.
 */
function escapeDescription(description: string): string {
  return description.replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>&!]/g, '\\$&');
}

/**
 * Fügt ein Bild als eigenen Absatz an der Schreibmarke ein (S1); ist Text markiert, dahinter, damit nichts
 * verloren geht. Davor und dahinter steht je eine leere Zeile, so steht das Bild auf der Startseite zwischen den
 * Absätzen. Die Schreibmarke steht danach hinter dem Bild.
 */
export function insertImage({ text, end }: Edit, fileName: string, description: string): Edit {
  const before = text.slice(0, end).trimEnd();
  const after = text.slice(end).trimStart();
  const image = `![${escapeDescription(description)}](${IMAGE_DIR}/${fileName})`;
  const head = before ? `${before}\n\n${image}` : image;
  const result = after ? `${head}\n\n${after}` : head;
  const cursor = after ? head.length + 2 : head.length;
  return { text: result, start: cursor, end: cursor };
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Ein neuer, noch nicht vergebener Dateiname im Bilder-Ordner, z. B. `bild-20261206-102030-k3x9.jpg` (Datum und
 * Uhrzeit in UTC, dazu vier zufällige Zeichen). Nicht aus der Beschreibung gebildet, weil die freiwillig ist.
 */
export function newImageName(extension: 'jpg' | 'png', taken: Iterable<string>, now = new Date()): string {
  const used = new Set(taken);
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  for (;;) {
    const random = Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => (byte % 36).toString(36)).join('');
    const name = `bild-${stamp}-${random}.${extension}`;
    if (!used.has(name)) return name;
  }
}
