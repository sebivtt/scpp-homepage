# Regeln für die Entwicklung

Diese Regeln gelten für jede Änderung, egal ob von Menschen oder KI. Dieselbe schlanke Fassung wie in `sebivtt/bingo`, ohne die Teile zur Datenbank, vereinbart am 04.12.2026 (`docs/entscheidungen.md`). Was ein Programm prüfen kann, prüft GitHub bei jeder Änderung automatisch; die übrigen Regeln sind mit „(Review)“ markiert.

## 1. Sprache

- **Code auf Englisch:** Namen von Variablen, Funktionen, Komponenten und Dateien. Ausnahmen: Adressen der Seiten (z. B. `/impressum`) und Texte auf der Seite sind deutsch. Abläufe (`.github/workflows/`), Tests, Skills, Hooks und Doku dürfen deutsche Dateinamen haben, weil Sebastian sie auf GitHub sieht (#47); ebenso die Abschnitte in `src/content/sections/`, der Ordner `src/lib/redaktion/` und `scripts/vorschlag-pruefen.ts`. Alle anderen Programmdateien unter `src/` und `scripts/` und alle Namen im Code bleiben englisch, auch die Kennungen von Elementen im HTML (`id`), außer sie stammen aus einer Adresse oder einem deutschen Dateinamen (#94).
- **Erklärungen auf Deutsch:** Kommentare, Dokumentation, Commit-Nachrichten, Pull Requests, Texte auf der Seite.
- Fachbegriffe nach dem Glossar am Ende von `docs/anforderungen.md`. (Review)

## 2. Verständlichkeit

- **Kommentare erklären das Warum, nicht das Was.** (Review)
- **Jede exportierte Funktion und Komponente hat einen Doc-Kommentar:** ein Satz, was sie tut, dazu nicht offensichtliche Regeln oder Grenzfälle. (Review)
- Funktionen bleiben überschaubar; kein auskommentierter Code; kein `console.log`; Fehler gezielt behandeln, nie still verschlucken. (automatisch per Linter: Funktionslänge, `console.log`, leere `catch`-Blöcke; Rest: Review)
- TypeScript im strengen Modus; `any` und Unterdrückungen nur mit Begründung im Kommentar. (automatisch)

## 3. Korrektheit und Tests

- **Jede Regel, die Besucher sehen, hat einen Test**, der sie in Alltagssprache benennt, z. B. `Impressum ist von jeder Seite aus verlinkt`. (Review)
- **Erst der Test, dann der Code.** Ein neuer Test muss vor der Änderung fehlschlagen, und zwar aus dem richtigen Grund; ein leeres Gerüst darf davor stehen. Ändert ein Pull Request Code, kommen die Tests als eigener Commit vor dem Code, und die Beschreibung nennt dessen Kennung. *Code* ist jede Datei außer unter `docs/`, `tests/`, `.github/ISSUE_TEMPLATE/` und außer `*.md`; reine Textänderungen an Inhalten (`src/content/`) brauchen keinen Test. (Review)
- **Bestehende Tests werden nur geändert oder gelöscht, wenn sich die zugehörige Anforderung geändert hat**, und der Pull Request nennt das. Schlägt ein alter Test fehl, wird der Code repariert, nicht der Test. Eine Prüfbedingung wird nie gelockert, um einen Lauf grün zu bekommen. (Review)
- **Kein Test schreibt Inhalte fest, die man unter `/redaktion` ändern kann:** Wortlaut, Überschriften, Zahl, Reihenfolge und Bilder der echten Abschnitte. Tests nutzen die erfundenen Abschnitte aus `tests/support/site-copy.ts`. (automatisch: Job „inhalte-frei“ in den Prüfungen, #41; dass er grün sein muss, erzwingt der Zweigschutz, Abschnitt 6)
- **Rauchtest im Browser** für jede neue Seite, in der Größe eines iPhones und mit WebKit (der Browser-Technik von Safari). (Review)

## 4. Datenschutz

- **Nichts von fremden Servern:** Schriften, Bilder, Symbole und Skripte kommen mit der Seite. Keine Cookies, keine Besucherzählung, keine eingebetteten Dienste (Karten, Videos, Formulare anderer Anbieter) ohne Klärung im Issue und Abschnitt in der Datenschutzseite. (automatisch: ein Rauchtest meldet jede Anfrage an eine fremde Adresse)
- **Keine Skripte oder Stile direkt in der Seite** (`<script>` mit Inhalt, `style="…"`, `onclick="…"`), keine Verbindungen außer zur eigenen Seite: Die Sicherheitsangaben (`src/lib/security-headers.ts`, #50) lassen den Browser sonst blockieren. Wer etwas davon braucht, ändert die Angaben im selben Pull Request und begründet es. (automatisch: Rauchtests in `tests/e2e/sicherheitsangaben.spec.ts` melden alles, was der Browser verweigert)
- **Keine Personendaten im Repo.** Name und Anschrift für Impressum und Datenschutz kommen beim Bauen aus den Einstellungen bei GitHub; ins Repo kommen nur erkennbar erfundene Werte (`.env.example`). (Review)
- **Keine Schlüssel im Code.** Zugangsdaten stehen in `.env`-Dateien, die `.gitignore` heraushält, oder in den Einstellungen bei GitHub. (Review)
- Keine echten Fotos von Personen ohne deren Einwilligung; geklärt wird das im Issue. (Review)

## 5. Abhängigkeiten

- **Neue Pakete nur mit Begründung im Pull Request:** Wofür, warum nicht selbst gelöst, wird es gepflegt, welche Lizenz? (Review)
- Feste Fassungen in `package-lock.json`, nie von Hand bearbeitet. Pakete mit bekannten Sicherheitslücken blockieren die Übernahme, außer bei Pull Requests, die nur Texte ändern (etwa Vorschläge aus `/redaktion`; was „nur Texte“ heißt: `docs/betrieb.md`, „Wie Änderungen ins Internet kommen“); damit eine neue Lücke trotzdem auffällt, prüft GitHub `main` täglich und schickt Sebastian bei einer Lücke eine Mail (#41). (automatisch, `npm audit`)
- **Bausteine der Abläufe auf GitHub** (`uses:` in `.github/workflows/`) sind immer über ihre feste Kennung festgelegt, nie nur über eine Versionsnummer, die ihr Herausgeber verschieben kann; das gilt auch für die Bausteine von GitHub selbst. Dahinter steht die Versionsnummer als Kommentar, z. B. `actions/checkout@<Kennung> # v7.0.1`. Ausgenommen sind nur Abläufe aus diesem Repo (`./…`). (automatisch, `tests/unit/ablaeufe.test.ts`, #48)
- **Kein Ablauf lässt den Zugang zu GitHub im Arbeitsordner liegen:** Jedes Auschecken (`actions/checkout`) in `.github/workflows/` setzt `persist-credentials: false`, ohne Ausnahme; sonst könnte ein Paketskript den Zugang lesen. Ein Schritt, der wirklich pushen muss, braucht dafür eine eigene Entscheidung. (automatisch, `tests/unit/ablaeufe.test.ts`, #82)
- **Jeder Job in `.github/workflows/` mit eigenen Schritten hat eine Zeitgrenze** (`timeout-minutes`), damit ein hängender Lauf von selbst abbricht; welche, steht in `docs/entscheidungen.md`, Eintrag zu #159. (automatisch, `tests/unit/ablaeufe.test.ts`, #159)

## 6. Pull Requests

- **Klein und thematisch:** ein Issue, ein Pull Request. (Review)
- **Nur grüne Pull Requests werden übernommen.** Alle Prüfungen auf GitHub müssen für den letzten Stand grün sein. (automatisch für alle Läufe von „Prüfungen“: Der Zweigschutz von `main` verlangt `pruefen` und `alle-pruefungen`, `docs/betrieb.md`, Schritt B4. Technisch übergehen kann ihn nur, wer das Repo verwaltet; siehe dort „Wie Änderungen ins Internet kommen“. „Vorschau“ verlangt er nicht; dass auch sie grün ist, gilt nach Ablauf, `CLAUDE.md`, „Ablauf je Aufgabe“ Nr. 7: Review)
- Die Beschreibung folgt der Vorlage (`.github/pull_request_template.md`) und beginnt mit „Für Sebastian“: höchstens fünf Zeilen, was sich ändert, was er ansehen sollte und was offen ist. (Review)
- **Neue Regeln und Entscheidungen** stehen in `docs/entscheidungen.md`, mit Datum. Änderungen an `docs/anforderungen.md` nur mit Sebastians Zustimmung. (Review)

## 7. Die Pfadfinderregel

> Hinterlasse den Code besser, als du ihn vorgefunden hast.

Wer eine bestehende Funktion ändert, ergänzt dabei ihren Doc-Kommentar, entfernt toten Code daneben und schreibt einen Test, falls keiner existiert.
