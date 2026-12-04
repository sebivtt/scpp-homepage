// @ts-check
import { defineConfig } from 'astro/config';

// Reine Dateien ohne Server (docs/entscheidungen.md, 04.12.2026, Technik Nr. 1); Cloudflare liefert sie aus.
export default defineConfig({
  site: 'https://scpisteundprosecco.de',
  // Seiten als impressum.html statt impressum/index.html: Cloudflare liefert sie so unter /impressum aus,
  // ohne Umleitung auf /impressum/. Die festen Adressen, auf die Bingo verlinkt, antworten damit direkt (#3).
  build: { format: 'file' },
});
