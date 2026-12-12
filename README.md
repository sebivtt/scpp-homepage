# Vereinsseite Ski Club Piste&Prosecco

Die Website des Ski Club Piste&Prosecco unter `scpisteundprosecco.de`: Infos zum Verein, zur nächsten Fahrt und wie man sich anmeldet, dazu Impressum und Datenschutz, die auch für die Bingo-App (`sebivtt/bingo`, `bingo.scpisteundprosecco.de`) gelten.

## Stand

Vorklärung abgeschlossen (04.12.2026). Technisches Grundgerüst mit Platzhalter-Startseite, Prüfungen, Vorschau und Veröffentlichen (#2). Impressum und Datenschutz unter `/impressum` und `/datenschutz` (#3). Erscheinungsbild des Vereins, hell und dunkel (#4, `docs/erscheinungsbild.md`). Auf der Startseite „Über uns“ (#5), die Gründungsfahrt 2027 (#6) und der Hinweis auf Pisten-Bingo mit Link (#7). Jeder dieser Abschnitte ist eine eigene Textdatei in `src/content/sections/` (#22): oben Überschrift und Position, darunter der Text in Markdown, auf Wunsch mit bis zu drei Bildern aus `src/content/sections/bilder/` (#32). Unter `/redaktion` lassen sich die Abschnitte nach der Anmeldung mit GitHub bearbeiten, auch mit Bildern (#33); Speichern legt einen Pull Request an (#23), den GitHub nach grünen Prüfungen selbst übernimmt und veröffentlicht, wenn er nur Texte und ihre Bilder ändert (#24). Die Anmeldung ist auf der echten Seite eingerichtet (07.12.2026, #44, `docs/betrieb.md`, Schritt D). Kein Test schreibt den Inhalt der Abschnitte fest, deshalb gehen Änderungen aus `/redaktion` nach grünen Prüfungen von selbst online (#41); weitere Personen werden erst nach #43 freigeschaltet. Unter `/anmeldung` kann man sich zur Fahrt anmelden, sobald sie offen ist: Bestätigungslink per Mail, danach geht die Anmeldung an Sebastian (#34, Einrichten: `docs/betrieb.md`, Schritt F). Öffnen und schließen lässt sie sich in `/redaktion` im Bereich „Anmeldung“ (#35). Ziel: Grundgerüst mit Impressum und Datenschutz online bis **31.01.2027**, Meilenstein „Start Vereinsseite“ auf GitHub. Inhalte folgen danach.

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
2. Die Adresse im Browser öffnen. Zu sehen ist oben das Logo im Sandton, darunter die Überschrift „Ski Club Piste&Prosecco“ und die Abschnitte „Über uns“, „Gründungsfahrt 2027: Zillertal“ und „Pisten-Bingo“ mit dem Link „Zum Pisten-Bingo“.
3. Zum Beenden im Terminal `ctrl` + `C` drücken.

Lokal fehlt das Programm bei Cloudflare: Das Formular unter `/anmeldung` lässt sich dort ansehen, aber nicht abschicken. Ausprobieren über die Vorschau-Adresse.

**Tests lokal ausführen** (für die Entwicklung; GitHub macht das bei jedem Pull Request ohnehin)

- `npm run check`, `npm run lint`: Typprüfung und Linter
- `npm test`: Tests zur www-Umleitung, zu den Abläufen, zu den Abschnitten, zum Bearbeitungsbereich und zur Anmeldung zur Fahrt
- `npx playwright install webkit`, dann `npm run test:e2e`: Rauchtests mit WebKit in iPhone-Größe, auf einer Testseite mit erfundenen Abschnitten (#41)
- `npm run build`: Bau mit den echten Abschnitten; zeigt, ob sie sich bauen lassen
