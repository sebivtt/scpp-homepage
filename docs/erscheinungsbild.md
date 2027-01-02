# Erscheinungsbild

Wie die Vereinsseite aussieht (NFA-04, Issue #4), damit neue Seiten und Inhalte (#5, #6, #7) gleich dazu passen. Die Werte selbst stehen nur in `src/styles/theme.css`; hier steht, wofür sie da sind. Ausgenommen sind zwei Dateien unter `public/`, das Symbol im Browser-Tab (`favicon.svg`, Dunkelblau und Creme) und das Vorschaubild für geteilte Links (`link-preview.png`, Dunkelblau und Sand): Sie tragen ihre Farben fest, weil eine eigene Bilddatei die Farbnamen der Seite nicht lesen kann; Tests prüfen, dass sie mit `src/styles/theme.css` übereinstimmen. Warum es so ist: `docs/entscheidungen.md`, „Erscheinungsbild (#4)“ (04.12.2026) und „Echtes Vereinslogo (#17)“ (29.12.2026).

## Farben

Seiten verwenden nur die Rollen, nie eigene Farbwerte. Die dunkle Darstellung schaltet automatisch nach Einstellung des Handys um.

| Rolle | Wofür | hell | dunkel |
|---|---|---|---|
| `--color-page` | Hintergrund des Inhalts | Creme | Dunkelbraun |
| `--color-header` | Kopf jeder Seite | Sand | etwas helleres Braun |
| `--color-text` | Überschriften und Text | Grau-Schwarz | Creme |
| `--color-link` | Links und kleine Hervorhebungen | Karamell dunkel | helles Karamell |
| `--color-line` | dünne Linien (z. B. über der Fußzeile) | Karamell | Karamell |
| `--color-logo` | nur das Logo | Dunkelblau | Creme |

Grenzen für Schrift (Kontrast nach WCAG AA):
- **Karamell** (`--caramel`) nie für normale Schrift, nur für Linien und große Schrift.
- **Links stehen auf dem Inhalt, nicht im Sand-Kopf.** Karamell dunkel reicht auf Sand nicht; braucht der Kopf einmal Links, bekommt er eine eigene, dunklere Rolle.
- Neue Paare aus Schrift und Hintergrund prüft der Rauchtest `tests/e2e/erscheinungsbild.spec.ts` automatisch; eine neue Seite kommt dort in die Liste `pages`.

## Schriften

Alle kommen mit der Seite, nicht von fremden Servern.

- **Playfair Display** (`--font-heading`): Überschriften.
- **Montserrat** (`--font-text`): Text, Links, Fußzeile.

Die Schriftzüge im Logo sind gezeichnet und brauchen keine Schriftdatei.

## Abstände

`--space-xs` bis `--space-xl` (vom halben bis zum Vierfachen der normalen Schriftgröße) für Abstände zwischen Blöcken; `--measure` ist die größte Breite des Inhalts, damit Zeilen am Rechner nicht zu lang werden.

## Aufteilung

Jede Seite nutzt `src/layouts/Base.astro`; das bringt Kopf, Fußzeile und Stil mit.

- **Startseite** (`<Base … home>`): hoher Sand-Kopf mit großem Logo, das dort die Hauptüberschrift ist. Darunter, auf dem Grund des Inhalts, der Spruch (`.motto` in `src/styles/theme.css`): sieht aus wie eine Hauptüberschrift, ist aber normaler Text, und bricht zwischen den beiden Sätzen um; innerhalb eines Satzes nur, wenn er allein nicht in eine Zeile passt. Warum: `docs/entscheidungen.md`, „Spruch auf der Startseite (#130)“ (30.12.2026).
- **Alle anderen Seiten:** schmaler Sand-Kopf mit kleinem Logo, das zur Startseite führt.
- Darunter der Inhalt auf Creme, unten die Fußzeile mit einer dünnen Karamell-Linie darüber: links „© Ski Club Piste&Prosecco“ (ohne Jahr, #157), rechts „Impressum · Datenschutz“; reicht der Platz nicht (die meisten iPhones), untereinander und linksbündig. Sie steht immer ganz unten, auch wenn die Seite kürzer als der Bildschirm ist.
- **„Zur Startseite“** (`src/lib/home-link.ts`, #128): einfacher Textlink, kein Knopf, in einer eigenen Zeile am Ende des Inhalts. Welche Seiten ihn haben und welche bewusst nicht: `docs/entscheidungen.md`, „Link „Zur Startseite“ (#128)“ (30.12.2026).
- **Links zu Abschnitten** (`/datenschutz`, #143): Liste untereinander, jeder Link gut 44 Pixel hoch, damit ihn der Daumen sicher trifft. Hat ein Listenpunkt mehrere Absätze, stehen sie enger als die Punkte untereinander.

## Knöpfe und Formulare

Seit der Anmeldung zur Fahrt (#34); die Werte stehen in `src/styles/theme.css` unter „Anmeldung zur Fahrt“, die des Bearbeitungsbereichs in `src/pages/redaktion.astro`.

- **Knopf** (z. B. „Jetzt anmelden“, „Zum Pisten-Bingo“, „Anmelden“): Fläche in der Linkfarbe, Schrift in der Farbe der Seite, leicht abgerundet. Hell wie dunkel mindestens Kontrast 4,5.
- **Knöpfe in Abschnitten der Startseite** setzt nur die Seite selbst, unter den Text: „Jetzt anmelden“ und „Zum Pisten-Bingo“. Links im Text bleiben Textlinks, auch allein in einer Zeile. Warum: `docs/entscheidungen.md`, „Knopf zum Pisten-Bingo (#129)“ (30.12.2026).
- **Zweiter Knopf, nur in `/redaktion`:** durchsichtig, Schrift und Rand in der Linkfarbe. **Gefüllt ist, was den eigentlichen Schritt ausführt; durchsichtig ist alles andere.** Gefüllt sind z. B. „Anmelden mit GitHub“, „Speichern“ und „Einfügen“, durchsichtig z. B. „Abmelden“, „Abbrechen“, „Löschen“ und „Fett“.
- **Eingabefelder:** volle Breite der Textspalte, dünner Rand, auf öffentlichen Seiten (`/anmeldung`) in der Schriftfarbe, im Bearbeitungsbereich `/redaktion` in Karamell (Farbe der Linien), Schrift mindestens 16 Pixel (sonst zoomt das iPhone beim Antippen heran). Die Beschriftung steht fett darüber.
- **Meldungen am Feld** (z. B. „Bitte ausfüllen“) stehen fett direkt unter dem Feld, das Feld bekommt einen dickeren Rand. Keine eigene Warnfarbe, damit der Kontrast hell wie dunkel stimmt.

## Logo und Symbol im Tab

- **Logo im Kopf** (`src/components/Logo.astro`, Datei `src/assets/logo.svg`): Berg, „SKI CLUB“, „Piste & Prosecco“, ohne „ESTD 2026“. Auf der Startseite 20rem (320 Pixel) breit, sonst 10rem (160 Pixel); auf schmaleren Bildschirmen wird es kleiner. Die Farbe kommt aus `--color-logo`, nicht aus der Datei. Beim Drucken steht statt des Logos der Vereinsname. Wer die Datei ersetzt, trägt ihr Seitenverhältnis in `Logo.astro` und in `tests/e2e/logo.spec.ts` ein und hält sie gepackt unter 30 KB; das Vorschaubild (unten) wird dann neu erzeugt.
- **Symbol im Browser-Tab** (`public/favicon.svg`): ein vereinfachter Berg ohne Fläche dahinter, weil der echte in 16 × 16 Pixeln nicht zu erkennen ist. Dunkelblau, bei dunkler Einstellung Creme. Schaltet ein Browser das nicht um, bleibt der Berg dunkelblau und ist in dunklen Tabs kaum zu sehen; das ist hingenommen (#17, S9).

## Vorschau geteilter Links

Schickt jemand einen Link auf die Seite, zeigen WhatsApp und ähnliche Programme darunter Bild, Titel und Beschreibung (#127). Warum es so ist: `docs/entscheidungen.md`, „Vorschau geteilter Links (#127)“ (30.12.2026).

- **Welche Seiten:** nur die mit `<Base … linkPreview>`. Eine neue Seite hat ohne diese Angabe keine Vorschau.
- **Beschreibung:** steht nur in `src/layouts/Base.astro`; der Titel ist der der Seite.
- **Bild** (`public/link-preview.png`): das Logo in Dunkelblau auf Sand, 1200 × 630 Pixel, ohne dunkle Fassung. Das Logo ist 520 Pixel breit und steht in der Mitte, damit es auch im quadratischen Ausschnitt ganz zu sehen ist. Wer `src/assets/logo.svg` oder eine der beiden Farben ändert, erzeugt das Bild mit diesen Maßen neu; `tests/e2e/link-vorschau.spec.ts` meldet, wenn es nicht mehr passt.
