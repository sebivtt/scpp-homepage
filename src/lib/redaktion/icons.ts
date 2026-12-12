/**
 * Symbole für die Knöpfe in /redaktion (#46, Anmerkung von Sebastian aus der Vorschau vom 12.12.2026): Auf dem Handy
 * stehen statt der Wörter Symbole, damit jede Reihe Knöpfe in eine Zeile passt; am Rechner bleiben die Wörter. Welche
 * von beiden zu sehen ist, entscheidet `redaktion.astro`. Die Symbole sind Teil der Seite, nichts kommt von einem
 * fremden Server (NFA-03).
 */
import { h } from './dom.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** Gezeichnete Symbole als Linien in einem Feld von 24 × 24. */
const DRAWN = {
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  image: 'M3 5h18v14H3zM3 17l5-6 4 4 3-3 6 5',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
} as const;

/** Symbole aus einem Buchstaben, wie in deutschen Schreibprogrammen: dickes F für Fett, schräges K für Kursiv. */
const LETTERS = { bold: 'F', italic: 'K' } as const;

export type ButtonSymbol = keyof typeof DRAWN | keyof typeof LETTERS;

function drawn(path: string) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVG, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

/**
 * Baut einen Knopf mit Wort und Symbol. Vorgelesen wird immer das Wort (`aria-label`), auch wenn auf dem Handy nur das
 * Symbol zu sehen ist; so finden auch die Tests den Knopf weiter über sein Wort.
 */
export function symbolButton(label: string, symbol: ButtonSymbol, props: Record<string, string | boolean | ((event: Event) => void)>) {
  const icon = symbol in LETTERS
    ? h('span', { class: `icon icon-${symbol}`, 'aria-hidden': 'true' }, LETTERS[symbol as keyof typeof LETTERS])
    : drawn(DRAWN[symbol as keyof typeof DRAWN]);
  return h('button', { ...props, 'aria-label': label }, icon, h('span', { class: 'button-label' }, label));
}
