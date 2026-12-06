/**
 * Bereitet im Browser ein gewähltes Foto zum Speichern vor (Issue #33, S1, S3, S8, S12): auf höchstens 1600 Pixel
 * Breite verkleinern und neu speichern. Weil das Bild dabei neu gezeichnet wird, fallen Aufnahmeort und Kameradaten
 * weg; nur die Bildpunkte bleiben. Die Datei verlässt den Browser erst beim Speichern, und nur in dieser Form.
 */
import { scaledSize, uploadKind } from './images.ts';

/** Ein fertig vorbereitetes Bild: Inhalt in Base64 (so nimmt GitHub ihn an) und die Endung des Dateinamens. */
export interface PreparedImage {
  base64: string;
  extension: 'jpg' | 'png';
}

/** Lädt die Datei als Bild; scheitert, wenn der Browser die Art nicht lesen kann (z. B. HEIC außerhalb von Apple-Geräten). */
async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => reject(reader.error ?? new Error('Datei ließ sich nicht lesen.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Verkleinert ein Foto und speichert es neu: PNG bleibt PNG (wegen durchsichtiger Flächen), JPEG und HEIC werden
 * JPEG. Gibt `undefined` zurück, wenn die Datei nicht erlaubt ist oder der Browser sie nicht lesen kann (S8).
 * Die Drehung aus den Kameradaten (Hochformat) übernimmt der Browser beim Zeichnen, bevor sie wegfallen.
 */
export async function prepareImage(file: File): Promise<PreparedImage | undefined> {
  const kind = uploadKind(file);
  if (!kind) return undefined;
  let image: HTMLImageElement;
  try {
    image = await decode(file);
  } catch {
    // Unlesbar: kein Fehler im Programm, sondern ein Fall von S8; der Hinweis dazu kommt von der Oberfläche.
    return undefined;
  }
  if (!image.naturalWidth || !image.naturalHeight) return undefined;
  const { width, height } = scaledSize(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  const png = kind === 'png';
  const blob = await toBlob(canvas, png ? 'image/png' : 'image/jpeg');
  if (!blob) return undefined;
  return { base64: await toBase64(blob), extension: png ? 'png' : 'jpg' };
}
