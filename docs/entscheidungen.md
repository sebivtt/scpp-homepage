# Entscheidungen

Was hier steht, ist entschieden. Neue Einträge kommen mit Datum unten dazu; bestehende werden nie geändert. Ersetzt ein Eintrag einen älteren, nennt er ihn.

## Geltende Grundsätze

- Umfang, Inhalte, Pflege, Impressum und Datenschutz: 04.12.2026, „Protokoll“.
- Technik und Betrieb: 04.12.2026, „Technik“.
- Arbeitsregeln: 04.12.2026, „Arbeitsweise“.
- Pflege der Inhalte: 05.12.2026, „Bearbeitungsbereich für die Startseite (#9)“; löst Protokoll Nr. 3 vom 04.12.2026 ab.
- Fotogalerie: 06.12.2026, „Fotogalerie gestrichen (#10, #30)“; löst in Protokoll Nr. 8 vom 04.12.2026 den Teil „Fotogalerie vorgemerkt (SPT-03)“ ab.
- Anmeldung zur Fahrt: 06.12.2026, „Anmeldung zur Fahrt: Formular mit Mail-Bestätigung (#34)“; löst für künftige Fahrten Protokoll Nr. 2 vom 04.12.2026 und Nr. 2 des Eintrags zu #6 (05.12.2026) ab.

## 2026-12-04 Vorklärung des Projekts

Vorklärung mit Sebastian nach dem Skill `grill-me`, für das ganze Projekt statt für ein einzelnes Issue, weil das Repo noch leer war. Ausgangspunkt war Issue `sebivtt/bingo#24` („Vereinsseite“, vorgemerkt), das dabei in dieses Repo übertragen wurde. Ergebnis: `docs/anforderungen.md`.

### Protokoll

| Nr. | Frage | Antwort |
|---|---|---|
| 1 | Wie viel umfasst die erste Einrichtung? | Vorklärung und technisches Grundgerüst, das unter der Hauptadresse veröffentlicht wird. Inhalte folgen als eigene Issues. |
| 2 | Wie laufen Anmeldungen zur Fahrt? | Erst nur Infos und Anmeldung per Mail; ein eigenes Formular ist vorgemerkt (SPT-01). |
| 3 | Wer pflegt die Inhalte? | Erst nur Sebastian, über Issues und Pull Requests. Weitere Personen schaltet er bei Bedarf für GitHub und Claude frei. CMS vorgemerkt (SPT-02). |
| 4 | Welcher Stil? | Der ruhige Stil (Sand, Karamell, Serifenschrift), als eigenes Issue mit Vorschau. Das Grundgerüst bleibt bis dahin schlicht. Die Bingo-App behält ihren eigenen Stil (`sebivtt/bingo#38`). |
| 5 | Impressum und Datenschutz? | Schon im Grundgerüst-Meilenstein, mit Sebastian als Verantwortlichem. Gelten für Vereinsseite **und** Bingo. |
| 5a | Wo stehen sie? | Nur auf der Vereinsseite (`/impressum`, `/datenschutz`); die Datenschutzerklärung hat je einen Abschnitt für Vereinsseite und Bingo; Bingo verlinkt nur dorthin. `sebivtt/bingo#26` wird entsprechend angepasst. |
| 6 | Was passiert mit `sebivtt/bingo#24`? | Wird in dieses Repo übertragen. |
| 7 | Termin? | Meilenstein „Start Vereinsseite“ bis 31.01.2027 (Grundgerüst, Impressum, Datenschutz). Stil und Inhalte danach ohne festen Termin. |
| 8 | Welche Inhalte? | Über uns, Nächste Fahrt mit Anmeldung, Link zum Bingo; Fotogalerie vorgemerkt (SPT-03), weil Fotos von Personen eine Einwilligung brauchen. |

Von der KI ergänzt und von Sebastian mit der Zusammenfassung bestätigt: Technik und Arbeitsweise wie unten.

### Technik

1. **Astro als Werkzeug für die Seite.** Astro baut aus Textdateien fertige HTML-Seiten; Besucher laden kein JavaScript. Das passt zu einer Infoseite ohne Anmeldung und ohne Datenbank, und Texte lassen sich als einfache Dateien ändern. Bingo nutzt React, weil es eine bedienbare App ist; das braucht die Vereinsseite nicht.
2. **Hosting bei Cloudflare** wie Bingo: Die Domain `scpisteundprosecco.de` liegt dort schon (`sebivtt/bingo`, `docs/entscheidungen.md`, 03.12.2026, Betrieb Nr. 2). Die Seite ist ein eigener Worker `scpp-homepage` mit reinen Dateien, kostenlos. `www` leitet auf die Hauptadresse um.
3. **Vorschau je Pull Request und Veröffentlichen nach `main`** wie bei Bingo, nur ohne Datenbank.
4. **Impressum-Angaben aus den Einstellungen bei GitHub:** Name, Anschrift und Kontakt stehen in der Umgebung `production` bei GitHub und werden beim Bauen eingesetzt. So stehen sie nie im Repo. In Vorschauen stehen erkennbar erfundene Angaben.
5. **Kein Vereinspostfach im Grundgerüst:** Die Hauptadresse bleibt für ein Postfach frei (`sebivtt/bingo`, Entscheidung 03.12.2026, Mailversand Nr. 3). Welche Adresse für Anmeldungen genannt wird, klärt das Issue zu INH-02.

### Arbeitsweise

Dieselben Regeln wie in `sebivtt/bingo` (`CLAUDE.md`, `CONTRIBUTING.md`, Sperren für die KI in `.claude/`, Skills `grill-me`, `issue-anlegen`, `vorschau`), ohne die Teile zur Datenbank und mit Prüfungen, die zu einer Infoseite passen (Datenschutz: keine fremden Server; Erreichbarkeit; Kontrast).

## 2026-12-04 Impressum und Datenschutz (#3)

Geklärt mit `grill-me` am 04.12.2026; Fragen und Antworten im Issue #3, Kommentar „Protokoll der Klärung (04.12.2026)“, Szenarien S1–S11 im Kommentar „Szenarien (04.12.2026)“.

### Inhalt

1. **Verantwortlich ist Sebastian als Privatperson**, weil der Verein nicht eingetragen ist: Name, Wohnanschrift, `kontakt@scpisteundprosecco.de`, keine Telefonnummer. Das Impressum gilt ausdrücklich auch für Bingo.
2. **`kontakt@scpisteundprosecco.de` ist eine Weiterleitung** über „E-Mail-Routing“ bei Cloudflare an Sebastians Postfach, kein Postfach. Ergänzt Technik Nr. 5 vom 04.12.2026 (Vorklärung): Die Weiterleitung belegt die Mail-Einträge der Hauptadresse; ein späteres Vereinspostfach würde sie ersetzen.
3. **Datenschutzerklärung vollständig, aber kurz**, mit „du“: Verantwortlicher, je Abschnitt (Vereinsseite, Bingo) was, wo, wie lange und warum, dazu Rechte und das allgemeine Beschwerderecht ohne bestimmte Behörde. Cloudflare und Resend werden als US-Unternehmen genannt.
4. **Der Abschnitt „Bingo“ beschreibt den Stand zur Fahrt** (alles in `sebivtt/bingo` Entschiedene, auch noch nicht Gebautes) mit „Stand: <Datum>“. Ändert Bingo, welche Daten wo und wie lange liegen, legt es vorher ein Issue hier an (`sebivtt/bingo#44`).
5. **Wortlaut:** Die KI entwirft, Sebastian gibt ihn in der Vorschau und im Pull Request frei. Ob die Texte rechtlich reichen, entscheidet Sebastian.

### Technik

1. **Angaben als Variablen der Umgebung `production`, nicht als Geheimnisse.** Sie stehen ohnehin öffentlich auf der Seite; als Variablen kann Sebastian sie bei GitHub nachlesen und ändern. Setzt Technik Nr. 4 der Vorklärung um (`IMPRINT_NAME`, `IMPRINT_ADDRESS`, `IMPRINT_EMAIL`, `docs/betrieb.md`).
2. **Nur das Veröffentlichen verlangt die Angaben** (`IMPRINT_REQUIRED`): Fehlt dort eine, bricht der Bau mit ihrem Namen ab, bevor etwas hochgeladen wird; die bisherige Seite bleibt online. Jeder andere Bau setzt erfundene Angaben ein. So kann keine Vorschau echte Angaben zeigen und keine echte Seite erfundene.
3. **Die Links „Impressum · Datenschutz“ stehen im gemeinsamen Grundgerüst der Seiten** (`src/layouts/Base.astro`), damit jede neue Seite und die Fehlerseite sie ohne eigenes Zutun haben.


## 2026-12-04 Erscheinungsbild (#4)

Geklärt mit `grill-me` am 04.12.2026; Fragen und Antworten im Issue #4, Kommentar „Protokoll der Klärung (04.12.2026)“. Farben, Schriften und Aufteilung stehen im Issue; die Beschreibung für weitere Seiten in `docs/erscheinungsbild.md`. NFA-04 hat dabei den Wortlaut aus dem Issue bekommen (von Sebastian freigegeben).

### Technik

1. **Farben, Schriften und Abstände stehen nur in `src/styles/theme.css`**, als benannte Rollen (z. B. `--color-link`). Seiten verwenden nur diese Namen. So schaltet die dunkle Darstellung an einer Stelle um, und eine spätere Anpassung durch die Design-Kollegin ändert nur diese Datei.
2. **Schriften als npm-Pakete von Fontsource** (`@fontsource-variable/playfair-display`, `@fontsource-variable/montserrat`, `@fontsource/pinyon-script`, Lizenz SIL Open Font License). Astro legt die Schriftdateien beim Bauen in die Seite; Besucher laden sie von unserer Adresse (NFA-03). Gewählt statt eines Downloads beim Bauen (Schriftfunktion von Astro), weil die Fassung so in `package-lock.json` feststeht, `npm audit` sie prüft und der Bau ohne fremden Server auskommt.
3. **Das Logo ist eine Zeichnung im Code** (`src/components/Logo.astro`), keine Bilddatei. Der Berg steht nur in `src/lib/logo.ts`; daraus entsteht auch das Symbol im Browser-Tab (`/favicon.svg`). Das echte Logo ersetzt beides (#17).
4. **Kontrast prüft ein Rauchtest an den fertigen Seiten** (`tests/e2e/erscheinungsbild.spec.ts`): Er rechnet für jeden sichtbaren Text, hell und dunkel, Schriftfarbe gegen Hintergrund nach. So fallen auch Paare auf, die erst durch eine neue Seite entstehen.

## 2026-12-05 Gründungsfahrt 2027 ohne Anmeldung (#6)

Geklärt mit `grill-me` am 05.12.2026 zusammen mit #5 und #7; Protokoll im Kommentar von #7, Szenarien S6–S8 im Issue #6, Kommentar „Szenarien (05.12.2026)“.

1. **Für die Fahrt 2027 ist die Anmeldung geschlossen.** Die Startseite stellt die Gründungsfahrt ins Zillertal vor und sagt das; Termin, Kosten und eine Mail-Adresse zum Anmelden stehen dort nicht. INH-02 in `docs/anforderungen.md` bleibt unverändert und gilt für künftige Fahrten.
2. **Anmeldung per Mail an `kontakt@scpisteundprosecco.de` erst ab der nächsten Fahrt** (Frage 9 der Klärung). Das beantwortet die offene Frage aus Technik Nr. 5 der Vorklärung (04.12.2026); umgesetzt wird es mit #8 und #9.
3. **Die Skigebiete Mayrhofen und Zillertal Arena sind nur verlinkt**, auf ihre offiziellen Seiten und im selben Fenster wie der Link zum Bingo. Bilder, Karten oder Schriften von dort werden nicht eingebunden (NFA-03), deshalb bleibt die Datenschutzerklärung unverändert.
4. **Der Text stellt sich nach der Fahrt nicht selbst um**; er bleibt, bis er geändert wird.

## 2026-12-05 Bearbeitungsbereich für die Startseite (#9)

Geklärt mit `grill-me` am 05.12.2026; Protokoll und Szenarien S1–S19 in #9, Kommentare „Protokoll der Klärung (05.12.2026)“ und „Szenarien (05.12.2026)“. Umgesetzt in drei Teilen: #22, #23, #24.

1. **Wer pflegt die Inhalte?** Sebastian und 1–3 Personen aus dem Club, über einen eigenen Bearbeitungsbereich `/redaktion` mit Anmeldung über GitHub (#23). Reine Textänderungen gehen nach grünen Prüfungen ohne eigene Freigabe online (#24). Das **löst die Vorklärung vom 04.12.2026, Protokoll Nr. 3 ab** („Erst nur Sebastian, über Issues und Pull Requests“). Code, Impressum und Datenschutz ändert weiter nur Sebastian.
2. **SPT-02 ist eine Muss-Anforderung** (Frage 10 der Klärung); `docs/anforderungen.md` ist entsprechend geändert.
3. **Jeder Abschnitt der Startseite ist eine eigene Textdatei** in `src/content/sections/` (#22): oben Überschrift (`title`) und Position (`position`), darunter der Text in Markdown. Fehlt Überschrift oder Text, bricht der Bau ab und nennt die Datei; so geht nie ein leerer Abschnitt online. Der Dateiname wird zur Kennung des Abschnitts auf der Seite; „Pisten-Bingo“ (`bingo.md`) steht immer zuletzt, seine Position wird nicht beachtet.
4. **Im Text wirken nur Absätze, Links, fett, kursiv und Aufzählungen** (Frage 6). HTML erscheint als sichtbarer Text, Links mit unsicherer Adresse (z. B. `javascript:`) bleiben nur als Text stehen, Bilder werden bis #25 zu ihrem Beschreibungstext. Was Markdown sonst noch kann (Zwischentitel, Code, Tabellen, Zitate, Durchstreichen, Aufgabenlisten), erscheint als einfacher Text oder fett gesetzter Absatz; Fußnoten sind aus. Adressen im Text werden weiter automatisch zu Links. Technik: der Markdown-Übersetzer, der ohnehin zu Astro gehört (`@astrojs/markdown-satteri`), mit einer kleinen eigenen Erweiterung (`src/lib/plain-markdown.ts`). Ohne „schlaue“ Satzzeichen, weil die englische statt deutscher Anführungszeichen setzen würden.

## 2026-12-05 Bearbeitungsbereich selbst gebaut (#23)

Entschieden von Sebastian beim Umsetzen von #23 (Frage und Antwort im Issue #23, Kommentar „Frage beim Umsetzen (05.12.2026)“). **Ersetzt Frage 4 der Klärung von #9** (Protokoll in #9) in einem Punkt: statt eines fertigen Werkzeugs ein eigener kleiner Editor. Die Anmeldung mit dem eigenen GitHub-Konto bleibt.

1. **Eigener Editor statt Sveltia CMS.** Das passendste fertige Werkzeug (Sveltia CMS 5.5) speichert das Umsortieren direkt in `main` statt über einen Pull Request und legt je geänderten Abschnitt einen eigenen Pull Request an; gleichzeitiges Speichern (S15) bietet dort „Trotzdem speichern“ an. Der eigene Editor (`src/pages/redaktion.astro`, `src/lib/redaktion/`) ist klein, ganz auf Deutsch, kommt mit der Seite und lässt sich je Szenario automatisch testen. Besucher der übrigen Seiten laden weiter kein JavaScript.
2. **Speichern ergibt einen Pull Request** von einem Zweig `redaktion/<Datum und Uhrzeit>`. Solange einer offen ist, bearbeiten alle dessen Stand weiter, und jedes Speichern kommt als weiterer Commit dorthin; so liegt immer höchstens ein Vorschlag aus dem Bearbeitungsbereich offen. Hat seit dem Laden jemand anderes gespeichert (oder ist ein Abschnitt auf `main` anders), wird nichts geschrieben und ein Hinweis erscheint (S15). Der Editor schreibt nur Dateien in `src/content/sections/`.
3. **Reihenfolge mit „Nach oben“ und „Nach unten“** statt Ziehen; gespeichert als Position in Zehnerschritten. Pisten-Bingo hat keine dieser Knöpfe und keinen zum Löschen (S10).
4. **Gestaltung als Markdown mit Knöpfen** (Fett, Kursiv, Link, Aufzählung) statt einer Ansicht, die schon wie die Seite aussieht. Das hält den Editor klein; was im Text steht, ist genau das, was in der Datei steht.
5. **Anmeldung über eine GitHub App** (nicht eine OAuth App): Ihr Zugang gilt nur für dieses Repo, nur für Inhalte und Pull Requests, und läuft nach 8 Stunden ab. Den geheimen Schlüssel kennt nur das Programm bei Cloudflare (`src/worker.ts`), der Browser bekommt nur den Zugang. Der Zugang liegt im `sessionStorage` des Tabs, nicht in einem Cookie. Einrichten: `docs/betrieb.md`, Schritt D.
6. **Anmelden geht nur unter `scpisteundprosecco.de`**, nicht in den Vorschauen je Pull Request: GitHub erlaubt nur feste Rückkehr-Adressen. Die Vorschau zeigt den Bearbeitungsbereich bis zur Anmeldung.

## 2026-12-05 Automatische Übernahme aus dem Bearbeitungsbereich (#24)

Umgesetzt mit #24, nach der Klärung von #9 (Frage 3 und 4). Eine Frage beim Umsetzen hat Sebastian im Chat beantwortet (Issue #24, Kommentar „Frage beim Umsetzen (05.12.2026)“).

1. **Nur Pull Requests aus `/redaktion` werden automatisch übernommen** (Zweige `redaktion/…` in diesem Repo, kein Entwurf), und nur, wenn sie ausschließlich Abschnitts-Dateien ändern; das sind dieselben Dateien, die der Bearbeitungsbereich schreiben darf (`isSectionPath` in `src/lib/redaktion/github.ts`). Reine Text-Pull-Requests der KI übernimmt weiter Sebastian, damit `CLAUDE.md` gilt: Die KI übernimmt nie selbst. Wer mit Schreibrecht per Git einen Zweig `redaktion/…` mit reinen Textänderungen anlegt, wird ebenfalls übernommen; das kann er unter `/redaktion` ohnehin.
2. **Ein eigener Ablauf übernimmt** (`.github/workflows/automatisch-uebernehmen.yml`), gestartet, wenn die Prüfungen eines Pull Requests fertig sind („workflow_run“). GitHub nimmt dafür immer die Fassung aus `main`; ein Pull Request kann die Regel nicht für sich ändern (S12). Übernommen wird genau der geprüfte Stand; der Zweigschutz von `main` (Prüfung `pruefen`) gilt dabei weiter. Nicht gewählt: die eingebaute „automatische Übernahme“ von GitHub, weil sie einzeln je Pull Request eingeschaltet werden muss und dieselbe Einschränkung beim Veröffentlichen hätte (Punkt 3).
3. **Danach startet der Ablauf die Prüfungen auf `main`**, und „Veröffentlichen“ läuft wie nach einem Push. Grund: Übernimmt ein Ablauf mit seinem eigenen Zugang von GitHub, startet GitHub danach keine weiteren Abläufe; nur das ausdrückliche Starten eines Ablaufs ist ausgenommen. Ein persönlicher Schlüssel von Sebastian hätte das umgangen, hätte aber breitere Rechte und müsste erneuert werden.

## 2026-12-05 Speichern nach der automatischen Übernahme (#29)

Geklärt mit `grill-me` am 05.12.2026; Protokoll und Szenarien S1–S6 in #29. Ergänzt Punkt 2 des Eintrags zu #23, ohne ihn zu ersetzen.

1. **Ist der Vorschlag, auf dem jemand arbeitet, inzwischen übernommen worden, wird ganz normal als neuer Vorschlag gespeichert**, ohne Hinweis, wenn danach niemand sonst Abschnitte geändert und niemand einen neuen Vorschlag gespeichert hat. Grund: Mit der automatischen Übernahme (#24) ist der Vorschlag oft schon nach ein paar Minuten online; der Hinweis „Jemand hat inzwischen gespeichert“ war dann falsch und zwang zum Herauskopieren.
2. **Wird der Vorschlag genau während des Speicherns übernommen,** prüft der Bearbeitungsbereich nach dem Speichern, ob der Vorschlag noch offen ist. Ist er ohne die neue Änderung übernommen worden, kommt sie in einen neuen Vorschlag, statt auf einem Zweig zu bleiben, der nie mehr online geht. Das gilt auch, wenn GitHub den Zweig nach der Übernahme schon gelöscht hat.
3. **Ein ohne Übernahme geschlossener Vorschlag zählt nie als übernommen**: Wer darauf weiterarbeitet, bekommt den Hinweis, damit abgelehnte Änderungen nicht still zurückkommen (S6).

## 2026-12-06 Fotogalerie gestrichen (#10, #30)

Entschieden von Sebastian am 05.12.2026 im Chat, festgehalten im Issue #10 (Kommentar beim Schließen); nachgezogen mit #30. **Löst in der Vorklärung vom 04.12.2026, Protokoll Nr. 8, den Teil „Fotogalerie vorgemerkt (SPT-03)“ ab.** Der Rest von Nr. 8 gilt weiter.

1. **Es gibt keine Fotogalerie auf der Vereinsseite.** Sebastians Begründung: „Ich möchte doch keine Bildergalarie online.“ #10 ist ohne Umsetzung geschlossen.
2. **SPT-03 steht in `docs/anforderungen.md` als gestrichen**, mit Datum und Verweis auf #10. Die ID bleibt und wird nie neu vergeben.
3. **Bilder in Abschnitten der Startseite (#25) sind davon nicht betroffen**; für Fotos von Personen gilt dort weiter die Einwilligung (`CONTRIBUTING.md`).

## 2026-12-06 Bilder in Abschnitten: Anzeige auf der Startseite (#32)

Teil A von #25, geklärt mit `grill-me` am 05.12.2026; Protokoll und Szenarien S1–S15 in #25. **Löst im Eintrag zu #9 (05.12.2026) in Punkt 4 den Teil „Bilder werden bis #25 zu ihrem Beschreibungstext“ ab**, und ergänzt Punkt 1 des Eintrags zu #24. Der Rest beider Einträge gilt weiter.

1. **Bilder liegen im Unterordner `bilder/` neben den Abschnitten** (`src/content/sections/bilder/`) und stehen im Text als `![Beschreibung](bilder/<datei>)`. Erlaubt sind JPEG, PNG und WebP mit einfachem Dateinamen (Buchstaben, Ziffern, Punkt, Strich, Unterstrich). Alles andere, also fremde Server, andere Ordner, Unterordner, andere Dateiarten und Bilder mit Verweis (`![…][1]`), erscheint nur als Beschreibungstext (S9). Die Regel steht an einer Stelle, `src/lib/section-images.ts`; Anzeige und automatische Übernahme nutzen dieselbe. Grund für den Unterordner im Ordner der Abschnitte: Der Bearbeitungsbereich erkennt Änderungen anderer schon heute am ganzen Ordner der Abschnitte (#23); Bilder gehören damit automatisch dazu, was Teil B (#33) braucht.
2. **Astro übernimmt die Bilder beim Bau**, der Seitenbauer, den die Seite ohnehin nutzt: Es macht daraus eine WebP-Datei mit Breite und Höhe, die mit der Seite ausgeliefert wird (S10), und lässt dabei Kameradaten und Aufnahmeort weg (nachgeprüft am 06.12.2026). In der Originaldatei im Repo bleiben sie stehen; das Verkleinern und Entfernen beim Hochladen kommt mit Teil B. Fehlt eine Bilddatei, bricht der Bau ab, statt ein kaputtes Bild zu zeigen. Nicht gewählt: mehrere Größen je Bild (für sehr langsame Verbindungen), weil Bilder aus Teil B höchstens 1600 Pixel breit sind und eine Größe einfacher bleibt.
3. **Höchstens 3 Bilder je Abschnitt** (Klärung von #25, Frage 3); ein Abschnitt mit mehr bricht den Bau mit dem Dateinamen ab, sodass nie zu viele online gehen.
4. **Bilder stehen in voller Breite der Textspalte**, mit den Proportionen der Datei, hell wie dunkel gleich (S1, S11). Die Beschreibung ist nur für Vorlese-Programme da und nicht sichtbar; ohne Beschreibung überspringen sie das Bild (Klärung von #25, Frage 4).
5. **Die automatische Übernahme (#24) zählt Bilddateien im Bilder-Ordner als „nur Texte“** (`isSectionImagePath` in `src/lib/redaktion/github.ts`, S14). Andere Dateiarten und Dateien in anderen Ordnern warten weiter auf Sebastian. Was der Bearbeitungsbereich schreiben darf, ändert sich erst mit Teil B.
6. **Die Datenschutzerklärung bleibt unverändert**: Sie sagt schon, dass Bilder mit der Seite kommen und nichts von fremden Servern geladen wird.

## 2026-12-06 Bilder in Abschnitten: Einfügen in `/redaktion` (#33)

Teil B von #25, geklärt mit `grill-me` am 05.12.2026; Protokoll und Szenarien S1–S15 in #25. **Ergänzt Punkt 2 des Eintrags zu #23** („Der Editor schreibt nur Dateien in `src/content/sections/`“) und **löst in Punkt 5 des Eintrags zu #32 den Satz „Was der Bearbeitungsbereich schreiben darf, ändert sich erst mit Teil B“ ab.** Der Rest beider Einträge gilt weiter.

1. **Der Bearbeitungsbereich schreibt jetzt auch Bilddateien**, aber nur in den Bilder-Ordner (`src/content/sections/bilder/`, Regel aus #32). Texte gehen weiter nur in Abschnitts-Dateien. So bleibt jeder Vorschlag aus `/redaktion` einer, den die automatische Übernahme als „nur Texte“ zählt (S14).
2. **Das Verkleinern macht der Browser der Person, die einfügt**, nicht ein Programm bei Cloudflare oder GitHub: Das Foto wird neu gezeichnet, auf höchstens 1600 Pixel Breite, nie vergrößert, und neu gespeichert; dabei fallen Aufnahmeort und Kameradaten weg (S3, S12). JPEG und HEIC werden JPEG, PNG bleibt PNG (wegen durchsichtiger Flächen). So verlässt das Originalfoto nie das Gerät, und es braucht kein weiteres Paket. Grenze: HEIC lesen nur Browser, die das können, in der Regel auf Apple-Geräten; sonst erscheint der Hinweis aus S8.
3. **Bilder stehen als Markdown im Text** (`![Beschreibung](bilder/<datei>)`), eingefügt als eigener Absatz an der Schreibmarke, passend zu Punkt 4 des Eintrags zu #23 (Gestaltung als Markdown mit Knöpfen). Der Dateiname entsteht aus Datum, Uhrzeit und vier zufälligen Zeichen (`bild-20261206-102030-k3x9.jpg`), nicht aus der Beschreibung, weil die freiwillig ist.
4. **Gelöscht wird eine Bilddatei, wenn ihr Bild vorher in einem Abschnitt stand und nach dem Speichern in keinem mehr** (S4, S5). Steht dasselbe Bild noch in einem anderen Abschnitt, bleibt die Datei. Dateien, die nie im Text standen, rührt der Bearbeitungsbereich nicht an.
5. **Texte und Bilder kommen in einen einzigen Schritt (Commit)**: Erst werden die Bilder als Dateien bei GitHub hochgeladen, dann entsteht daraus zusammen mit den Texten ein neuer Stand, und erst dann wird der Vorschlag weitergeschoben. Bricht vorher etwas ab, zeigt kein Zweig und kein Vorschlag auf die halben Daten; sie sind nirgends zu sehen (S15).
6. **Ein viertes Bild wird an zwei Stellen aufgehalten** (S7): Der Knopf „Bild“ öffnet bei schon 3 Bildern nur den Hinweis, und ein von Hand geschriebenes viertes Bild hält das Speichern mit demselben Hinweis am Text auf.
7. **Ein Bild ohne Datei hält das Speichern auf**, mit dem Hinweis „Ein Bild in diesem Text fehlt. Bitte die Zeile mit dem Bild löschen und das Foto mit „Bild“ neu einfügen.“ (Sebastian, Issue #33, Kommentar „Frage beim Umsetzen (06.12.2026)“). Grund: Nach dem Neuladen (abgelaufene Anmeldung, „Jemand hat inzwischen gespeichert“) sind noch nicht gespeicherte Fotos weg; wieder eingefügter Text würde sonst einen Vorschlag ergeben, der bei der Prüfung scheitert (unabhängige Prüfung, Befund 1).
8. **Die Datenschutzerklärung bleibt unverändert** (geprüft): Sie sagt schon, dass Gespeichertes mit dem GitHub-Namen öffentlich im Verlauf steht; Fotos von Personen sind durch das Häkchen ausgeschlossen, und Aufnahmeort und Kameradaten werden vor dem Hochladen entfernt.

## 2026-12-06 Anmeldung zur Fahrt: Formular mit Mail-Bestätigung (#34)

Teil A von #8, geklärt mit `grill-me` am 05./06.12.2026; Protokoll und Szenarien S1–S18 in #8. **Löst für künftige Fahrten die Vorklärung vom 04.12.2026, Protokoll Nr. 2** („Erst nur Infos und Anmeldung per Mail; ein eigenes Formular ist vorgemerkt“) **und Nr. 2 des Eintrags zu #6 ab** („Anmeldung per Mail an `kontakt@` erst ab der nächsten Fahrt“). Nr. 1 des Eintrags zu #6 (für 2027 geschlossen) gilt weiter. Technik Nr. 1 der Vorklärung („Besucher laden kein JavaScript“) gilt auch für die Anmeldung.

1. **SPT-01 ist eine Soll-Anforderung** statt vorgemerkt (Sebastians Zustimmung in #8, Kommentar vom 06.12.2026: „Ich stimme zu: SPT-01 wird in docs/anforderungen.md von ‚vorgemerkt‘ zu ‚Soll‘.“).
2. **Die Angaben stecken verschlüsselt im Bestätigungslink**, nicht in einer Datenbank: Das Programm bei Cloudflare (`src/worker.ts`) verschlüsselt sie beim Absenden mit einem eigenen Geheimnis (`REGISTRATION_SECRET`) in den Link, der 24 Stunden gilt, und entschlüsselt sie erst beim Klick, um sie an Sebastian zu schicken. So speichert die Seite keine Anmeldungen, und wer den Link verändert, macht ihn ungültig (S13). Nicht gewählt: eine Datenbank für offene Anmeldungen, weil sie nur Personendaten vorhielte, die nach 24 Stunden ohnehin wegmüssten.
3. **Für die Grenze von 5 Anmeldungen pro Stunde und gegen doppelte Klicks nutzt das Programm den Speicher „KV“ bei Cloudflare** (kostenlos, Einträge verfallen von selbst): je Verbindung eine eine Stunde gültige Liste von Zeitpunkten unter einer aus der IP-Adresse berechneten Kennung, je geklicktem Link ein Kennzeichen (Prüfsumme des Links) bis zum Ende seiner 24 Stunden. Beides ohne Namen, Mail-Adressen oder IP-Adressen. Nicht gewählt: Durable Objects (genauer bei gleichzeitigen Anfragen), weil Cloudflare für Worker damit keine Vorschau-Adressen je Pull Request anlegt. Weil KV gleichzeitige Klicks nicht sicher erkennt, gibt das Programm Resend dasselbe Kennzeichen mit („Idempotency-Key“); Resend verschickt dann dieselbe Mail innerhalb von 24 Stunden nur einmal (S14).
4. **Eigener Resend-Schlüssel der Vereinsseite** (Klärung von #8, Frage 3), nur mit Recht zum Verschicken über `scpisteundprosecco.de`. Absender `Ski Club Piste&Prosecco <anmeldung@scpisteundprosecco.de>`; Sebastians Mail geht an `kontakt@scpisteundprosecco.de` (leitet nur an ihn weiter). Beide Mails sind reiner Text, ohne Bilder und Zählpixel. Einrichten: `docs/betrieb.md`, Schritt F.
5. **Funktioniert ohne JavaScript:** Das Formular schickt direkt an das Programm. Meldungen nach dem Absenden und Klicken sind eigene gebaute Seiten unter `/anmeldung/…` (`fast-geschafft`, `danke`, `zu-viele`, `abgelaufen`, `fehler`), auf die das Programm weiterleitet; so schickt Neuladen nichts doppelt ab. Fehlen Angaben, gibt das Programm das Formular mit den Meldungen aus S12 und den bisherigen Eingaben zurück; der Browser prüft nicht selbst (`novalidate`), damit der Wortlaut in jedem Browser gleich ist.
6. **Ob die Anmeldung offen ist, steht in `src/content/registration.json`** (`open`, `trip`, `deadline`, `section`; zu `section` Nr. 7), bis Teil B (#35) das in `/redaktion` bringt. Beim Bau entscheidet die Datei, ob Knopf und Formular erscheinen; ist sie offen, aber ohne Fahrt oder Anmeldeschluss, bricht der Bau ab. **Nach dem Anmeldeschluss nimmt das Programm Knopf und Formular bei jedem Aufruf selbst heraus** (der Tag des Anmeldeschlusses zählt nach deutscher Zeit noch mit), damit niemand dafür neu veröffentlichen muss (S16). Ein vorher abgeschickter Link gilt weiter seine 24 Stunden, auch mit dem Namen der Fahrt von damals.
7. **Der Knopf „Jetzt anmelden“ steht am Ende des Abschnitts der nächsten Fahrt**, nicht oben auf der Startseite (Sebastian in der Vorschau: „Den Anmeldebutton würde ich immer direkt zur nächsten Aktion stellen.“; Kommentar „Vorschau (06.12.2026)“ in #34). Welcher Abschnitt das ist, steht als vierte Einstellung `section` (Dateiname ohne `.md`) in `src/content/registration.json`, mit #35 in `/redaktion`. Gewählt statt eines Platzhalters im Text, damit die Pflegenden im Text nichts Besonderes schreiben müssen. Gibt es den Abschnitt nicht, bricht der Bau mit Hinweis ab.
8. **Datenschutzerklärung:** neuer Abschnitt „Anmeldung zur Fahrt“ (Angaben, Ablauf, nur Sebastian, Cloudflare und Resend, Schutz vor Missbrauch, Löschung spätestens 3 Monate nach der Fahrt). Der Abschnitt „Bingo“ ist geprüft und bleibt unverändert; er betrifft eigene Mails von Bingo über denselben Resend-Zugang.

## 2026-12-07 Änderungen aus `/redaktion` machen keine Prüfung rot (#41)

Geklärt mit `grill-me` am 07.12.2026; Protokoll und Szenarien S1–S7 in #41, Kommentare „Protokoll der Klärung (07.12.2026)“ und „Szenarien (07.12.2026)“. Grund: Tests hatten den Wortlaut, die Überschriften, die Zahl und die Reihenfolge der echten Abschnitte festgeschrieben; jede Änderung unter `/redaktion` machte die Prüfungen rot, und nichts ging automatisch online (#24).

1. **Die Inhaltsregeln aus #5 (S5: „Über uns“ ohne Namen und ohne Bild) und #6 (S7: Gründungsfahrt ohne Termin, Kosten und Mail-Adresse) werden nicht mehr automatisch geprüft** (Frage 1 der Klärung). Ob ein Text passt, entscheidet, wer ihn schreibt; Fotos mit erkennbaren Personen verhindert das Häkchen in `/redaktion` (#33). INH-01 und Nr. 1 des Eintrags zu #6 (für 2027 geschlossen) gelten als Inhalt weiter, nur ohne Test.
2. **Die allgemeinen Regeln bleiben geprüft, mit erfundenen Abschnitten statt der echten:** Pisten-Bingo zuletzt, nichts von fremden Servern, Kontrast hell und dunkel, kein seitliches Wischen, unsichere Links entschärft. Technik: Alle Bauten in Tests und die Testseite der Rauchtests (`tests/support/test-site.ts`) nehmen die erfundenen Abschnitte aus `tests/support/site-copy.ts`, auch das nachgebaute GitHub, dort mit Bild. Mit den echten Abschnitten wird in den Prüfungen nur gebaut („Bau mit den echten Inhalten“), damit ein kaputter Text oder ein fehlendes Bild weiter auffällt. Neue Regel in `CONTRIBUTING.md` Abschnitt 3: Kein Test schreibt Inhalte fest, die man unter `/redaktion` ändern kann.
3. **Die Szenarien S1–S5 laufen als eigener Job „inhalte-frei“ in den Prüfungen**, je Szenario einmal: Er ändert die echten Abschnitte wie das Szenario (`tests/support/content-scenarios.ts`) und lässt Bau, Tests und Rauchtests laufen. So fällt auch künftig jeder Test auf, der Inhalte festschreibt. Nur bei Pull Requests, die mehr als Abschnitte ändern; Vorschläge aus `/redaktion` warten so nicht länger. Nicht gewählt: ein Test, der Testdateien nach echten Sätzen durchsucht, weil er Reihenfolge und Zahl nicht erkennt.
4. **Die Paketprüfung (`npm audit`) hält Stände, die nur Abschnitte und ihre Bilder ändern, nicht mehr auf** (Frage 2 der Klärung, S6); für alle anderen bleibt sie wie bisher (S7). Welche Dateien zählen, entscheidet dieselbe Regel wie bei der automatischen Übernahme (`pathsOutsideSections` in `src/lib/redaktion/github.ts`), angewandt auf alle Änderungen gegenüber dem vorigen Stand. Damit eine neue Lücke trotzdem auffällt, läuft die Paketprüfung täglich auf `main` (`.github/workflows/paketpruefung.yml`); ist sie rot, schickt GitHub Sebastian eine Mail. **Ändert die Regel „Pakete mit bekannten Sicherheitslücken blockieren die Übernahme“** in `CONTRIBUTING.md` Abschnitt 5 (Vorklärung vom 04.12.2026, Abschnitt „Arbeitsweise“).

## 2026-12-12 Neuere Fassung von `css-what` erzwungen (#53)

Geklärt am 12.12.2026 (Protokoll in #53). Anlass: Die Paketprüfung (`npm audit`, `CONTRIBUTING.md` Abschnitt 5) meldet eine Lücke in `css-what` 7.0.0. Das Paket kommt über Astro → `svgo` → `css-select` mit; `svgo` 4.1.0, die neueste Fassung, verlangt `css-what` ^7, behoben ist die Lücke erst ab 8.1.0.

1. **`package.json` legt unter `overrides` `css-what` auf ^8.1.0 fest**; `package-lock.json` zieht nach. Nicht gewählt: die Meldungen befristet von der Paketprüfung ausnehmen (hätte die Regel in `CONTRIBUTING.md` Abschnitt 5 geändert) und auf eine neue Fassung von `svgo` warten (hätte jeden Pull Request mit Code bis dahin aufgehalten). Astro und andere Pakete bleiben, wie sie sind.
2. **Risiko gering:** Unsere Seite schaltet die SVG-Verkleinerung von Astro nicht ein; `svgo` läuft beim Bau also gar nicht. Die mit `css-what` 8.1.0 gebaute Seite ist Datei für Datei gleich der mit 7.0.0 gebauten (geprüft am 12.12.2026).
3. **Der Eintrag unter `overrides` kann wegfallen, sobald `svgo` selbst `css-what` ab 8.1.0 verlangt** (zu sehen mit `npm ls css-what` ohne den Eintrag). Eine eigene Überwachung dafür gibt es nicht; wer Astro oder `svgo` aktualisiert, prüft es dabei.

## 2026-12-12 Anmeldung zur Fahrt: öffnen und schließen in `/redaktion` (#35)

Teil B von #8, geklärt am 06.12.2026; Protokoll und Szenarien (S5, S6) in #8. **Ergänzt Punkt 2 des Eintrags zu #23, Punkt 1 der Einträge zu #24 und #33 und Punkt 4 des Eintrags zu #41** (was der Bearbeitungsbereich schreibt und was als „nur Texte“ zählt); **löst in Nr. 6 und 7 des Eintrags zu #34 den Zusatz „bis Teil B (#35)“ bzw. „mit #35 in `/redaktion`“ ein.** Der Rest dieser Einträge gilt weiter.

1. **Der Bereich „Anmeldung“ steht in `/redaktion` unter den Abschnitten, vor „Speichern“**, mit vier Angaben: offen ja/nein, Name der Fahrt, Anmeldeschluss (Datumsfeld) und der Abschnitt, an dessen Ende der Knopf „Jetzt anmelden“ steht (Auswahl aus den Überschriften; die vierte Angabe nach Nr. 7 des Eintrags zu #34). Gespeichert wird mit demselben Knopf wie die Abschnitte und in denselben Vorschlag; so kann man den Abschnitt der Fahrt anlegen und die Anmeldung daran hängen, ohne zweimal zu speichern.
2. **Ist „offen“ an, sind alle drei Angaben Pflicht** („Bitte ausfüllen“), mit denselben Regeln wie beim Bau (`src/lib/registration/settings.ts`): Ein Vorschlag, an dem der Bau scheitern würde, lässt sich gar nicht erst speichern. Dazu zählt auch, den Abschnitt mit dem Knopf zu löschen, solange die Anmeldung offen ist. **Geschlossen bleiben Fahrt, Anmeldeschluss und Abschnitt in der Datei stehen** (S6), damit man später nur wieder einschalten muss; der Bau beachtet sie dann nicht. Ein gelöschter Abschnitt fällt dabei heraus.
3. **Der Bearbeitungsbereich schreibt außer Abschnitten und Bildern genau eine weitere Datei: `src/content/registration.json`**, und löscht sie nie. Die automatische Übernahme (#24) und die Paketprüfung (#41) zählen sie wie Abschnitte als „nur Texte“ (Akzeptanzkriterium in #35); die Regel steht weiter an einer Stelle, `pathsOutsideSections` in `src/lib/redaktion/github.ts`. Risiko gering: Was in der Datei steht, prüft der Bau mit den echten Inhalten; ist sie kaputt, sind die Prüfungen rot, und nichts wird übernommen.
4. **Eine Änderung an der Anmeldung zählt beim Speichern wie eine Änderung an einem Abschnitt** (S15 aus #9): Hat seit dem Laden jemand die Anmeldung geändert, gibt es den bekannten Hinweis, statt still zu überschreiben.

## 2026-12-12 Offener Vorschlag und Änderungen auf `main` (#42)

Geklärt mit `grill-me` am 07.12.2026; Protokoll und Szenarien S1–S5 in #42, Kommentare „Protokoll der Klärung (07.12.2026)“ und „Szenarien (07.12.2026)“. **Ergänzt Punkt 2 des Eintrags zu #23** (Hinweis „oder ist ein Abschnitt auf `main` anders“ gilt jetzt auch bei offenem Vorschlag) **und Punkt 4 des Eintrags zu #35.** Der Rest beider Einträge gilt weiter. Anlass: Änderte ein anderer Pull Request auf `main` denselben Abschnitt wie der offene Vorschlag, zeigte `/redaktion` weiter den alten Text, und der Vorschlag konnte still hängen bleiben (GitHub prüft einen Pull Request mit Widerspruch zu `main` nicht).

1. **Beim Öffnen von `/redaktion` holt der Bearbeitungsbereich den neuen Inhalt von `main` in den offenen Vorschlag und speichert gleich** (S1). Danach passt der Vorschlag wieder zu `main` und kann geprüft und übernommen werden. Das geschieht nur, wenn sich Abschnitte, Bilder oder die Anmeldung auf `main` geändert haben; eine Änderung nur am Code schreibt nichts.
2. **Ändern beide dieselbe Stelle, gilt die Fassung von der Seite** (Frage 1 der Klärung; S2–S4). „Dieselbe Stelle“ heißt (technisch entschieden): bei einem Abschnitt die Überschrift, die Position oder der ganze Text; bei der Anmeldung eine ihrer Angaben; bei einem Bild die Datei. Hat also nur eine Seite umsortiert und die andere den Text geändert, bleibt beides. Haben beide den Text desselben Abschnitts geändert, auch in verschiedenen Absätzen, gilt die Fassung von der Seite. Nicht gewählt: Zeile für Zeile zusammenführen wie Git; das bräuchte ein eigenes Vergleichsprogramm oder ein neues Paket, und der Text aus dem Vorschlag steht ja zum Kopieren da. Regel: `src/lib/redaktion/proposal-merge.ts`.
3. **Hinweis über dem Abschnitt, darunter der Text aus dem Vorschlag zum Kopieren**, im Wortlaut aus der Klärung (Text von #42, Nr. 2). Hatte der Vorschlag den Abschnitt gelöscht, fehlt der letzte Satz („Den Text aus dem Vorschlag kannst du unten kopieren.“), weil es nichts zu kopieren gibt. Wurde der Abschnitt auf der Seite gelöscht, steht der Hinweis in einem eigenen Kasten über den Abschnitten. Bei der Anmeldung steht er über dem Bereich „Anmeldung“, darunter die Angaben aus dem Vorschlag als Text. Den Hinweis sieht nur, wer `/redaktion` als Nächstes öffnet; danach ist der Vorschlag schon gespeichert. Auch bei dieser Person verschwindet er beim nächsten Speichern oder Neuladen; wer den Text braucht, kopiert ihn vorher (unabhängige Prüfung, Befund 4). Danach steht er nur noch in der Versionsgeschichte des Vorschlags auf GitHub. Ein Bild, auf das ein zurückgekehrter Abschnitt zeigt, bleibt erhalten, auch wenn der Vorschlag es gelöscht hatte (Befund 1).
4. **Ändert sich der Inhalt von `main`, während jemand bearbeitet, gibt es beim Speichern auch bei offenem Vorschlag den bekannten Hinweis** (S15 aus #9), und nichts wird geschrieben. Nach dem Neuladen ist der neue Stand im Vorschlag.
5. **Mail an Sebastian über den Ablauf „Vorschlag prüfen“** (Frage 2 der Klärung; S5; `.github/workflows/vorschlag-pruefen.yml`): Nach jeder Änderung an `main` prüft er, ob der offene Vorschlag und `main` dieselbe Datei verschieden geändert haben, auch wenn sie sich nach Nr. 2 ohne Hinweis zusammenführen ließe: Git vergleicht Zeile für Zeile und sieht etwa bei Überschrift und Position in benachbarten Zeilen einen Konflikt (unabhängige Prüfung, Befund 2). Dann wird er rot, und GitHub schickt der Person eine Mail, die `main` geändert hat. Das ist Sebastian, weil nur er Pull Requests übernimmt; Pflegende bekommen keine. Er darf nur lesen und ändert nichts. Grenze: Er kann rot werden, obwohl GitHub den Vorschlag noch übernehmen könnte; Öffnen von `/redaktion` beendet das.
6. **Bekannte Grenze:** Verwendet der Vorschlag ein Bild in einem weiteren Abschnitt, das auf der Seite zugleich gelöscht wurde, fehlt die Datei; die Prüfungen des Vorschlags werden rot, und die Person, die gespeichert hat, bekommt die bekannte Mail (`docs/betrieb.md`, Schritt E3). Das ist so selten, dass es keine eigene Regel bekommt.
7. **Hat `main` einen Ablauf geändert (`.github/workflows/`), lässt GitHub das Holen vermutlich nicht zu**, weil der Zugang der App keine Abläufe ändern darf (`docs/betrieb.md`, Schritt D1; unabhängige Prüfung, Befund 3, gegen das echte GitHub nicht ausprobiert). Dann bleibt beim Öffnen alles wie vor #42: Bearbeiten und Speichern gehen, nur ohne den neuen Stand von `main`; auch nach dem Neuladen in Nr. 4 fehlt er. Das gilt, solange der Vorschlag offen ist, weil der geänderte Ablauf bei jedem Holen dabei wäre. Widerspricht der Vorschlag `main`, bleibt „Vorschlag prüfen“ dann auch nach dem Öffnen rot, und der Vorschlag wird von Hand gelöst (`docs/betrieb.md`). Nicht gewählt: der App das Recht „Workflows“ geben; das ist Sebastians Abwägung, weil damit jede angemeldete Person über die App auch Abläufe ändern könnte.

## 2026-12-12 Mitpflegende ohne Schreibrecht im Repo (#43)

Geklärt mit `grill-me` am 07.12.2026; Protokoll und Szenarien S1–S7 in #43, Kommentare „Protokoll der Klärung (07.12.2026)“, „Szenarien (07.12.2026)“ und „Nachtrag zur Klärung (07.12.2026)“. **Ersetzt Punkt 5 des Eintrags zu #23 teilweise:** „der Browser bekommt nur den Zugang“ gilt weiter, aber der Zugang der Person dient nur noch dazu, sie zu erkennen; gelesen und geschrieben wird mit dem Zugang der App. **Ersetzt in Nr. 6 des Eintrags zu #42** den Halbsatz, dass die Person, die gespeichert hat, eine Mail bekommt (siehe Nr. 5). Der Rest dieser Einträge gilt weiter. Anlass: Laut Nr. 1 des Eintrags zu #9 ändert Code, Impressum und Datenschutz nur Sebastian; mit der Rolle „Write“ hätten Mitpflegende aber jeden grünen Pull Request selbst übernehmen können.

1. **Mitpflegende bekommen kein Schreibrecht im Repo** (Frage 1 der Klärung). Sie melden sich weiter mit ihrem GitHub-Konto an (Frage 2). Wer bearbeiten darf, steht in der Liste `REDAKTION_EDITORS`, einer Variablen der Umgebung `production` bei GitHub; sie gilt ab dem nächsten Veröffentlichen. Sebastian darf immer, auch ohne Liste. Technisch entschieden: Variable bei GitHub statt Geheimnis bei Cloudflare, damit Vorschauen sie nicht bekommen und Sebastian sie wie die Angaben fürs Impressum an einer Stelle pflegt. Regel: `src/lib/redaktion/editors.ts`; Anleitung: `docs/betrieb.md`, „Eine Person freischalten“.
2. **Laden und Speichern laufen im Programm bei Cloudflare** (`src/lib/redaktion/editor-server.ts`) mit einem Zugang der GitHub App, den das Programm mit dem privaten Schlüssel der App bei jeder Anfrage neu holt (`src/lib/redaktion/app-token.ts`; Geheimnis `GITHUB_APP_PRIVATE_KEY`, `docs/betrieb.md`, Schritt D7–D9). Der Zugang gilt eine Stunde, nur für dieses Repo und nur für Inhalte und Pull Requests, ohne Abläufe (Nr. 7 des Eintrags zu #42 gilt weiter). Bei jeder Anfrage prüft das Programm, wer angemeldet ist und ob die Person auf der Liste steht (S2, S5). Dabei fragt es GitHub mit dem geheimen Schlüssel der App, ob der Zugang aus der Anmeldung bei `/redaktion` stammt; ein anderer Zugang derselben Person, etwa ein persönlicher Schlüssel ohne Ablaufdatum, zählt nicht (unabhängige Prüfung, Befund 1). Grenze: Im kostenlosen Kontingent von Cloudflare darf ein Aufruf etwa 50 Anfragen an GitHub stellen; Laden braucht heute rund 20 plus eine je Abschnitt (Befund 2). Nicht gewählt: ein persönlicher Schlüssel von Sebastian; er hätte breitere Rechte und müsste erneuert werden.
3. **Was das Programm schreibt, bleibt dieselbe Regel wie bisher** (`assertOnlySections` in `src/lib/redaktion/github.ts`): Abschnitte, ihre Bilder und die Datei der Anmeldung zur Fahrt (#35), nur auf Zweige `redaktion/…`. Der Text von #43 nennt nur `src/content/sections/`; die Anmeldung zur Fahrt gehört seit #35 dazu und bleibt (Akzeptanzkriterium „Speichern … unverändert“). Den Zweig zum Weiterschieben nennt GitHub, nie der Browser (S4). Übernehmen kann das Programm nicht: Es fragt GitHub nie danach. Grenze: Der private Schlüssel selbst könnte über die Schnittstelle von GitHub mehr, etwa einen grünen Pull Request übernehmen; deshalb steht er nur bei Cloudflare, und den Code des Programms ändert nur Sebastian.
4. **Im Vorschlag steht, wer gespeichert hat** (S7): Angelegt wird er von der App, im Text des Vorschlags und in der Nachricht jedes Speicherns steht der GitHub-Name. Den Namen ermittelt das Programm aus dem Zugang, nicht aus der Anfrage.
5. **Folge: Mails bei fehlgeschlagenen Prüfungen** (`docs/betrieb.md`, Schritt E3) bekommt bei Vorschlägen aus `/redaktion` vermutlich niemand mehr, weil GitHub sie nur an die Person schickt, die die Prüfungen ausgelöst hat, und das ist jetzt die App (gegen das echte GitHub nicht ausprobiert). Sebastian hat entschieden, das hinzunehmen („Hinnehmen, später Issue“, Issue #43, Kommentar „Fachliche Frage während der Umsetzung (13.12.2026)“): Er sieht den roten Vorschlag unter „Pull requests“; einen Hinweis in `/redaktion` baut ein eigenes Issue.
6. **Meldung** für alle, die nicht auf der Liste stehen, nach der Anmeldung und beim Speichern, im Wortlaut aus dem Nachtrag zur Klärung: „Dein GitHub-Konto „<GitHub-Name>“ ist nicht zum Bearbeiten freigeschaltet. Melde dich bei kontakt@scpisteundprosecco.de.“ Beim Speichern bleiben die Eingaben stehen. Fehlt der Schlüssel der App bei Cloudflare, steht wie bei fehlender Anmeldung „Die Anmeldung ist noch nicht eingerichtet.“.

## 2026-12-13 Sicherheitsangaben der Seite (#50)

Geklärt am 07.12.2026 (Kurzform); Szenarien S1–S3 in #50, Kommentar „Szenarien (07.12.2026)“. Technisch entschieden von der KI.

1. **Die Angaben stehen an einem Ort, `src/lib/security-headers.ts`, und das Programm bei Cloudflare hängt sie an jede Antwort** (`src/worker.ts`): Seiten, Fehlerseite, Umleitungen, `/redaktion` und Anmeldung zur Fahrt. **Abweichung vom Text des Issues:** keine Datei `public/_headers`. Das Programm läuft vor allen Dateien (`run_worker_first` in `wrangler.jsonc`), und laut Cloudflare gelten Angaben aus `_headers` dann nicht sicher; eine zweite Fassung derselben Angaben hätte nur widersprechen können. Die Testseite der Rauchtests liest dieselbe Datei (`tests/support/test-site.ts`).
2. **Erlaubt ist nur die eigene Seite**, für Code, Stile, Schriften, Bilder (dazu `blob:` zum Lesen eines ausgewählten Fotos in `/redaktion`), Verbindungen und Formulare; alles andere ist gesperrt. `api.github.com` steht nicht darin, obwohl das Issue es nennt: Seit #43 spricht der Browser nicht mehr selbst mit GitHub. Die Weiterleitung zur Anmeldung bei GitHub ist ein Seitenwechsel und bleibt erlaubt.
3. **Einbetten ist ganz verboten** (`frame-ancestors 'none'`), auch in eigene Seiten (S2).
4. **Referrer-Policy `same-origin`:** Fremde Seiten erfahren nicht, von welcher Adresse jemand kommt. Nicht `no-referrer`: Dann schickte der Browser beim Speichern in `/redaktion` keine Herkunft mehr mit, und das Programm lehnte die Anfrage ab (`src/worker.ts`, Prüfung auf die eigene Seite).
5. **Stile kommen immer als eigene Datei** (`inlineStylesheets: 'never'` in `astro.config.mjs`), damit die Angaben keine Stile direkt in der Seite erlauben müssen. Regel dazu in `CONTRIBUTING.md`, Abschnitt 4.
6. **Grenze:** Eingeschleuster Code könnte den Zugang weiter durch einen Seitenwechsel zu einer fremden Adresse hinausschicken (etwa `location.href = …`); das verhindert keine dieser Angaben, in keinem gängigen Browser. Mit dem Zugang ließe sich dann bis zu seinem Ablauf nach 8 Stunden im Namen der Person in `/redaktion` speichern, also ein Vorschlag anlegen, den Sebastian prüft; Schreibrechte im Repo hat er seit #43 nicht.

## 2026-12-13 Veröffentlichen nach der automatischen Übernahme (#66)

Geklärt am 13.12.2026 (Kurzform); Szenarien S1–S7 in #66, Kommentar „Szenarien (13.12.2026)“. Technisch entschieden von der KI. **Ersetzt Punkt 3 des Eintrags zu #24 (05.12.2026).**

1. **„Automatisch übernehmen“ startet nach der Übernahme direkt „Veröffentlichen“**, nicht mehr die Prüfungen auf `main`. Grund: Bei der ersten echten Probe am 13.12.2026 lief „Prüfungen“ für `main` nach dem Starten grün durch, aber danach startete GitHub kein „Veröffentlichen“ (Lauf 49091729248). Prüfungen, die ein Ablauf mit seinem eigenen Zugang gestartet hat, lösen keine weiteren Abläufe über „workflow_run“ aus; ausdrückliches Starten ist davon ausgenommen. Die Annahme aus #24 Nr. 3, „Veröffentlichen“ laufe dann wie nach einem Push, war falsch.
2. **Ausdrücklich gestartet, prüft „Veröffentlichen“ zuerst selbst** genau den Stand von `main`, für den es läuft (dieselbe Datei `pruefungen.yml`), und veröffentlicht nur bei Grün. So gilt weiter: Online geht nur ein geprüfter Stand. Dasselbe gilt, wenn Sebastian „Veröffentlichen“ unter „Actions“ von Hand startet; das ist der Umweg in `docs/betrieb.md`. „Prüfungen“ lässt sich dafür nicht mehr von Hand starten, weil ein grüner Lauf dort nichts veröffentlichen würde.
3. **Nach einem Push auf `main` bleibt alles wie bisher:** Die Prüfungen laufen von selbst, danach veröffentlicht „Veröffentlichen“ genau einmal.
4. **Gegen Wettläufe** prüft der Lauf weiter direkt vor dem Veröffentlichen, ob sein Stand noch der neueste von `main` ist, und überspringt sonst (S6, S7). Nur das Veröffentlichen selbst wartet auf ein laufendes; die Prüfungen zweier Läufe laufen nebeneinander.
5. **Nicht gewählt:** den privaten Schlüssel der GitHub App zusätzlich bei GitHub hinterlegen, damit die Übernahme wie ein Push wirkt. Der Schlüssel läge dann an einem zweiten Ort, entgegen dem Eintrag zu #43, und Sebastian bräuchte einen Handgriff.

## 2026-12-13 Deutsche Dateinamen außerhalb des Programms (#47)

Geklärt am 07.12.2026 (Kurzform), Issue #47, Kommentar „Protokoll der Klärung (07.12.2026)“, Frage 2. **Ergänzt die Sprachregel aus `CONTRIBUTING.md`, Abschnitt 1** („Arbeitsweise“, 04.12.2026), die bisher englische Namen auch für alle Dateien verlangte.

1. **Abläufe, Tests, Skills, Hooks und Doku dürfen deutsche Dateinamen haben**, weil Sebastian sie und die Namen der Abläufe auf GitHub selbst sieht. Die übrigen Programmdateien und alle Namen im Code bleiben englisch (Ausnahmen in Nr. 3). Wortlaut der Regel: `CONTRIBUTING.md`, Abschnitt 1.
2. **Nichts wird umbenannt.** Die deutschen Namen der Abläufe, Tests, Skills und Hooks (z. B. `.github/workflows/pruefungen.yml`, `tests/e2e/abschnitte.spec.ts`, `.claude/hooks/sperren.py`) entsprechen damit der Regel.
3. **Ebenfalls ausgenommen:** die Dateien der Abschnitte in `src/content/sections/`, der Ordner `src/lib/redaktion/` und das Hilfsprogramm `scripts/vorschlag-pruefen.ts`. Sie waren bei der Klärung nicht bedacht (unabhängige Prüfung zu #47); Sebastian hat entschieden, sie in die Ausnahme aufzunehmen (Issue #47, Kommentar „Fachliche Frage während der Umsetzung (13.12.2026)“).

## 2026-12-13 Feste Kennungen für alle Bausteine der Abläufe (#48)

Geklärt am 07.12.2026 (Kurzform), Issue #48, Abschnitt „Offene Fragen“. Technisch entschieden von der KI. Wortlaut der Regel: `CONTRIBUTING.md`, Abschnitt 5.

1. **Auch die Bausteine von GitHub selbst** (`actions/checkout`, `actions/setup-node`, `actions/upload-artifact`) sind über ihre feste Kennung festgelegt, nicht nur die Cloudflare-Aktion, die den Token bekommt. Grund: eine Regel ohne Ausnahme; niemand kann einen Baustein unbemerkt austauschen, auch nicht einen, der im selben Job vor der Cloudflare-Aktion läuft. Den Mehraufwand beim Aktualisieren trägt die KI.
2. **Kein Ablauf sendet Nutzungsdaten an Astro oder Cloudflare.** Jeder Ablauf, der die Pakete installiert, schaltet das oben in der Datei für alle Jobs ab; `pruefungen.yml` braucht das selbst, weil die Angaben von „Veröffentlichen“ beim Aufruf dort nicht gelten.

## 2026-12-13 Lauf „Inhalte frei änderbar (S6)“ öffnet die Anmeldung (#56)

Geklärt am 13.12.2026 (Kurzform), Issue #56, Kommentar „Protokoll der Klärung (13.12.2026)“. **Ergänzt Nr. 3 des Eintrags zu #41** (Job „inhalte-frei“ mit S1–S5); der Rest gilt weiter. Anlass: Seit #35 geht ein Vorschlag, der nur die Anmeldung öffnet, nach grünen Prüfungen von selbst online; ein Test, der „Anmeldung geschlossen“ festschreibt, fiele sonst erst an diesem Vorschlag auf.

1. **Ein eigener, sechster Lauf S6** neben S1–S5, nicht in einen bestehenden eingebaut (Frage 2 der Klärung): Bei Rot ist gleich klar, dass es um die Anmeldung geht. Er läuft gleichzeitig mit den anderen und wie sie nur bei Pull Requests, die mehr als Abschnitte ändern. Die Nummer zählt die Läufe des Jobs weiter; S6 und S7 aus #41 (Paketprüfung) sind etwas anderes.
2. **S6 öffnet die Anmeldung mit den Regeln von `/redaktion`** (`planRegistration`, `tests/support/content-scenarios.ts`): erfundene „Fahrt 2028“, Anmeldeschluss 60 Tage nach dem Tag des Laufs (bei jedem Lauf neu, damit er nie abläuft), Knopf am ersten Abschnitt der Startseite. Technisch entschieden von der KI.
3. **Grenze:** Die Rauchtests bauen eine eigene Testseite mit geschlossener Anmeldung (`tests/support/site-copy.ts`). S6 fängt deshalb vor allem den Bau mit den echten Inhalten und Tests ab, die die echte Datei lesen.

## 2026-12-13 Hinweis in `/redaktion` bei roter Prüfung (#60)

Geklärt mit `grill-me` am 13.12.2026; Protokoll und Szenarien S1–S11 in #60, Kommentare „Protokoll der Klärung (13.12.2026)“ und „Szenarien (13.12.2026)“. **Ergänzt Nr. 2 und Nr. 5 des Eintrags zu #43**; der Rest gilt weiter. Anlass: Seit #43 bekommt bei einem roten Vorschlag aus `/redaktion` vermutlich niemand eine Mail.

1. **Statt einer Mail ein Hinweis in `/redaktion`** (ergänzt Nr. 5 zu #43): Alle, die dort angemeldet und freigeschaltet sind, sehen ganz oben einen Kasten mit dem Wortlaut aus dem Text von #60, ohne Namen, wer gespeichert hat. „Rot“ heißt: Am neuesten Stand des offenen Vorschlags ist mindestens eine Prüfung fehlgeschlagen, und keine läuft mehr; je Prüfung zählt nur ihr neuester Lauf. Als fehlgeschlagen zählt jedes Ergebnis außer „success“, „neutral“ und „skipped“ (technisch entschieden von der KI: auch abgebrochen oder zu lange gelaufen hält den Vorschlag auf). Regel: `checksFailed` in `src/lib/redaktion/github.ts`.
2. **Neues Recht der App „Checks: Read-only“** (ergänzt Nr. 2 zu #43; Einrichten: `docs/betrieb.md`, Schritt D1 und D11). Das Programm holt dafür beim Laden einen zweiten, eigenen Zugang, der nur Prüfergebnisse lesen darf; der Zugang zum Laden und Speichern verlangt weiter nur Inhalte und Pull Requests. Technisch entschieden von der KI: Würde der eine Zugang auch „Checks“ verlangen, lehnte GitHub ihn ab, solange Sebastian das Recht nicht nachgetragen hat, und `/redaktion` ließe sich gar nicht laden. Fehlt das Recht oder antwortet GitHub auf diese Frage nicht, gibt es keinen Hinweis, und alles andere läuft normal (S7). Welches Recht GitHub verlangt, steht in der Doku von GitHub zu den Rechten von Apps („Checks“ für die Prüfergebnisse eines Stands); gegen das echte GitHub ist das nicht ausprobiert. Kosten: drei Anfragen mehr je Laden, nur bei offenem Vorschlag (Grenze von etwa 50 aus Nr. 2 zu #43).
3. **Nach erfolgreichem Speichern ist der Hinweis weg**, weil der neue Stand neu geprüft wird; das Laden nach dem Speichern fragt neu. Schlägt das Speichern fehl, bleibt er stehen. Holt das Öffnen den Stand der Seite in den Vorschlag (#42), ist das ein neuer Stand, und der Hinweis verschwindet ebenso (S9).

## 2026-12-21 Erlaubte Angaben in Bildern aus `/redaktion` (#71)

Geklärt mit `grill-me` am 13.12.2026; Protokoll und Szenarien S1–S5 in #71, Kommentare „Protokoll der Klärung (13.12.2026)“ und „Szenarien (13.12.2026)“. **Ergänzt Nr. 2 und Nr. 8 des Eintrags zu #33** (was „Aufnahmeort und Kameradaten fallen weg“ genau heißt); der Rest gilt weiter. Anlass: Die Rauchtests S1, S3 und S12 waren auf dem Mac rot, weil WebKit dort beim Neuspeichern einen eigenen Block mit Zusatzdaten schreibt.

1. **Im gespeicherten Bild dürfen keine Angaben zur Kamera, kein Aufnahmeort und kein Aufnahmedatum stehen.** Konkret prüft der Test die EXIF-Einträge Hersteller und Modell der Kamera, Besitzer und Seriennummern, Objektiv, GPS (Aufnahmeort) sowie Aufnahme- und Digitalisierungsdatum, dazu die Markierung der erfundenen Testbilder (`hasCameraData` in `tests/support/test-images.ts`). Erlaubt sind technische Angaben ohne Bezug zur Aufnahme, so wie der Block, den WebKit auf Apple-Geräten selbst schreibt: Farbraum, Breite und Höhe, bei JPEG dazu ein leerer Photoshop-Block (S4). Ein Block oder eine JPEG-Datei, die der Test nicht lesen kann, gilt vorsichtshalber als „Kameradaten gefunden“.
2. **`/redaktion` selbst bleibt unverändert**: Es entfernt die erlaubten Angaben nicht zusätzlich (Frage 2 der Klärung: mehr Code ohne belegten Nutzen). Beim Bau fallen Kameradaten und Aufnahmeort ohnehin weg (Nr. 2 des Eintrags zu #32).
3. **Die erfundenen Testbilder enthalten echte Angaben zu Kamera, Aufnahmedatum und Aufnahmeort (GPS mit erfundenen Zahlen)**, nicht nur Text. So zeigt der Test, dass er jede dieser Angaben einzeln erkennt (S5, `tests/unit/kameradaten.test.ts`).
4. **Der Beleg vom Mac reicht, ein Test auf einem echten iPhone entfällt** (Frage 1 der Klärung): Das Foto wird im Browser neu gezeichnet, alte Zusatzdaten kommen dabei nicht mit, und das iPhone nutzt dieselbe Technik von Apple wie der Mac. Bei der Klärung nachgeprüft (Mac, WebKit über Playwright): Die Kameradaten des Testbildes waren nach dem Speichern weg, bei JPEG und PNG. Grenze: Der Block von WebKit ist im Unit-Test nach dieser Beschreibung nachgebaut; die Rauchtests auf GitHub laufen unter Linux, wo WebKit keinen solchen Block schreibt.
5. **iPhone-Fotos dürfen ab sofort wieder eingefügt werden** (Frage 3 der Klärung); der vorläufige Umweg aus #71 ist aufgehoben.

## 2026-12-21 Datenschutz: Bearbeitungsbereich seit #43 und Dienste in den USA (#81)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S8 in #81, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. Ergänzt Nr. 3 des Abschnitts „Inhalt“ im Eintrag zu #3: Cloudflare und Resend werden weiter als US-Unternehmen genannt, dazu kommt jetzt die Grundlage der Übermittlung.

1. **Ein Abschnitt „Dienste in den USA“ für die ganze Seite** (Vereinsseite, Anmeldung zur Fahrt, Bingo), direkt vor „Deine Rechte“ (Frage 2 der Klärung). Er nennt Cloudflare, GitHub, Resend und Supabase. Die Grundlage steht nur dort; die übrigen Abschnitte nennen die Dienste weiter als US-Unternehmen, ohne die Grundlage zu wiederholen. Technisch entschieden: der Ort vor „Deine Rechte“, weil der Abschnitt dann nach allen Abschnitten steht, für die er gilt.
2. **Grundlage: EU-US Data Privacy Framework, sonst die Standardvertragsklauseln der EU** (Frage 1). Der Satz bleibt richtig, wenn sich die Eintragung eines Dienstes ändert. Ob die Dienste eingetragen sind, sieht die umsetzende Session nach und schreibt das Ergebnis in den Pull Request.
3. **Der Abschnitt „Bingo“ bleibt unverändert**; ihn ändert #36.
4. Ob die Texte rechtlich reichen, entscheidet weiter Sebastian (Eintrag zu #3, Inhalt Nr. 5).

## 2026-12-23 Vorschauen im eigenen Worker ohne Schlüssel (#77)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S10 in #77, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“, alle Antworten von der KI entschieden (Auftrag Sebastian, 21.12.2026). Anlass: Vorschauen waren Fassungen des Workers `scpp-homepage` mit allen echten Schlüsseln und dem echten Speicher, und alte Vorschauen antworteten dauerhaft (am 13.12.2026 von außen geprüft). **Ersetzt** Nr. 3 des Abschnitts „Technik“ im Eintrag „Vorklärung des Projekts“ (04.12.2026), soweit Vorschauen dort wie bei Bingo im Worker der echten Seite laufen. Nr. 6 des Eintrags zu #23 (Anmelden nur unter `scpisteundprosecco.de`, die Vorschau zeigt den Bearbeitungsbereich bis zur Anmeldung) bleibt sinngemäß gültig; „Anmelden“ meldet in der Vorschau jetzt „noch nicht eingerichtet“.

1. **Vorschauen laufen im eigenen Worker `scpp-homepage-vorschau`** mit eigener Einstellungsdatei (`wrangler.vorschau.jsonc`), ohne Geheimnisse, ohne Speicher „KV“ und ohne eigene Adresse. Grund: Jede Fassung eines Workers übernimmt alle seine Geheimnisse; eine Vorschau ohne Schlüssel geht im selben Worker nicht. Eigene Testschlüssel bei GitHub und Resend wären weitere Konten ohne Nutzen, weil man sich in Vorschauen ohnehin nicht anmelden kann. Folge: In Vorschauen geht keine Mail raus und nichts wird gespeichert; ausprobiert wird mit Tests und auf der echten Seite. Programm und Dateien sind dieselben wie bei der echten Seite (Test in `tests/unit/betrieb.test.ts`).
2. **Die echte Seite hat keine Vorschau-Adressen mehr** (`preview_urls: false` in `wrangler.jsonc`), damit alte Vorschau- und Fassungs-Adressen mit echten Schlüsseln nicht mehr antworten. Nicht gewählt: alte Vorschauen löschen (`wrangler` kennt keinen Befehl dafür) oder ihre Adressen `pr-<nummer>` überschreiben (die Adressen der einzelnen Fassungen stehen im öffentlichen Protokoll des Laufs „Vorschau“ und blieben offen).
3. **„Veröffentlichen“ prüft bei jedem Lauf**, dass die alte Adresse `pr-75` nicht mehr die Seite zeigt, und ist sonst rot. Wirkt das Abschalten nicht, kommt ein Fehler-Issue, in dem der Tausch der Schlüssel geklärt wird (Punkt 4 der Lösung in #77).
4. **Alte Vorschauen im neuen Worker bleiben**, bis Cloudflare sie verwirft; ohne Schlüssel ist das unbedenklich.

## 2026-12-29 Neuere Fassung von `css-select` erzwungen (#102)

Geklärt am 23.12.2026 (Protokoll in #102). Anlass: Die Paketprüfung (`npm audit`, `CONTRIBUTING.md` Abschnitt 5) meldet hohe Lücken in `domutils` bis einschließlich 4.0.2. Das Paket kommt über Astro → `svgo` → `css-select` mit; `svgo` 4.1.0 verlangt `css-select` ^6, und das verlangt `domutils` ^3. Ergänzt den Eintrag zu #53; der bleibt gültig.

1. **`package.json` legt unter `overrides` zusätzlich `css-select` auf ^7.0.0 fest**; `package-lock.json` zieht nach. `css-select` 7 verlangt selbst `domutils` ab 4.0.2 und bringt damit das behobene 4.1.2 samt passendem `domhandler` 6 mit. Nicht gewählt: nur `domutils` auf ^4 erzwingen (`css-select` 6 ist dafür nicht gebaut, zwei Fassungen von `domhandler` lägen nebeneinander), auf eine neue Fassung von `svgo` oder Astro warten (hätte jeden Pull Request mit Code bis dahin aufgehalten), `npm audit fix --force` (hätte Astro auf 5.x zurückgestuft) und die Meldungen von der Paketprüfung ausnehmen (hätte die Regel in `CONTRIBUTING.md` Abschnitt 5 geändert). Astro, `svgo` und andere Pakete bleiben, wie sie sind.
2. **Risiko gering:** `svgo` 4.1.0 ist offiziell nur mit `css-select` 6 angegeben, läuft beim Bau unserer Seite aber gar nicht (Eintrag zu #53, Nr. 2). Die mit `css-select` 7.0.0 gebaute Seite ist Datei für Datei gleich der mit 6.0.0 gebauten (geprüft am 29.12.2026).
3. **Der Eintrag unter `overrides` kann wegfallen, sobald `svgo` selbst `css-select` ab 7 verlangt** (zu sehen mit `npm ls css-select` ohne den Eintrag). Eine eigene Überwachung dafür gibt es nicht; wer Astro oder `svgo` aktualisiert, prüft es dabei.

## 2026-12-29 Bestätigungslink: „Danke“ nur nach angenommener Mail (#88)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S6 in #88, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 3 des Eintrags zu #34** (06.12.2026): Resend verschickt dieselbe Mail weiter nur einmal je Kennzeichen (S14). Neu ist, was gilt, wenn Resend wegen des Kennzeichens mit 409 antwortet; bisher zählte das immer als Erfolg, und eine Anmeldung konnte verloren gehen.

1. **„Danke“ und das Merken des Links gibt es nur, wenn Resend die Mail angenommen hat.** Meldet Resend, dass ein Auftrag mit demselben Kennzeichen noch läuft (`concurrent_idempotent_requests`), fragt das Programm nach Pausen von 0,5, 1, 1,5 und 2 Sekunden unverändert erneut, zuletzt etwa 5 Sekunden nach der ersten Anfrage, auch wenn Resend langsam antwortet. Ist es dann noch nicht entschieden, kommt „Das hat nicht geklappt …“, und der Link bleibt nutzbar (Frage 2 der Klärung). Jede andere Antwort 409 gilt sofort als Fehler.
2. **Sebastians Mail nennt die Zeit, zu der das Formular abgeschickt wurde**, statt der Klickzeit (Frage 3 der Klärung). So ist der Inhalt bei jedem Klick gleich, wie es Resend für dasselbe Kennzeichen verlangt. Die Zeit ergibt sich aus dem Ende der Gültigkeit im Link (24 Stunden davor); der Aufbau des Links bleibt, schon verschickte Links gelten weiter. Wer `LINK_LIFETIME_MS` ändert, verschiebt für schon verschickte Links die genannte Zeit.
3. **Grenze:** Ob Resend nach einem gescheiterten Auftrag dasselbe Kennzeichen wieder annimmt, sagt seine Doku nicht. Lehnt es ab, sieht die Person „Das hat nicht geklappt …“ mit der Kontaktadresse, nie ein falsches „Danke“.

## 2026-12-29 Anmeldung zur Fahrt: kein Missbrauch für Mails an Fremde (#79)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S10 in #79, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 3 des Eintrags zu #34** (06.12.2026): Die Grenze von 5 Anmeldungen je Verbindung und Stunde bleibt; dazu kommt eine Obergrenze für alle.

1. **Die Mail an die Person, die sich anmeldet, enthält keinen eingegebenen Text.** Sie beginnt mit „Hallo,“ statt mit dem Vornamen (Frage 1 der Klärung), weil sie an eine ungeprüfte Adresse geht und sich der Vorname für Werbung nutzen ließ. Nicht gewählt: den Vornamen kürzen oder filtern (kurze Werbesätze kämen durch, echte Namen würden verstümmelt). Sebastians Mail nach dem Klick nennt den Vornamen weiter. Aus demselben Grund gilt eine Mail-Adresse mit `< > " ( ) , ; :` als ungültig: Sonst ließe sich vor die Adresse ein Name mit Werbung schreiben („Text<carla@example.org>“; unabhängige Prüfung, Befund 1).
2. **Höchstens 30 Anmeldungen pro Stunde für alle zusammen** (Frage 2 der Klärung), danach kommt die Seite `/anmeldung/zu-viele`. Gezählt wird nur, was eine Mail auslösen soll; was an einer der beiden Grenzen scheitert, zählt bei keiner. Nicht gewählt: 50 pro Tag (Anmeldung wäre bis zum nächsten Tag zu), keine Obergrenze.
3. **Gespeichert wird dafür ein gemeinsamer Eintrag mit Zeitpunkten im Speicher „KV“**, ohne Personendaten, der spätestens eine Stunde nach der letzten Anmeldung verfällt. Die Datenschutzerklärung stimmt weiter und bleibt unverändert.
4. **Lässt sich eine Anmeldung nicht mitzählen, geht keine Mail raus.** Cloudflare nimmt je Eintrag nur einen Schreibvorgang pro Sekunde an; melden sich mehrere in derselben Sekunde an, versucht es das Programm bis zu dreimal noch einmal, jeweils nach gut ein bis zwei Sekunden. Klappt auch das nicht, kommt „Das hat nicht geklappt …“. Ungezählt zu verschicken hätte die Obergrenze bei massenhaft gleichzeitigen Anfragen ausgehebelt.
5. **Grenze:** KV zählt bei vielen gleichzeitigen Anfragen nicht ganz genau; ein paar Mails über 30 sind hingenommen. Während eines Angriffs kommen auch echte Leute nicht durch, bis wieder Platz ist. Dauert er viele Stunden, kann das kostenlose Tageskontingent des Speichers (`docs/betrieb.md`) aufgebraucht sein; dann kommt bis zum nächsten Tag „Das hat nicht geklappt …“, und es gehen keine Mails raus.

## 2026-12-29 Anmeldung zur Fahrt: Bestätigen erst mit dem Knopf (#78)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S12 in #78, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ändert Nr. 2 und Nr. 5 des Eintrags zu #34** (06.12.2026): Der Klick auf den Link in der Mail meldet nicht mehr an. Die Einträge zu #88 und #79 (29.12.2026) gelten weiter; was dort „Klick“ heißt, ist jetzt der Tipp auf den Knopf.

1. **Der Link aus der Mail öffnet nur eine Seite mit dem Knopf „Anmeldung bestätigen“; erst der Knopf schickt die Anmeldung an Sebastian.** Grund: Mail-Prüfprogramme und Virenscanner öffnen Links von selbst und lösten so Anmeldungen im Namen anderer aus. Das Öffnen verschickt nichts und merkt sich nichts. Grenze: Ein Programm, das auf der Seite auch Knöpfe drückt, hält das nicht auf.
2. **Die Seite nennt nur den Namen der Fahrt**, keine persönlichen Angaben, damit niemand über einen fremden Link Daten sieht (Frage 2 der Klärung).
3. **Den Knopf gibt es nur, wenn er etwas bewirkt:** Ist der Link abgelaufen, verändert oder schon bestätigt, kommt gleich `/anmeldung/abgelaufen` bzw. `/anmeldung/danke` (Frage 3 der Klärung).
4. **Technik:** `/anmeldung/bestaetigen` ist eine gebaute Seite, in die das Programm bei Cloudflare Text und Knopf einsetzt, wie beim Formular unter `/anmeldung`. Der Knopf ist ein gewöhnliches Formular ohne JavaScript und schickt den Link in einem verdeckten Feld an dieselbe Adresse. Nicht zwischengespeichert, nicht in Suchmaschinen.
5. **Grenze:** Wer den Link unmittelbar nach dem Bestätigen noch einmal öffnet, könnte kurz wieder den Knopf statt „Danke“ sehen, falls der Speicher „KV“ den neuen Eintrag noch nicht überall zeigt (Vermutung der unabhängigen Prüfung, nicht nachgestellt). Ein weiterer Tipp führt zu „Danke“ und schickt keine zweite Mail (Kennzeichen bei Resend, Eintrag zu #88).

## 2026-12-29 Datenschutz: letzter Besuch und Bestätigungen in Bingo (#106)

Geklärt mit `grill-me` am 29.12.2026; Protokoll und Szenarien in #106, jeweils mit einem Kommentar „Ergänzung“, der die älteren Fassungen teilweise ersetzt. Anlass: `sebivtt/bingo#8`. Ergänzt den Abschnitt „Bingo“ der Datenschutzerklärung; der Wortlaut steht nur in `src/pages/datenschutz.astro`.

1. **Der Zeitpunkt des letzten Besuchs hat einen eigenen Punkt mit der Grundlage „berechtigtes Interesse“** (Art. 6 Abs. 1 lit. f DSGVO). Nicht gewählt: „nötig zum Mitspielen“ (lit. b), weil Mitspielen auch ohne diese Anzeige ginge.
2. **Bei Bestätigungen steht genau, wer was sieht**, weil Bingo nicht allen Mitspielern alles zeigt. Nicht gewählt: die kurze Fassung „sehen nur die Beteiligten“. Dazu steht, dass Zeuge und Ablehnungsgrund freiwillig sind, weil der Punkt sonst mit „Ohne diese Angaben kannst du nicht mitspielen“ etwas Falsches nahelegte (unabhängige Prüfung, Befund 1; von Sebastian am 29.12.2026 entschieden).
3. **Was nach Austritt, Entfernen oder Löschen des Kontos bleibt, steht vollständig da**, auch der Ablehnungsgrund ohne Namen. Die Regel selbst ist in `sebivtt/bingo` entschieden (dort `docs/entscheidungen.md`, Eintrag zu #8).
4. **Eigener Pull Request, getrennt von der Sicherung (#107)**, damit die Angaben nicht auf die dort offene Frage warten.

## 2026-12-29 Veröffentlichen: Rot, wenn der neueste Stand unklar ist (#90)

Geklärt am 21.12.2026 (Kurzform); Protokoll und Szenarien S1–S7 in #90, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 4 des Eintrags zu #66** (13.12.2026, „Gegen Wettläufe“); der Rest gilt weiter.

1. **Übersprungen wird nur, wenn GitHub sicher einen anderen Stand von `main` nennt.** Bisher zählte auch eine gescheiterte Abfrage als „main ist weiter“: Der Lauf war grün, nichts ging online, und niemand bekam eine Mail.
2. **Bis zu drei Versuche, dann rot** (Frage 2 der Klärung): Scheitert die Abfrage oder ist die Antwort keine vollständige Kennung, fragt der Lauf nach 10 Sekunden erneut. Nach dem dritten Versuch endet er rot, veröffentlicht nichts, und GitHub schickt die übliche Mail. Grund: Kurze Störungen sollen keine Mail auslösen, eine fehlende Veröffentlichung aber auffallen.
3. **Nicht gewählt:** ein automatischer neuer Start des ganzen Laufs. Was bei Rot zu tun ist, steht in `docs/betrieb.md`, „Wenn etwas schiefgeht“.

## 2026-12-29 `/redaktion`: Während des Speicherns ist alles gesperrt (#87)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S6 in #87, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. Anlass: Nach dem Speichern ersetzt der gespeicherte Stand alle Felder; was währenddessen geschrieben wurde, war ohne Hinweis weg.

1. **Solange „Speichere …“ steht, sind alle Felder und Knöpfe ausgegraut, auch „Abmelden“** (Fragen 1 und 2). Nicht gewählt: Weiterschreiben erlauben und danach zusammenführen; das wäre aufwendig und fehleranfällig. Die Meldung bleibt „Speichere …“, ohne Zusatz.
2. **Danach ist alles wieder frei, auch nach einem Fehler und nach dem Hinweis, dass inzwischen jemand anderes gespeichert hat;** in diesen beiden Fällen stehen die Eingaben noch da. „Es gibt nichts zu speichern.“ sperrt nichts.
3. **Technisch:** Gesperrt wird ein unsichtbarer Rahmen um den ganzen Bearbeitungsbereich statt jedes Feld einzeln. So ist auch jedes künftige Feld gesperrt, und ausgegraut bleibt danach nur, was es vorher schon war (etwa „Nach oben“ beim ersten Abschnitt).

## 2026-12-29 Offener Vorschlag: Nur ersetzen, was sich widerspricht (#89)

Geklärt mit `grill-me` am 21.12.2026; Protokoll und Szenarien S1–S9 in #89, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 2 und 3 des Eintrags zu #42** (12.12.2026); der Rest gilt weiter. Anlass: Widersprach sich eine Angabe eines Abschnitts, galt der ganze Abschnitt von der Seite, und etwa eine Verschiebung aus dem Vorschlag ging mit verloren.

1. **Bei Abschnitten zählen Überschrift, Reihenfolge und Text einzeln** (Frage 1): Von der Seite kommt nur, was beide verschieden geändert haben; alle übrigen Änderungen des Vorschlags bleiben.
2. **Die Anmeldung bleibt bewusst ein Ganzes** (Frage 2): Widerspricht sich eine Angabe, kommen alle von der Seite. Die Angaben hängen zusammen; eine Mischung könnte eine Fahrt mit falschem Anmeldeschluss öffnen.
3. **Der Hinweis nennt, was ersetzt wurde, und sagt, wenn übrige Änderungen geblieben sind** (Frage 3). Zum Kopieren steht nur das Ersetzte da; wurde nur die Reihenfolge ersetzt, gibt es kein Kopierfeld. Im Hinweis steht die Überschrift, die danach im Bearbeitungsbereich steht. Der Wortlaut steht im Text von #89, Nr. 3, und in `src/lib/redaktion/proposal-notices.ts`.
4. **Beim bisherigen Wortlaut („die Fassung von der Seite“) bleibt es, wo sich nichts einzeln vergleichen lässt** (technisch entschieden): bei der Anmeldung, bei gelöschten Abschnitten, wenn beide Seiten einen Abschnitt unter demselben Dateinamen neu angelegt haben, und bei beschädigten Dateien.

## 2026-12-29 Echtes Vereinslogo (#17)

Geklärt mit `grill-me` am 29.12.2026; Protokoll und Szenarien S1–S9 in #17, Kommentare „Protokoll der Klärung (29.12.2026)“ und „Szenarien (29.12.2026)“. **Ersetzt Nr. 3 des Eintrags „Erscheinungsbild (#4)“** (04.12.2026) und aus dessen Nr. 2 die Schrift Pinyon Script: Sie wurde nur in der alten Zeichnung gebraucht und ist samt Paket entfernt.

1. **Das Logo ist eine Bilddatei** (`src/assets/logo.svg`, ohne „ESTD 2026“), hell dunkelblau, dunkel creme. Alle anderen Farben der Seite bleiben. Sebastian hat der Veröffentlichung der Datei im öffentlichen Repo zugestimmt.
2. **Die Datei dient als Schablone, die Farbe kommt aus `src/styles/theme.css`** (CSS `mask`). Nicht gewählt: das Logo direkt in jede Seite schreiben (rund 20 KB mehr je Seitenaufruf, statt einmal geladen und gemerkt) und zwei fertig gefärbte Bilder (Farbwerte an weiteren Stellen). Folge: Bis die Datei geladen ist, bleibt der freigehaltene Platz leer.
3. **Verkleinert wurde nur durch Runden der Koordinaten auf eine Nachkommastelle** (gepackt 43 KB → knapp 20 KB); im Bildvergleich bei doppelter Größe ohne messbaren Unterschied. Ganze Zahlen wären noch kleiner, machen die Kanten aber sichtbar stufig. Leicht wellige Kanten bei starker Vergrößerung stammen aus der Vorlage, die aus einem PNG berechnet ist; ein Original aus Canva kann die Datei später ersetzen.
4. **Das Symbol im Browser-Tab ist ein eigens vereinfachter Berg** (`public/favicon.svg`) ohne Fläche dahinter. Es trägt seine zwei Farben als feste Werte; ein Test vergleicht sie mit `src/styles/theme.css`. Nicht jeder Browser schaltet die Farbe um; das ist hingenommen (S9).
5. **Beim Drucken steht statt des Logos der Vereinsname** (Sebastian, 29.12.2026, nach Befund 1 der unabhängigen Prüfung). Safari druckt Schablonen als vollen blauen Kasten. Nicht gewählt: das Logo als Bild erst beim Drucken laden (fehlte in Safari bei einem von zwei Versuchen) oder schon mit der Seite (Safari lädt es dann doppelt, 39 statt 20 KB). Ein `<img>` im HTML scheidet aus, weil Safari damit nichts anzeigt, bis das Logo da ist.

## 2026-12-30 Datenschutz: gelöschtes Konto eines Erstellers in Bingo (#111)

Geklärt mit `grill-me` am 30.12.2026 (Kurzform); Protokoll und Szenarien in #111, Kommentare „Protokoll der Klärung (30.12.2026)“ und „Szenarien (30.12.2026)“. Anlass: Die Erklärung sagte, Spielstände blieben, bis man selbst um Löschung bittet; mit dem Konto eines Erstellers verschwinden in Bingo aber auch seine Spiele samt den Spielständen aller Mitspieler. Der Wortlaut steht nur in `src/pages/datenschutz.astro`.

1. **Die Ausnahme steht direkt hinter dem Satz, den sie einschränkt,** und nennt laufende wie beendete Spiele. Nicht gewählt: eine kürzere Fassung ohne diesen Zusatz.
2. **Auch Fotos und Videos der Mitspieler werden mit gelöscht,** weil ohne das Spiel niemand mehr an sie herankommt. Gebaut sind sie noch nicht; die Vorgabe steht als Kommentar in `sebivtt/bingo#9` und `sebivtt/bingo#10`.
3. **Beschrieben ist, wie Bingo heute löscht.** Ob es Spiele künftig behält, klären `sebivtt/bingo#27` und `sebivtt/bingo#45`; ändert sich das, kommt vorher ein Issue hierher.
4. **Eigener Pull Request vor #107,** weil die Lücke schon heute besteht und #107 noch auf `sebivtt/bingo#23` wartet.

## 2026-12-30 Abschnitte: „leer“ heißt „nach dem Bau nichts zu sehen“ (#92)

Geklärt am 21.12.2026 (Kurzform); Protokoll und Szenarien S1–S11 in #92, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 3 des Eintrags „Bearbeitungsbereich für die Startseite (#9)“** (05.12.2026); der Rest gilt weiter. Anlass: Ein Abschnitt, dessen Text nur aus einer Trennlinie bestand, ging mit leerer Fläche online.

1. **Der Bau bricht ab, wenn von einem Abschnitt weder Text noch Bild zu sehen wäre.** Maßgeblich ist das fertige HTML, nicht der Rohtext; so sind auch fremde Bilder ohne Beschreibung und Links ohne Linktext abgedeckt. Die Meldung ist dieselbe wie bei leerem Text.
2. **`/redaktion` fängt beim Speichern nur den Fall „nur Trennlinien“ ab,** mit der vorhandenen Markierung. Nicht gewählt: den ganzen Text schon im Browser übersetzen; das wäre für sehr seltene Fälle zu aufwendig, und der Bau fängt sie.
3. **`/redaktion` schreibt die Zeilen `title:` und `position:` nur neu, wenn sich der Wert geändert hat;** ein Kommentar dahinter bleibt immer erhalten.

## 2026-12-30 `/redaktion`: Gleichzeitiges erstes Speichern (#80)

Geklärt am 21.12.2026; Protokoll und Szenarien S1–S7 in #80, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 2 des Eintrags „Bearbeitungsbereich selbst gebaut (#23)“** (05.12.2026) und gilt auch für das neue Speichern nach Nr. 2 des Eintrags zu #29; der Rest beider Einträge gilt weiter. Anlass: Speicherten zwei fast gleichzeitig, während kein Vorschlag offen war, entstanden zwei Vorschläge, und `/redaktion` zeigte nur den neueren.

1. **Es bleibt nur der Vorschlag, der zuerst bei GitHub angelegt wurde** (kleinste Nummer). Wer zu spät kommt, bekommt den bekannten Hinweis (S15 aus #9), auch bei verschiedenen Abschnitten; seine Eingaben bleiben stehen. Nicht gewählt: seine Änderung in den anderen Vorschlag aufnehmen; sie käme auf einen Stand, den er nie gesehen hat.
2. **Nachgesehen wird erst nach dem Anlegen.** Gibt es dann einen älteren offenen Vorschlag, schließt das Programm den eigenen, erklärt das dort in einem Kommentar und löscht den Zweig. Nicht gewählt: noch einmal vor dem Anlegen nachsehen (die Lücke bliebe) oder ein fester Zweigname (ein übrig gebliebener Zweig würde jedes weitere Speichern blockieren).
3. **Grenze:** Scheitert das Schließen, kommt „Speichern hat nicht geklappt. …“, und beide Vorschläge bleiben offen. Scheitern nur der Kommentar oder das Löschen des Zweigs, bleibt es beim Hinweis, weil der Vorschlag schon zu ist. Antwortet GitHub auf das Nachsehen auch beim zweiten Versuch nicht, kommt „Gespeichert“, denn der eigene Vorschlag ist angelegt; nur wenn genau dann auch jemand anderes gespeichert hat, bleiben zwei offen, ohne Hinweis (unabhängige Prüfung, Befund 1).

## 2026-12-30 `/redaktion`: Versteckte Dateien sind keine Abschnitte (#84)

Geklärt am 21.12.2026; Protokoll und Szenario V1 in #84, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 1 des Eintrags zur automatischen Übernahme (#24)**; der Rest gilt weiter. Anlass: Welche Datei ein Abschnitt ist, stand beim Laden und beim Speichern in zwei verschiedenen Fassungen.

1. **Beim Laden, Speichern, Zusammenführen und automatischen Übernehmen gilt dieselbe Regel** (`isSectionPath`, jetzt in `src/lib/redaktion/editor.ts` statt in `github.ts`). Eine Datei, deren Name mit einem Punkt beginnt, zeigt `/redaktion` deshalb nicht mehr an. Auf der Startseite fehlte sie schon immer, und speichern ließ sie sich nie.

## 2026-12-30 Zweigschutz verlangt alle Prüfungen über einen Sammeljob (#85)

Geklärt am 21.12.2026; Protokoll und Szenarien S1–S7 in #85, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt Nr. 2 des Eintrags zur automatischen Übernahme (#24)** (Zweigschutz mit Prüfung `pruefen`) **und Nr. 3 des Eintrags zu #41** (Job „inhalte-frei“); der Rest gilt weiter. Anlass: `CONTRIBUTING.md` versprach, dass nur ganz grüne Pull Requests übernommen werden; der Zweigschutz verlangte aber nur `pruefen`, ein roter Lauf „Inhalte frei änderbar“ hielt nichts auf.

1. **Ein Sammeljob `alle-pruefungen`** in `.github/workflows/pruefungen.yml` ist nur grün, wenn jeder andere Job dort grün oder übersprungen ist. Der Zweigschutz verlangt ihn zusätzlich zu `pruefen`; Sebastian trägt ihn ein (`docs/betrieb.md`, Schritt B5). Nicht gewählt: die Läufe S1–S6 einzeln verlangen. Werden sie übersprungen, meldet GitHub sie nicht unter ihren Namen (nachgesehen am 30.12.2026 an einem Lauf von „Veröffentlichen“), und jeder Vorschlag aus `/redaktion` bliebe hängen.
2. **Er läuft immer, auch nach einem Abbruch** (`always()`): Laut Doku von GitHub gilt ein übersprungener Job als bestanden; ein abgebrochener Lauf ließe sich sonst übernehmen.
3. **„Vorschau“ wird nicht verlangt.** Sie stellt die Seite nur bei Cloudflare bereit; eine Störung dort soll Vorschläge aus `/redaktion` nicht aufhalten. Dass sie grün ist, gilt nach Ablauf (`CLAUDE.md`, „Ablauf je Aufgabe“ Nr. 7).

## 2026-12-30 Sperren für die KI: alle Einstellungen eines Repos und alle `.env`-Dateien (#86)

Geklärt am 21.12.2026; Protokoll und Szenarien V1–V6, E1–E5 und G1–G4 in #86, Kommentare „Protokoll der Klärung (21.12.2026)“ und „Szenarien (21.12.2026)“. **Ergänzt den Eintrag vom 04.12.2026** (Sperren wie in `sebivtt/bingo`); der Rest gilt weiter. Anlass: Die Sperre ließ zu, dass die KI Variablen, Geheimnisse und Mitwirkende ändert, und wies eine harmlose Abfrage ab.

1. **Gesperrt ist das Ändern jeder Einstellung eines Repos,** egal welches Repo und auf welchem Weg (`gh`-Befehl oder `gh api`): Variablen, Geheimnisse, Umgebungen, Mitwirkende, Einladungen, Abläufe ein- und ausschalten, Webhooks, Zugangsschlüssel, Pages, dazu wie bisher das Repo selbst und seine Schutzregeln. Aus demselben Grund stehen auch Einstellungen in der Liste, die #86 nicht einzeln nennt, z. B. das Repo an jemanden übertragen oder Sicherheitswarnungen abschalten. Die vollständige Liste steht nur in `.claude/hooks/sperren.py` (`SETTINGS`, für eigene `gh`-Befehle `SETTINGS_COMMANDS` und `REPO_SUBCOMMANDS`).
2. **Erlaubt bleiben Lesen und das Starten von Abläufen.** Ob ein Befehl nur liest, richtet sich danach, was `gh` tatsächlich tut, nicht nur nach einer ausdrücklich angegebenen Methode. Ein gestarteter Ablauf tut nur, was er sonst auch tut.
3. **Geschützt sind `.env` und alle Dateien, deren Name mit `.env.` beginnt,** außer der Vorlage `.env.example`; das entspricht `.gitignore`. Nachsehen, ob sie da sind, sie aus der Vorlage anlegen und sie nur erwähnen geht weiter.
4. **Tests je Szenario** (`tests/hooks/test_sperren.py`) laufen bei jedem Pull Request in `pruefen`, nur mit dem, was Python mitbringt, wie die Sperre selbst.
5. **Grenze:** Die Sperre schützt vor Versehen, nicht vor absichtlichem Verschleiern (Skript, Variable).

## 2026-12-30 Datenschutz: nächtliche Sicherung von Bingo (#107)

Geklärt mit `grill-me` am 29.12.2026, für den neuen Weg der Sicherung am 30.12.2026; Protokolle und Szenarien in #107, es gelten die Kommentare „Szenarien (30.12.2026)“ und „Protokoll der Klärung (30.12.2026), neuer Weg der Sicherung“, das Protokoll vom 29.12.2026 weiter, soweit das neue nichts anderes sagt. Anlass: `sebivtt/bingo#23`. Der Wortlaut steht nur in `src/pages/datenschutz.astro`.

1. **Die Sicherung hat einen eigenen Punkt im Abschnitt „Bingo“ und nennt den ganzen Weg:** Sie entsteht bei Supabase in Frankfurt und liegt danach bei Cloudflare in der EU. Nicht gewählt: nur der Speicherort.
2. **Grundlage ist das „berechtigte Interesse“** (Art. 6 Abs. 1 lit. f DSGVO). Nicht gewählt: „nötig zum Mitspielen“ (lit. b), weil Mitspielen auch ohne Sicherung ginge.
3. **Unter „Dienste in den USA“ steht die Sicherung bei Cloudflare,** obwohl sie in der EU liegt, damit die Aufzählung vollständig ist. Bei GitHub steht sie nicht: GitHub fragt nur Zeitpunkt und Zustand der letzten Sicherung ab und erfährt nichts über Mitspieler.
4. **Der Text geht online, bevor die Sicherung mit echten Daten läuft.** Klappt der Weg über Supabase beim Bau doch nicht, wird der Text vorher neu geklärt.

## 2026-12-30 Sperren für die KI: nachsehen nur ohne `ls` und `stat` (#122)

Geklärt am 30.12.2026; Protokoll und Szenarien S1–S4 in #122, Kommentare „Protokoll der Klärung (30.12.2026)“ und „Szenarien (30.12.2026)“. **Ergänzt Nr. 3 des Eintrags zu #86** (Nachsehen, ob eine `.env`-Datei da ist, geht weiter); der Rest gilt weiter. Anlass: Der Hinweis der Sperre empfahl `ls` und `stat`, Claude Code weist beide auf geschützte Dateien aber wegen der Leseregeln in `.claude/settings.json` ab.

1. **Nachsehen bleibt erlaubt, aber nicht mit `ls` und `stat`.** Die Sperre weist beide auf geschützte Dateien selbst ab und nennt dabei die Wege, die gehen; welche das sind, steht nur in `.claude/hooks/sperren.py` (`ENV`). Nicht gewählt: nur den Hinweis ändern; `ls` und `stat` würden dann weiter ohne Hilfe abgewiesen, und die Tests könnten das nicht zeigen.
2. **Die Leseregeln bleiben, wie sie sind.** Der Schutz vor dem Lesen ist unverändert.

## 2026-12-30 `/redaktion`: Welcher Knopf gefüllt ist (#100)

Geklärt am 30.12.2026; Protokoll in #100, Kommentar „Protokoll der Klärung (30.12.2026)“. Anlass: In der Beschreibung des Erscheinungsbilds fehlte der zweite, durchsichtige Knopf.

1. **Für die Knöpfe in `/redaktion` gilt eine feste Regel, welcher gefüllt und welcher durchsichtig ist.** Der Wortlaut steht nur in `docs/erscheinungsbild.md`, „Knöpfe und Formulare“. Grund: Neue Knöpfe lassen sich damit einheitlich einordnen. Nicht gewählt: den zweiten Knopf nur beschreiben. Am Aussehen ändert sich nichts.

## 2026-12-30 Kennungen im HTML sind Namen im Code (#94)

Geklärt am 30.12.2026 (Kurzform); Protokoll in #94, Kommentar „Protokoll der Klärung (30.12.2026)“. **Ergänzt den Eintrag zu #47** (Sprachregel aus `CONTRIBUTING.md`, Abschnitt 1); der Rest gilt weiter. Anlass: Die unsichtbaren Kennungen (`id`) der Felder in `/redaktion` waren deutsch, und dass sie zu den Namen im Code zählen, stand nur im Protokoll von #84.

1. **Auch Kennungen von Elementen im HTML sind englisch.** Der Wortlaut der Regel samt Ausnahme steht nur in `CONTRIBUTING.md`, Abschnitt 1. Für Pflegende und Besucher ändert sich nichts.

## 2026-12-30 Vorschau geteilter Links (#127)

Geklärt am 30.12.2026; Protokoll und Szenarien S1–S7 in #127, Kommentare „Protokoll der Klärung (30.12.2026)“ und „Szenarien (30.12.2026)“. Bild, Beschreibung und Aufbau beschreibt `docs/erscheinungsbild.md`, „Vorschau geteilter Links“.

1. **Das Vorschaubild ist das Logo auf Sand, immer hell.** WhatsApp kennt nur ein Bild je Link. Nicht gewählt: Bergfoto, Bergfoto mit Logo.
2. **Alle öffentlichen Seiten zeigen dasselbe Bild und dieselbe Beschreibung, jede mit ihrem eigenen Titel.** Nicht gewählt: eigene Beschreibungen je Seite.
3. **Beides steht fest auf der Seite, nicht in `/redaktion`.** Geändert wird es über ein Issue.
4. **Die Angaben sind nur für Link-Vorschauen** (Open Graph, `og:…`, das Format, das WhatsApp und ähnliche Programme lesen). Eine eigene Beschreibung für Suchmaschinen kommt nicht dazu, weil sie nicht Teil der Klärung war (technische Entscheidung der KI).
5. **Das Bild ist eine fertige Datei und wird nicht bei jedem Bau erzeugt** (technische Entscheidung der KI): Logo und Farben ändern sich fast nie, und ein Test meldet, wenn das Bild nicht mehr dazu passt.

## 2026-12-30 Link „Zur Startseite“ (#128)

Geklärt am 30.12.2026; Protokoll und Szenarien S1–S7 in #128, Kommentare „Protokoll der Klärung (30.12.2026)“ und „Szenarien (30.12.2026)“. Anlass: Von diesen Seiten führte nur das kleine Logo zurück, und dass man es antippen kann, sieht man nicht.

1. **Den Link haben** `/anmeldung` bei geschlossener Anmeldung (auch nach dem Anmeldeschluss von selbst), alle Meldungen unter `/anmeldung/…`, `/impressum`, `/datenschutz` und wie bisher die Fehlerseite.
2. **Das offene Formular und die Seite mit „Anmeldung bestätigen“ haben ihn bewusst nicht:** Er würde wegführen, Eingaben gingen verloren oder die Bestätigung bliebe aus.

## 2026-12-30 Knopf zum Pisten-Bingo (#129)

Geklärt am 30.12.2026; Protokoll und Szenarien S1–S6 in #129, Kommentare „Protokoll der Klärung (30.12.2026)“ und „Szenarien (30.12.2026)“. Anlass: Der Weg zu Bingo war nur ein kleiner Textlink am Seitenende, den man in `/redaktion` auch löschen konnte.

1. **Die Seite setzt den Knopf „Zum Pisten-Bingo“ fest unter den Text des Abschnitts.** In `/redaktion` lässt er sich weder entfernen noch ändern, nur über ein Issue. Nicht gewählt: ein Knopf in jedem Abschnitt; zu viele Knöpfe schwächen die wichtigen.
2. **Er ist gefüllt wie „Jetzt anmelden“, auch wenn beide auf der Startseite stehen.** Nicht gewählt: nur mit Rand oder wechselnd.

## 2026-12-30 Spruch auf der Startseite (#130)

Geklärt am 30.12.2026; Protokoll und Szenarien S1–S6 in #130, Kommentare „Protokoll der Klärung (30.12.2026)“ und „Szenarien (30.12.2026)“. Anlass: Das Logo enthält den Clubnamen, und direkt darunter stand er als Überschrift noch einmal.

1. **Unter dem Logo steht „Erst die Piste. Dann der Prosecco.“ statt des Clubnamens.** Nicht gewählt: „Mit oder ohne Prosecco.“ (steht fast wörtlich in „Über uns“) und gar kein Spruch.
2. **Er steht über dem ersten Abschnitt, nicht im Kopf in Sand.** So bleibt er lesbar, auch wenn in den Kopf ein Bergfoto kommt (#131).
3. **Er steht fest auf der Seite, nicht in `/redaktion`.** Geändert wird er über ein Issue.
4. **Hauptüberschrift der Startseite ist das Logo mit dem Clubnamen;** der Spruch ist normaler Text.

## 2026-12-31 Datenschutz: ohne Netz, Mitteilungen, Erinnerungsmails, Kopieren und Zurückspielen in Bingo (#136 bis #140)

Geklärt am 31.12.2026 (Kurzform); Szenarien je Issue im Kommentar „Szenarien (31.12.2026)“, Protokoll in #137. Anlass: `sebivtt/bingo#41`, `#117`, `#118`, `#115`, `#13` und `#116`. Der Wortlaut steht nur in `src/pages/datenschutz.astro`.

1. **Für Apple steht unter „Dienste in den USA“ ein eigener Satz zur Grundlage** (#137). **Ergänzt Nr. 1 und 2 des Eintrags zu #81** (21.12.2026): Mit Apple gibt es keinen Vertrag, deshalb passt „die er mit seinen Kunden vereinbart“ nicht, und eine Kopie der Klauseln gibt nur Apple selbst. Offen und Sebastian bekannt: Apples Angabe ist nur über die Websuche gelesen, und nicht belegt ist, dass sie den Weg von Bingo zu Apple abdeckt (#137, Kommentar „Grundlage für Apple (31.12.2026)“). Nicht gewählt: eine ausdrückliche Einwilligung in die Übermittlung (Änderung an der App) oder den Punkt vorerst weglassen.
2. **Grundlage für Mitteilungen ist die Einwilligung** (Art. 6 Abs. 1 lit. a DSGVO), weil man sie selbst einschaltet und jederzeit zurücknehmen kann.
3. **Ein gemeinsamer Pull Request für alle fünf Issues,** einmalige Ausnahme von Sebastian (31.12.2026), weil alle denselben Abschnitt ändern.
4. **Die Texte gehen online, bevor Bingo das Beschriebene mit echten Daten tut,** wie bei der Sicherung (Eintrag zu #107, Nr. 4).

## 2026-12-31 Neuere Fassung von `ws` erzwungen (#141)

Anlass: Die Paketprüfung (`npm audit`, `CONTRIBUTING.md` Abschnitt 5) meldet hohe Lücken in `ws` 8.0.0 bis 8.23.3 (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525). Das Paket kommt über `wrangler` → `miniflare` mit, das genau 8.23.1 verlangt. Gleicher Weg wie in den Einträgen zu #53 und #102; beide bleiben gültig.

1. **`package.json` legt unter `overrides` zusätzlich `ws` auf ^8.23.4 fest,** die behobene Fassung. Nicht gewählt: auf eine neue Fassung von `wrangler` warten (auch das neueste `miniflare` verlangt am 31.12.2026 noch 8.23.1, bis dahin bliebe jeder Pull Request mit Code rot) und `npm audit fix --force` (stuft `wrangler` auf 3.107.3 zurück). Die Regel zur Paketprüfung bleibt unverändert.
2. **Risiko gering:** `ws` gehört zum lokalen Nachstellen von Cloudflare in `wrangler` und nicht zur gebauten Seite; sie ist Datei für Datei gleich (geprüft am 31.12.2026).
3. **Der Eintrag unter `overrides` kann wegfallen, sobald `miniflare` selbst `ws` ab 8.23.4 verlangt** (zu sehen mit `npm ls ws` ohne den Eintrag). Wer `wrangler` aktualisiert, prüft es dabei.
4. **Ohne eigenes Issue und zusammen mit den Datenschutztexten (#136 bis #140),** einmalige Ausnahme von Sebastian. Auf die Frage „Passt die Vorschau, und soll die Korrektur mit in den Pull Request #141?“ antwortete er am 31.12.2026 im Chat mit der Steuerungssession: „Ja, mit in diesen pr“.

## 2027-01-01 Datenschutz: was der Betreiber von Bingo sieht (#142)

Geklärt mit `grill-me` am 01.01.2027; Szenarien und Protokoll in #142, Kommentare „Szenarien (01.01.2027)“ und „Protokoll der Klärung (01.01.2027)“. Der Wortlaut steht nur in `src/pages/datenschutz.astro`.

1. **Ein eigener Punkt direkt nach „Was“ sagt, dass der Betreiber alles einsehen kann, was Bingo bei Supabase speichert.** Die Sätze, nach denen etwas nur bestimmte Mitspieler sehen, bleiben stehen; der Punkt ergänzt sie. Nicht gewählt: jeden dieser Sätze einzeln ergänzen oder nur den Satz zur Mail-Adresse ändern.
2. **Der Punkt enthält die Zusage, nur nachzusehen, wenn es nötig ist.** Nicht gewählt: der Wortlaut ohne diese Zusage.

## 2027-01-01 Datenschutzerklärung: Links zu den Abschnitten und kurze Absätze (#143)

Geklärt mit `grill-me` am 01.01.2027; Szenarien und Protokoll in #143, Kommentare „Szenarien (01.01.2027)“ und „Protokoll der Klärung (01.01.2027)“. Anlass: Auf dem iPhone war die Seite gut 14 Bildschirme hoch, ohne Übersicht und mit Blöcken bis rund 150 Wörter.

1. **Oben stehen unter „Direkt zum Abschnitt:“ fünf Links untereinander, der ganze Text bleibt sichtbar.** Nicht gewählt: aufklappbare Abschnitte und Links „Nach oben“.
2. **Die Adressen der Abschnitte sind fest:** `/datenschutz#vereinsseite`, `#anmeldung`, `#bingo`, `#usa` und `#rechte`. Sie bleiben gleich, auch wenn sich eine Überschrift ändert, weil andere Seiten darauf verlinken (Anmeldeformular, Bingo: `sebivtt/bingo#195`).
3. **Kein Absatz der Datenschutzerklärung hat mehr als 60 Wörter.** Wird ein Block geteilt, bekommt jeder Absatz einen Gedanken und „Grund: …“ einen eigenen. Ein Test meldet jeden längeren. Nicht gewählt: Unterpunkte mit Stichwort, weil sie neue Wörter brauchen.
4. **Das Datum bei „Stand:“ im Abschnitt „Bingo“ wechselt nur, wenn sich am Inhalt etwas ändert,** nicht bei Änderungen an Aufbau oder Aussehen.

## 2027-01-01 Anmeldung zur Fahrt: „Fast geschafft“ nennt 24 Stunden und Spam-Ordner (#146)

Geklärt mit `grill-me` am 01.01.2027; Szenarien und Protokoll in #146, Kommentare „Szenarien (01.01.2027)“ und „Protokoll der Klärung (01.01.2027)“. Der Wortlaut steht nur in `src/lib/registration/texts.ts` und ersetzt den aus S2 und S7 in #8.

1. **Wer keine Mail findet, soll an die Kontaktadresse schreiben.** Nicht gewählt: noch einmal anmelden (führt nach dem Anmeldeschluss ins Leere) oder nichts dazu sagen.
2. **Der Text steht in zwei Absätzen:** erst, was zu tun ist und wie lange der Link gilt, dann, was ohne Mail hilft. Nicht gewählt: eine kürzere Fassung in einem Absatz.

## 2027-01-01 Anmeldung zur Fahrt: Ausweg bei abgelaufenem Link (#147)

Geklärt mit `grill-me` am 01.01.2027; Szenarien und Protokoll in #147, Kommentare „Szenarien (01.01.2027)“ und „Protokoll der Klärung (01.01.2027)“. Der Wortlaut steht nur in `src/lib/registration/texts.ts` und ersetzt den aus S13 in #8.

1. **Ein Text für beide Fälle, egal ob die Anmeldung offen oder geschlossen ist:** noch einmal anmelden, und wenn sie schon geschlossen ist, an die Kontaktadresse schreiben. Nicht gewählt: zwei Texte je nach Stand (mehr Technik und Tests für einen seltenen Fall) oder die Kontaktadresse auf der Seite „Die Anmeldung ist geschlossen.“

## 2027-01-01 `/redaktion`: Erinnerung an den Text beim Öffnen der Anmeldung (#148)

Geklärt mit `grill-me` am 01.01.2027; Szenarien und Protokoll in #148, Kommentare „Szenarien (01.01.2027)“ und „Protokoll der Klärung (01.01.2027)“. Der Wortlaut steht nur in `src/lib/redaktion/registration-area.ts`.

1. **Der Hinweis steht immer unter „Anmeldung offen“**, bei offener und geschlossener Anmeldung. Nicht gewählt: nur beim Umschalten oder nur, solange die Anmeldung offen ist.
2. **Er rät zu „Anmeldung bis 30. September“**, weil der Text dann auch nach dem Anmeldeschluss stimmt, ohne dass jemand `/redaktion` öffnet. Das Datum ist ein festes Beispiel. Nicht gewählt: eine Fassung ohne diesen Tipp.
3. **Die Seite erinnert nur:** Sie ändert und prüft den Text nicht, und Speichern geht ohne Rückfrage.

## 2027-01-02 Veraltete Verschlüsselung und zwei weitere Sicherheitsangaben (#145)

Geklärt am 01.01.2027 (Kurzform); Szenarien und Protokoll in #145, Kommentare „Szenarien (01.01.2027)“ und „Protokoll der Klärung (01.01.2027)“. **Ergänzt den Eintrag zu #50 (13.12.2026)**, der unverändert gilt.

1. **Verbindungen brauchen mindestens TLS 1.2, auf der ganzen Domain, also auch bei Bingo.** Das ist eine Einstellung bei Cloudflare, die nur Sebastian ändert (`docs/betrieb.md`, Schritt A8); im Repo steht sie nicht. Einzelne Adressen auszunehmen ginge nur mit einem Zusatzprodukt.
2. **Browser merken sich ein Jahr lang, die Vereinsseite nur verschlüsselt zu öffnen.** Nicht gewählt: ein Monat oder gar nicht. Folge: Hätte die Seite einmal kein gültiges https, kämen frühere Besucher so lange nicht darauf, auch nach einem Umzug zu einem anderen Anbieter.
3. **Das gilt nur für die Vereinsseite** (kein `includeSubDomains`), nicht für Bingo und andere Adressen der Domain, **und ohne Aufnahme in die festen Listen der Browserhersteller** (kein `preload`), weil sich die kaum zurücknehmen ließe.
4. **Der Browser rät keine Dateitypen** (`X-Content-Type-Options: nosniff`).
5. **Die Angaben aus Nr. 2 bis 4 stehen nur in `src/lib/security-headers.ts`**, nicht zusätzlich bei Cloudflare, damit sich keine zwei Fassungen widersprechen.

## 2027-01-02 Keine Fehlerberichte der Browser an Cloudflare (#144)

Geklärt am 01.01.2027 (Kurzform, ohne Szenarien); Protokoll in #144, Kommentar „Protokoll der Klärung (01.01.2027)“.

1. **Die Fehlerberichte („Network Error Logging“) sind bei Cloudflare für die ganze Domain aus, also auch für Bingo.** Grund: Sonst bittet jede Antwort den Browser, Verbindungsfehler an eine fremde Adresse zu melden; das passt nicht zum Sinn von NFA-03, und die Datenschutzerklärung nennt es nicht. Nicht gewählt: anlassen und in der Datenschutzerklärung erwähnen.
2. **Den Schalter ändert nur Sebastian;** wo er steht und wie man nachprüft: `docs/betrieb.md`, Schritt A9. Einen automatischen Test gibt es nicht, weil die Einstellung nicht im Repo liegt und er rot werden könnte, ohne dass sich am Code etwas geändert hat.
3. **Die Vorschauen unter `workers.dev` bleiben, wie sie sind.** Sie senden die Angaben auch, liegen aber auf einer Adresse von Cloudflare, für die der Schalter voraussichtlich nicht gilt.

## 2027-01-02 Datenschutz: angefangene Videos in Bingo (#151)

Geklärt am 02.01.2027 (Kurzform, ohne Szenarien); Protokoll in #151, Kommentar „Protokoll der Klärung (02.01.2027)“. Anlass: `sebivtt/bingo#74`, dort können Videos nach einem Abbruch weiter hochladen. Der Wortlaut steht nur in `src/pages/datenschutz.astro`.

1. **Der Absatz sagt, dass Supabase keine feste Frist für das Löschen nennt.** Grund: Nach der Hilfe-Seite von Supabase räumt der Dienst Reste abgebrochener Hochladevorgänge automatisch auf, aber nicht, wann (am 02.01.2027 nur über Suchergebnisse gelesen; Link in #151). Nicht gewählt: derselbe Text ohne diesen Hinweis und der frühere Vorschlag mit „kurze Zeit“, weil das nicht belegt ist.
2. **Es heißt „Kein Mitspieler kann ihn ansehen“, nicht „niemand“,** weil der Betreiber alles einsehen kann, was Bingo bei Supabase speichert (Eintrag zu #142).

## 2027-01-02 Fußzeile ohne Jahreszahl (#157)

Geklärt am 02.01.2027 (Kurzform, ohne Szenarien); Protokoll in #157, Kommentar „Protokoll der Klärung (02.01.2027)“. **Ersetzt das feste Jahr aus der Klärung von #4 (04.12.2026, F7)**; die Anordnung der Fußzeile (F8) gilt unverändert.

1. **In der Fußzeile steht „© Ski Club Piste&Prosecco“, ohne Jahr.** Grund: So kann die Angabe nicht veralten. Ein laufendes Jahr würde erst mit der ersten Veröffentlichung im neuen Jahr wechseln, weil die Seite beim Veröffentlichen fertig gebaut wird. Nicht gewählt: nur das laufende Jahr, „© 2026–2027“ und „© 2026“ unverändert.

## 2027-01-02 Anmeldung zur Fahrt: abgelaufener Link, wenn schon bestätigt ist (#158)

Geklärt mit `grill-me` am 02.01.2027 (Kurzform); Szenarien und Protokoll in #158, Kommentare „Szenarien (02.01.2027)“ und „Protokoll der Klärung (02.01.2027)“. Der Wortlaut steht nur in `src/lib/registration/texts.ts` und **ersetzt den aus dem Eintrag zu #147 (01.01.2027)**; dass ein Text für offene und geschlossene Anmeldung gilt, bleibt.

1. **Die Meldung sagt zuerst, dass nichts mehr tun muss, wer schon bestätigt hat,** und erst im zweiten Absatz, was sonst hilft. Grund: Die Seite weiß nach 24 Stunden nicht mehr, ob ein Link bestätigt wurde; wer ihn dann noch einmal öffnete, sollte sich bisher unnötig neu anmelden. Nicht gewählt: bestätigte Links länger merken (die Datenschutzerklärung müsste geändert werden, mehr Aufwand für einen seltenen Fall), nichts ändern oder der bisherige Text mit dem Satz am Ende.

## 2027-01-02 Zeitgrenze für Läufe auf GitHub (#159)

Geklärt am 02.01.2027 (Kurzform, ohne Szenarien); Protokoll in #159, Kommentare „Protokoll der Klärung (02.01.2027)“ und „Protokoll der Klärung, Nachtrag (02.01.2027)“. Anlass: Bei #156 hing ein Lauf beim Einrichten von WebKit; ohne eigene Grenze bricht GitHub erst nach 6 Stunden ab.

1. **Die großen Prüfungen (`pruefen` und `inhalte-frei` in `pruefungen.yml`) brechen nach 45 Minuten ab.** Grund: Sie dauern meist rund 4 Minuten, in 8 der letzten 60 Läufe aber 14 bis 40, immer wegen des Schritts „WebKit für Playwright“, und alle acht wurden von selbst grün. Nicht gewählt: 30 Minuten und die zuerst entschiedenen 10 Minuten, weil beide auch Läufe abgebrochen hätten, die nur langsam sind.
2. **Alle übrigen Jobs mit eigenen Schritten brechen nach 10 Minuten ab;** sie brauchten zuletzt unter 1 Minute. Jobs, die nur einen anderen Ablauf aufrufen, haben keine eigene Grenze; dort gilt die des aufgerufenen.
3. **Abgebrochene Läufe starten nicht von selbst neu.** Das macht von Hand, wer den Pull Request betreut (`docs/betrieb.md`, „Wenn etwas schiefgeht“); ein Textvorschlag aus `/redaktion` wartet so lange.
