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
