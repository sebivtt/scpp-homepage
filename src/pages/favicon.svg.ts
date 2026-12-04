// Symbol im Browser-Tab (Issue #4): beim Bauen als feste Datei /favicon.svg geschrieben.
import type { APIRoute } from 'astro';
import { faviconSvg } from '../lib/logo.ts';

/** Liefert den Berg aus dem Logo als SVG-Datei. */
export const GET: APIRoute = () =>
  new Response(faviconSvg(), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
