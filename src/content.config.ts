/**
 * Inhalte der Seite als Textdateien (SPT-02 Teil A, Issue #22). Jeder Abschnitt der Startseite ist eine Datei in
 * `src/content/sections/`: oben Überschrift (`title`) und Position (`position`), darunter der Text in Markdown.
 * Der Dateiname ohne `.md` wird zur Kennung des Abschnitts (z. B. `ueber-uns`); `bingo` steht immer zuletzt.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const sections = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/sections' }),
  schema: z.object({
    title: z.string({ error: 'Die Überschrift (title) fehlt.' }).trim().min(1, 'Die Überschrift (title) ist leer.'),
    position: z.number({ error: 'Die Position (position) fehlt oder ist keine Zahl.' }),
  }),
});

export const collections = { sections };
