# Erscheinungsbild

Wie die Vereinsseite aussieht (NFA-04, Issue #4), damit neue Seiten und Inhalte (#5, #6, #7) gleich dazu passen. Die Werte selbst stehen nur in `src/styles/theme.css`; hier steht, wofür sie da sind. Einzige Ausnahme: Das Symbol im Browser-Tab (`src/lib/logo.ts`) trägt Karamell als festen Wert, weil eine eigene Bilddatei die Farbnamen der Seite nicht lesen kann; ein Test prüft, dass beide gleich sind. Warum es so ist: `docs/entscheidungen.md`, 04.12.2026, „Erscheinungsbild (#4)“.

## Farben

Seiten verwenden nur die Rollen, nie eigene Farbwerte. Die dunkle Darstellung schaltet automatisch nach Einstellung des Handys um.

| Rolle | Wofür | hell | dunkel |
|---|---|---|---|
| `--color-page` | Hintergrund des Inhalts | Creme | Dunkelbraun |
| `--color-header` | Kopf jeder Seite | Sand | etwas helleres Braun |
| `--color-text` | Überschriften und Text | Grau-Schwarz | Creme |
| `--color-link` | Links und kleine Hervorhebungen | Karamell dunkel | helles Karamell |
| `--color-line` | dünne Linien (z. B. über der Fußzeile) | Karamell | Karamell |
| `--color-logo` | Logo | Karamell | helles Karamell |

Grenzen für Schrift (Kontrast nach WCAG AA):
- **Karamell** (`--caramel`) nie für normale Schrift, nur für Logo, Linien und große Schrift.
- **Links stehen auf dem Inhalt, nicht im Sand-Kopf.** Karamell dunkel reicht auf Sand nicht; braucht der Kopf einmal Links, bekommt er eine eigene, dunklere Rolle.
- Neue Paare aus Schrift und Hintergrund prüft der Rauchtest `tests/e2e/erscheinungsbild.spec.ts` automatisch; eine neue Seite kommt dort in die Liste `pages`.

## Schriften

Alle kommen mit der Seite, nicht von fremden Servern.

- **Playfair Display** (`--font-heading`): Überschriften.
- **Montserrat** (`--font-text`): Text, Links, Fußzeile.
- **Pinyon Script** (`--font-script`): nur im Logo.

## Abstände

`--space-xs` bis `--space-xl` (vom halben bis zum Vierfachen der normalen Schriftgröße) für Abstände zwischen Blöcken; `--measure` ist die größte Breite des Inhalts, damit Zeilen am Rechner nicht zu lang werden.

## Aufteilung

Jede Seite nutzt `src/layouts/Base.astro`; das bringt Kopf, Fußzeile und Stil mit.

- **Startseite** (`<Base … home>`): hoher Sand-Kopf mit großem Logo.
- **Alle anderen Seiten:** schmaler Sand-Kopf mit kleinem Logo, das zur Startseite führt.
- Darunter der Inhalt auf Creme, unten die Fußzeile mit einer dünnen Karamell-Linie darüber: links „© 2026 Ski Club Piste&Prosecco“, rechts „Impressum · Datenschutz“; reicht der Platz nicht (iPhone), untereinander und linksbündig. Sie steht immer ganz unten, auch wenn die Seite kürzer als der Bildschirm ist.

## Knöpfe und Formulare

Seit der Anmeldung zur Fahrt (#34); die Werte stehen in `src/styles/theme.css` unter „Anmeldung zur Fahrt“, die des Bearbeitungsbereichs in `src/pages/redaktion.astro`.

- **Knopf** (z. B. „Jetzt anmelden“, „Anmelden“): Fläche in der Linkfarbe, Schrift in der Farbe der Seite, leicht abgerundet. Hell wie dunkel mindestens Kontrast 4,5.
- **Eingabefelder:** volle Breite der Textspalte, dünner Rand, auf öffentlichen Seiten (`/anmeldung`) in der Schriftfarbe, im Bearbeitungsbereich `/redaktion` in Karamell (Farbe der Linien), Schrift mindestens 16 Pixel (sonst zoomt das iPhone beim Antippen heran). Die Beschriftung steht fett darüber.
- **Meldungen am Feld** (z. B. „Bitte ausfüllen“) stehen fett direkt unter dem Feld, das Feld bekommt einen dickeren Rand. Keine eigene Warnfarbe, damit der Kontrast hell wie dunkel stimmt.

## Logo und Symbol im Tab

Vorläufige Nachzeichnung (`src/components/Logo.astro`): Berg, „SKI CLUB“, „Piste & Prosecco“. Der Berg allein ist das Symbol im Browser-Tab (`/favicon.svg`). Das echte Logo ersetzt beides (#17).
