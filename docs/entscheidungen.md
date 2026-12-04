# Entscheidungen

Was hier steht, ist entschieden. Neue Einträge kommen mit Datum unten dazu; bestehende werden nie geändert. Ersetzt ein Eintrag einen älteren, nennt er ihn.

## Geltende Grundsätze

- Umfang, Inhalte, Pflege, Impressum und Datenschutz: 04.12.2026, „Protokoll“.
- Technik und Betrieb: 04.12.2026, „Technik“.
- Arbeitsregeln: 04.12.2026, „Arbeitsweise“.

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
