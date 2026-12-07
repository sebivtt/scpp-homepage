// Kontrast nach WCAG AA für alle sichtbaren Texte einer Seite (NFA-04). Aus tests/e2e/erscheinungsbild.spec.ts
// hierher verschoben (#34), damit auch die Seiten der Anmeldung mit offenem Formular denselben Maßstab bekommen.
import type { Page } from '@playwright/test';

/** Ein Text, dessen Farbe auf seinem Hintergrund zu wenig Kontrast hat. */
export interface ContrastProblem {
  text: string;
  color: string;
  background: string;
  ratio: number;
  required: number;
}

/**
 * Rechnet für jeden sichtbaren Text der Seite das Paar aus Schriftfarbe und Hintergrund nach (WCAG 2.1, AA).
 * Der Hintergrund ist der des nächsten Elements darüber, das eine deckende Farbe hat. Das Logo ist ausgenommen,
 * weil WCAG Schriftzüge in Logos nicht erfasst; es hat keinen Text, der nur dort steht.
 */
export async function contrastProblems(page: Page): Promise<ContrastProblem[]> {
  return page.evaluate(() => {
    const parse = (value: string) => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (!match) throw new Error(`Unbekannte Farbe: ${value}`);
      const [r, g, b, a = 1] = match[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const channel = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const backgroundOf = (element: Element | null): string => {
      for (let current = element; current; current = current.parentElement) {
        const color = getComputedStyle(current).backgroundColor;
        if (parse(color).a === 1) return color;
      }
      return 'rgb(255, 255, 255)';
    };

    const visibleTextElement = (node: Node): HTMLElement | null => {
      const element = node.parentElement;
      if (!element || !node.textContent?.trim() || element.closest('svg')) return null;
      const style = getComputedStyle(element);
      const hidden = style.visibility === 'hidden' || style.display === 'none' || element.getClientRects().length === 0;
      return hidden ? null : element;
    };

    const problems: ContrastProblem[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = visibleTextElement(node);
      if (!element) continue;
      const style = getComputedStyle(element);
      const color = style.color;
      const background = backgroundOf(element);
      const foreground = parse(color);
      if (foreground.a !== 1) throw new Error(`Durchscheinende Schrift wird nicht nachgerechnet: ${color}`);
      const [light, dark] = [luminance(foreground), luminance(parse(background))].sort((x, y) => y - x);
      const ratio = (light + 0.05) / (dark + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const required = large ? 3 : 4.5;
      if (ratio < required) {
        problems.push({ text: (node.textContent ?? '').trim().slice(0, 40), color, background, ratio, required });
      }
    }
    return problems;
  });
}
