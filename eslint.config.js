import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Linter-Regeln nach CONTRIBUTING.md, Abschnitt 2 (wie in sebivtt/bingo, mit Astro statt React). */
export default defineConfig(
  { ignores: ['dist', '.astro', '.wrangler', 'playwright-report', 'test-results'] },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  // Unterdrückungen nur mit Begründung (CONTRIBUTING.md, Abschnitt 2): `// eslint-disable-line regel -- warum`.
  comments.recommended,
  {
    rules: { '@eslint-community/eslint-comments/require-description': 'error' },
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 12],
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-console': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description' }],
    },
  },
  {
    files: ['tests/**/*.ts'],
    // describe-Blöcke fassen mehrere Tests zusammen und dürfen länger sein.
    rules: { 'max-lines-per-function': 'off' },
  },
);
