/**
 * Erlaubt im Text der Abschnitte nur einfache Gestaltung (Issue #22, Szenario S18 aus #9): Absätze, Links, fett,
 * kursiv, Aufzählungen. Wer später über den Bearbeitungsbereich (#23) Text speichert, soll damit kein Skript auf die
 * Seite bringen und nichts von fremden Servern laden lassen (NFA-03).
 */
import type { SatteriProcessorOptions } from '@astrojs/markdown-satteri';

type MdastPlugin = NonNullable<SatteriProcessorOptions['mdastPlugins']>[number];

// Ohne Schema („/fahrt“, „#oben“) oder mit einem dieser Schemata; alles andere (z. B. „javascript:“) ist kein Link.
const safeScheme = /^(https?|mailto|tel):/i;
const anyScheme = /^[a-z][a-z0-9+.-]*:/i;

/** Ob eine Adresse aus dem Text als Link stehen bleiben darf. */
export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  return safeScheme.test(trimmed) || !anyScheme.test(trimmed);
}

/**
 * Plugin für den Markdown-Übersetzer von Astro: HTML im Text erscheint als sichtbarer Text statt als Element; Bilder
 * werden zu ihrem Beschreibungstext (Bilder erst mit #25); Links mit unsicherer Adresse bleiben nur als Text stehen.
 */
export const plainMarkdown: MdastPlugin = {
  name: 'plain-markdown',
  html: (node) => ({ type: 'text', value: node.value }),
  image: (node) => ({ type: 'text', value: node.alt ?? '' }),
  imageReference: (node) => ({ type: 'text', value: node.alt ?? '' }),
  link: (node, context) => {
    if (!isSafeUrl(node.url)) context.replaceNode(node, [...node.children]);
  },
  // Link-Verweise wie „[Text][1]“ mit „[1]: javascript:…“ bekommen eine leere Adresse statt der unsicheren.
  definition: (node, context) => {
    if (!isSafeUrl(node.url)) context.setField(node, 'url', '');
  },
};
