// @ts-check
import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { plainMarkdown } from './src/lib/plain-markdown.ts';

// Reine Dateien ohne Server (docs/entscheidungen.md, 04.12.2026, Technik Nr. 1); Cloudflare liefert sie aus.
export default defineConfig({
  site: 'https://scpisteundprosecco.de',
  // Seiten als impressum.html statt impressum/index.html: Cloudflare liefert sie so unter /impressum aus,
  // ohne Umleitung auf /impressum/. Die festen Adressen, auf die Bingo verlinkt, antworten damit direkt (#3).
  // Stile immer als eigene Datei statt direkt in der Seite: Die Sicherheitsangaben erlauben nur Stile von der eigenen
  // Seite (src/lib/security-headers.ts, #50).
  build: { format: 'file', inlineStylesheets: 'never' },
  markdown: {
    // Texte der Abschnitte (#22): ohne HTML und Skripte (plain-markdown.ts). Ohne „schlaue“ Satzzeichen, weil die
    // englische Anführungszeichen setzen würden; der Wortlaut bleibt so, wie er in der Datei steht.
    // Fußnoten aus: Sie brächten eine englische Überschrift „Footnotes“ unter den Abschnitt (unabhängige Prüfung, Befund 1).
    processor: satteri({
      mdastPlugins: [plainMarkdown],
      features: { smartPunctuation: false, gfm: { footnotes: false } },
    }),
  },
});
