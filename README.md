# Vereinsseite Ski Club Piste&Prosecco

Die Website des Ski Club Piste&Prosecco unter `scpisteundprosecco.de`: Infos zum Verein, zur nächsten Fahrt und wie man sich anmeldet, dazu Impressum und Datenschutz, die auch für die Bingo-App (`sebivtt/bingo`, `bingo.scpisteundprosecco.de`) gelten.

## Stand

Die Seite hat eine Startseite mit Abschnitten, Impressum und Datenschutz (die auch für Bingo gelten), die Anmeldung zur Fahrt unter `/anmeldung` und den Bearbeitungsbereich `/redaktion`, in dem Abschnitte und Anmeldung gepflegt werden. Ziel: Grundgerüst mit Impressum und Datenschutz online bis **31.01.2027**, Meilenstein „Start Vereinsseite“ auf GitHub. Wo die Seite läuft, wie Änderungen online gehen und wie sie eingerichtet ist, steht in `docs/betrieb.md`; warum etwas so ist, in `docs/entscheidungen.md`.

## Wo was steht

- `docs/anforderungen.md`: was die Seite können muss
- `docs/entscheidungen.md`: was warum entschieden ist
- `docs/betrieb.md`: wo die Seite läuft, Schlüssel, Einrichten, Fehlerhilfe
- `docs/erscheinungsbild.md`: Farben, Schriften und Aufteilung der Seiten
- `CLAUDE.md` und `CONTRIBUTING.md`: Arbeitsregeln
- `.claude/skills/`: Handgriffe für Claude Code (`grill-me`, `issue-anlegen`, `vorschau`)

## Seite lokal auf dem Mac starten

Freiwillig: Ausprobieren geht einfacher über die Vorschau-Adresse jedes Pull Requests (`docs/betrieb.md`). Jeder Schritt ist genau ein Befehl im Programm „Terminal“.

**Einmalig vorbereiten** (Voraussetzung: [Homebrew](https://brew.sh/); Node.js ist schon da, wenn Bingo lokal läuft)

1. Node.js installieren (das Werkzeug, mit dem die Seite gebaut wird). Am Ende erscheint wieder die Eingabezeile:
   ```bash
   brew install node
   ```
2. In den Ordner des Projekts wechseln (Pfad anpassen, falls das Projekt woanders liegt):
   ```bash
   cd ~/Entwicklung/SCPP-Homepage
   ```
3. Die Pakete laden. Am Ende steht „found 0 vulnerabilities“:
   ```bash
   npm install
   ```

**Jedes Mal**

1. Die Seite starten. Danach steht dort eine Adresse wie `http://localhost:4321/`:
   ```bash
   npm run dev
   ```
2. Die Adresse im Browser öffnen. Zu sehen ist oben das dunkelblaue Logo auf Sand (bei dunkler Einstellung in Creme auf Braun), darunter der Spruch „Erst die Piste. Dann der Prosecco.“ und die Abschnitte aus `src/content/sections/`.
3. Zum Beenden im Terminal `ctrl` + `C` drücken.

Lokal fehlt das Programm bei Cloudflare: Das Formular unter `/anmeldung` lässt sich dort ansehen, aber nicht abschicken. Abschicken geht nur auf der echten Seite; Vorschauen haben keine Schlüssel und melden „Das hat nicht geklappt …“ (#77).

**Tests lokal ausführen** (für die Entwicklung; GitHub macht das bei jedem Pull Request ohnehin)

- `npm run check`, `npm run lint`: Typprüfung und Linter
- `npm test`: alle Einzeltests unter `tests/unit/`
- `npm run test:sperren`: Tests der Sperren für die KI (`.claude/hooks/sperren.py`); braucht `python3`
- `npx playwright install webkit`, dann `npm run test:e2e`: Rauchtests mit WebKit in iPhone-Größe, auf einer Testseite mit erfundenen Abschnitten (#41)
- `npm run build`: Bau mit den echten Abschnitten; zeigt, ob sie sich bauen lassen
