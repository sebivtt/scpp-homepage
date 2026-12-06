/**
 * Erlaubt im Text der Abschnitte nur einfache Gestaltung (Issue #22, Szenario S18 aus #9): Absätze, Links, fett,
 * kursiv, Aufzählungen, dazu Bilder aus dem Bilder-Ordner der Abschnitte (#32). Wer über den Bearbeitungsbereich (#23)
 * Text speichert, soll damit kein Skript auf die Seite bringen und nichts von fremden Servern laden lassen (NFA-03).
 */
import type { SatteriProcessorOptions } from '@astrojs/markdown-satteri';
import { IMAGE_DIR, isSectionImageUrl, MAX_IMAGES_PER_SECTION } from './section-images.ts';

type MdastPluginEntry = NonNullable<SatteriProcessorOptions['mdastPlugins']>[number];
type MdastPlugin = Extract<MdastPluginEntry, { name: string }>;
/** Erweiterung, die der Übersetzer für jede Datei neu anlegt; so zählt sie die Bilder je Abschnitt. */
type MdastPluginFactory = Extract<MdastPluginEntry, (...args: never[]) => unknown>;

// Ohne Schema („/fahrt“, „#oben“) oder mit einem dieser Schemata; alles andere (z. B. „javascript:“) ist kein Link.
const safeScheme = /^(https?|mailto|tel):/i;
const anyScheme = /^[a-z][a-z0-9+.-]*:/i;

/** Ob eine Adresse aus dem Text als Link stehen bleiben darf. */
export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  return safeScheme.test(trimmed) || !anyScheme.test(trimmed);
}

/** Dateiname des Abschnitts für Fehlermeldungen beim Bau, z. B. `gruendungsfahrt.md`. */
function fileName(fileURL: URL | undefined): string {
  return fileURL ? decodeURIComponent(fileURL.pathname.split('/').at(-1) ?? '') : 'unbekannte Datei';
}

/**
 * Plugin für den Markdown-Übersetzer von Astro, je Abschnitt neu angelegt (`file` ist dessen Dateiname).
 * Bilder mit der Adresse `bilder/<datei>` bleiben Bilder; Astro holt die Datei aus dem Bilder-Ordner und liefert sie
 * mit der Seite aus (#32, S1, S10). Alle anderen Bilder (fremde Server, andere Ordner, andere Dateiarten) werden zu
 * ihrem Beschreibungstext (S9). Hat ein Abschnitt mehr als `MAX_IMAGES_PER_SECTION` Bilder, bricht der Bau mit dem
 * Dateinamen ab, damit nie zu viele online gehen; fehlt eine Bilddatei, bricht Astro selbst den Bau ab.
 * HTML im Text erscheint als sichtbarer Text statt als Element; Links mit unsicherer Adresse bleiben nur als Text
 * stehen. Alles andere, was Markdown kann, wird zu einfachem Text (unabhängige Prüfung zu #22, Befund 1):
 * Zwischentitel würden die Reihenfolge der Abschnitte durcheinanderbringen, Code-Blöcke tragen ein fremdes dunkles
 * Aussehen, Tabellen passen nicht aufs Handy. Fußnoten schaltet `astro.config.mjs` ab.
 */
function createPlainMarkdown(file: string): MdastPlugin {
  let images = 0;
  return {
    name: 'plain-markdown',
    html: (node) => ({ type: 'text', value: node.value }),
    image: (node, context) => {
      if (!isSectionImageUrl(node.url)) return { type: 'text', value: node.alt ?? '' };
      // Ein Titel („![…](bilder/x.png "Titel")“) erschiene am Rechner als Hinweis; sichtbar soll nichts sein (#25, Frage 4).
      context.setField(node, 'title', null);
      images += 1;
      if (images > MAX_IMAGES_PER_SECTION) {
        throw new Error(`Höchstens ${MAX_IMAGES_PER_SECTION} Bilder je Abschnitt: ${file} hat mehr. Bitte Bilder (${IMAGE_DIR}/…) aus dem Text nehmen.`);
      }
      return undefined;
    },
    // Bilder mit Verweis („![Text][1]“) bleiben Text: Der Bearbeitungsbereich schreibt sie nie so (#33).
    imageReference: (node) => ({ type: 'text', value: node.alt ?? '' }),
    link: (node, context) => {
      if (!isSafeUrl(node.url)) context.replaceNode(node, [...node.children]);
    },
    heading: (node) => ({ type: 'paragraph', children: [{ type: 'strong', children: [...node.children] }] }),
    code: (node) => ({ type: 'paragraph', children: [{ type: 'text', value: node.value }] }),
    inlineCode: (node) => ({ type: 'text', value: node.value }),
    table: (node, context) => {
      const rows = node.children.map((row) => row.children.map((cell) => context.textContent(cell)).join(' · '));
      context.replaceNode(
        node,
        rows.map((row) => ({ type: 'paragraph', children: [{ type: 'text', value: row }] })),
      );
    },
    delete: (node, context) => context.replaceNode(node, [...node.children]),
    blockquote: (node, context) => context.replaceNode(node, [...node.children]),
    thematicBreak: (node, context) => context.removeNode(node),
    // Aufgabenlisten („- [x] …“) werden zu einfachen Aufzählungen, ohne Kästchen zum Ankreuzen.
    listItem: (node, context) => {
      if (typeof node.checked === 'boolean') context.setField(node, 'checked', null);
    },
    // Link-Verweise wie „[Text][1]“ mit „[1]: javascript:…“ bekommen eine leere Adresse statt der unsicheren.
    definition: (node, context) => {
      if (!isSafeUrl(node.url)) context.setField(node, 'url', '');
    },
  };
}

/** Erweiterung des Markdown-Übersetzers für die Abschnitte (`createPlainMarkdown`), eingebunden in `astro.config.mjs`. */
export const plainMarkdown: MdastPluginFactory = ({ fileURL }) => createPlainMarkdown(fileName(fileURL));
