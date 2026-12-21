# Betrieb

Wo die Vereinsseite im Internet läuft, wie Änderungen dorthin kommen und was Sebastian einmalig einrichtet. Eingerichtet mit #2; warum so: `docs/entscheidungen.md`, 04.12.2026, „Technik“.

## Wo was läuft

| Was | Wo | Adresse |
|---|---|---|
| Internet-Adresse `scpisteundprosecco.de` | gekauft bei INWX, verwaltet bei Cloudflare (eingerichtet für Bingo, `sebivtt/bingo`, `docs/betrieb.md`, Schritt A1–A4) | – |
| Seite, echt | Cloudflare, Worker `scpp-homepage` | https://scpisteundprosecco.de (`www.` leitet dorthin um) |
| Seite, Vorschau je Pull Request | Cloudflare, Worker `scpp-homepage` | `https://pr-<nummer>-scpp-homepage.scpisteundprosecco.workers.dev` |
| Bingo (eigenes Repo) | Cloudflare, Worker `bingo` | https://bingo.scpisteundprosecco.de |
| Mail an `kontakt@scpisteundprosecco.de` | Cloudflare, „E-Mail-Routing“, Weiterleitung an Sebastians Postfach (Schritt C) | – |
| Prüfungen | GitHub, `.github/workflows/pruefungen.yml` | bei jedem Pull Request, auf `main` und als Teil von „Veröffentlichen“, wenn das ausdrücklich gestartet wird (#66) |
| Vorschau | GitHub, `.github/workflows/vorschau.yml` | bei jedem Pull Request |
| Veröffentlichen | GitHub, `.github/workflows/veroeffentlichen.yml` | nach grünen Prüfungen auf `main`; nach einer automatischen Übernahme oder von Hand gestartet prüft es zuerst selbst (#66) |
| Paketprüfung (#41) | GitHub, `.github/workflows/paketpruefung.yml` | täglich morgens auf `main` |
| Automatisch übernehmen (#24) | GitHub, `.github/workflows/automatisch-uebernehmen.yml` | nach grünen Prüfungen eines Pull Requests aus `/redaktion` |
| Vorschlag prüfen (#42) | GitHub, `.github/workflows/vorschlag-pruefen.yml` | nach jeder Änderung an `main` |
| Bearbeitungsbereich (#23) | Seite `/redaktion`, Anmeldung über die GitHub App `scpp-redaktion` (Schritt D) | https://scpisteundprosecco.de/redaktion |
| Anmeldung zur Fahrt (#34) | Seite `/anmeldung`; Mails über Resend (eigener Schlüssel), Zähler im Speicher „KV“ bei Cloudflare (Schritt F) | https://scpisteundprosecco.de/anmeldung |

Die Seite besteht aus fertigen Dateien (Ordner `dist` nach `npm run build`). Davor sitzt bei Cloudflare nur ein kleines Programm (`src/worker.ts`), das `www.scpisteundprosecco.de` auf die Hauptadresse umleitet, bei der Anmeldung im Bearbeitungsbereich den Code von GitHub gegen einen Zugang tauscht, für den Bearbeitungsbereich mit dem Zugang der GitHub App lädt und speichert (#43) und die Anmeldung zur Fahrt annimmt (#34). An jede Antwort hängt es die Sicherheitsangaben der Seite (#50, `src/lib/security-headers.ts`): Der Browser lädt Code, Stile, Schriften und Bilder nur von der Seite selbst, verbindet sich nur mit ihr und zeigt sie nicht eingebettet in fremden Seiten. Es gibt keine Datenbank. Für die Anmeldung zur Fahrt merkt sich das Programm in einem kleinen Speicher bei Cloudflare („KV“) nur, wie oft von einer Verbindung aus angemeldet wurde (eine Stunde lang) und welche Bestätigungslinks schon geklickt sind (bis zu 24 Stunden), beides ohne Namen oder Mail-Adressen; Cloudflare löscht die Einträge danach von selbst. Ob die Anmeldung offen ist, steht in `src/content/registration.json` (Name der Fahrt, offen ja/nein, Anmeldeschluss und der Abschnitt der Startseite, an dem der Knopf „Jetzt anmelden“ steht); gepflegt wird sie in `/redaktion` im Bereich „Anmeldung“ (#35). Das kostenlose Kontingent von Cloudflare (100.000 Aufrufe am Tag, im Speicher 1.000 Einträge am Tag) reicht weit.

## Wie Änderungen ins Internet kommen

1. **Pull Request:** GitHub baut die Seite und lädt sie als Vorschau hoch. Die Vorschau-Adresse bleibt für den Pull Request gleich und zeigt immer den letzten Stand. Die echte Seite bleibt unberührt.
2. **Übernehmen in `main`:** Sobald die Prüfungen für den neuen Stand grün sind, veröffentlicht GitHub die Seite unter `scpisteundprosecco.de`. Das dauert wenige Minuten. Schlagen die Prüfungen fehl, wird nichts veröffentlicht.

Wer übernimmt: Pull Requests aus dem Bearbeitungsbereich `/redaktion` (Zweige `redaktion/…`), die nur Abschnitte der Startseite ändern (`src/content/sections/`) und dazu höchstens Bilder im Bilder-Ordner der Abschnitte (`src/content/sections/bilder/`, nur JPEG, PNG und WebP, #32) und die Anmeldung zur Fahrt (`src/content/registration.json`, #35), übernimmt GitHub selbst, sobald ihre Prüfungen grün sind (#24); nach etwa 5–10 Minuten steht der neue Text online. Alle anderen Pull Requests übernimmt Sebastian, auch reine Textänderungen der KI und alles, was daneben Code, Abläufe oder Einstellungen ändert. Die Regel steht in `src/lib/redaktion/auto-merge.ts`; der Ablauf nimmt sie immer aus `main`, ein Pull Request kann sie also nicht für sich selbst ändern. Weil GitHub nach einer Übernahme durch einen Ablauf von selbst nichts weiter startet, startet „Automatisch übernehmen“ danach direkt „Veröffentlichen“ (#66). Das prüft zuerst genau diesen Stand von `main` und veröffentlicht nur, wenn die Prüfungen grün sind; sonst bleibt die bisherige Seite online.

Die Prüfungen nutzen für die Tests erfundene Abschnitte und schreiben den Inhalt der echten nicht fest; mit den echten wird nur gebaut. So bleibt jede Änderung grün, die `/redaktion` erlaubt (#41). Ein Vorschlag, der nur Abschnitte, ihre Bilder und die Anmeldung zur Fahrt ändert (#35), wird auch nicht durch eine neue Sicherheitslücke in einem Paket aufgehalten; die meldet die tägliche „Paketprüfung“ auf `main` per Mail (Schritt E3 gilt auch für Sebastian). Pull Requests, die mehr ändern, prüft GitHub zusätzlich in den sechs Läufen „Inhalte frei änderbar (S1)“ bis „(S6)“: Sie ändern die echten Abschnitte (S1–S5) oder öffnen die Anmeldung für eine erfundene „Fahrt 2028“ (S6, #56) so, wie es unter `/redaktion` ginge, und lassen danach alle Tests laufen.

Vorschauen sind für alle erreichbar, die die Adresse kennen.

## Zugangsschlüssel

Alle Schlüssel trägt Sebastian selbst ein; sie stehen nur bei Cloudflare und als Geheimnisse bei GitHub, nie im Repo.

GitHub hat zwei **Umgebungen** (Sammlungen von Geheimnissen): `preview` für Vorschauen und `production` für das Veröffentlichen. `production` gibt GitHub nur an Abläufe auf `main` heraus. Grenze, wie bei Bingo: Der Cloudflare-Token der Vorschau gilt für das ganze Konto und könnte technisch auch die echte Seite oder Bingo austauschen (Cloudflare trennt das Hochladen einer Vorschau nicht vom Veröffentlichen). Ein Pull Request führt seine eigene Fassung des Ablaufs „Vorschau“ aus, noch bevor jemand ihn prüft. Der eigentliche Schutz ist deshalb, dass nur Sebastian (und die KI in seinem Auftrag) Zweige in diesem Repo anlegen und Pull Requests übernehmen darf. Mitpflegende haben seit #43 kein Schreibrecht im Repo; ihre Vorschläge legt das Programm bei Cloudflare an, und zwar nur mit Änderungen an Abschnitten, ihren Bildern und der Anmeldung zur Fahrt, nie an Code oder Abläufen. Die Tests in `tests/unit/betrieb.test.ts` fangen nur versehentliche Änderungen ab.

| Geheimnis | Wo bei GitHub | Woher | Wofür |
|---|---|---|---|
| `CLOUDFLARE_API_TOKEN` | je Umgebung, zwei verschiedene | Cloudflare, Schritt A3 (`preview`) und A4 (`production`) | Seite hochladen; nur der von `production` darf Einträge der Adresse ändern |
| `CLOUDFLARE_ACCOUNT_ID` | Repository | Cloudflare, Schritt A1 | Seite hochladen |

Name, Anschrift und Kontakt für Impressum und Datenschutz (#3) sind keine Geheimnisse, sondern **Variablen** der Umgebung `production` (Schritt C). Sie stehen ohnehin öffentlich auf der Seite; als Variablen kann Sebastian sie bei GitHub später nachlesen und ändern. Vorschauen, Prüfungen und der Bau auf dem Mac bekommen sie nie und zeigen erfundene Angaben („Erika Musterfrau“, `kontakt@example.org`).

| Variable (Umgebung `production`) | Inhalt |
|---|---|
| `IMPRINT_NAME` | Vor- und Nachname, wie er im Impressum stehen soll |
| `IMPRINT_ADDRESS` | Wohnanschrift; Zeilenumbrüche erscheinen auf der Seite genauso |
| `IMPRINT_EMAIL` | `kontakt@scpisteundprosecco.de` |

Fehlt beim Veröffentlichen eine davon oder ist sie leer, bricht der Lauf „Veröffentlichen“ beim Bauen ab und nennt sie; die bisherige Seite bleibt online.

Der Ablauf „Automatisch übernehmen“ (#24) bekommt keine dieser Umgebungen, also weder Cloudflare-Schlüssel noch Angaben fürs Impressum; er darf nur Pull Requests übernehmen und Prüfungen starten. „Vorschlag prüfen“ (#42) bekommt ebenfalls keine und darf nur lesen.

Für den Bearbeitungsbereich (#23, #43) braucht das Programm bei Cloudflare drei Angaben der GitHub App. Sie stehen **nur bei Cloudflare** als Geheimnisse des Workers `scpp-homepage` (Schritt D), nicht bei GitHub und nicht im Repo. Fehlen sie, zeigt `/redaktion` „Die Anmeldung ist noch nicht eingerichtet.“; der Rest der Seite läuft normal. Vorschauen bekommen sie genauso wie die echte Seite (am 07.12.2026 von außen geprüft, #44). Anmelden lässt sich in einer Vorschau trotzdem nicht, weil GitHub nach der Anmeldung nur zur „Callback URL“ der echten Seite zurückleitet (Schritt D1). Grenze: Der Code eines Pull Requests könnte in seiner Vorschau die Schlüssel der App lesen und mit dem privaten Schlüssel selbst Inhalte im Repo ändern; davor schützt, wie oben beim Token der Vorschau, nur, dass allein Sebastian Zweige anlegen darf.

Wer außer Sebastian in `/redaktion` bearbeiten darf, steht in der Liste `REDAKTION_EDITORS`, einer **Variablen** der Umgebung `production` bei GitHub wie die Angaben fürs Impressum („Eine Person freischalten“). Sie ist kein Geheimnis, aber auch nicht im Repo, weil sie GitHub-Namen von Personen enthält. Beim Veröffentlichen bekommt das Programm sie mit; eine Änderung wirkt also erst nach dem nächsten Veröffentlichen. Vorschauen bekommen sie nie; dort dürfte nur Sebastian bearbeiten. Sebastian muss nicht auf der Liste stehen, und ohne Liste darf nur er bearbeiten.

| Geheimnis (Cloudflare, Worker `scpp-homepage`) | Woher | Wofür |
|---|---|---|
| `GITHUB_CLIENT_ID` | GitHub App, Schritt D2 | Anmeldung im Bearbeitungsbereich |
| `GITHUB_CLIENT_SECRET` | GitHub App, Schritt D2 | Code von GitHub gegen einen Zugang tauschen; bei jedem Laden und Speichern prüfen, ob der Zugang aus dieser Anmeldung stammt (#43) |
| `GITHUB_APP_PRIVATE_KEY` | GitHub App, Schritt D7–D9 | Laden und Speichern in `/redaktion` mit dem Zugang der App (#43) |

Für die Anmeldung zur Fahrt (#34) braucht das Programm zwei weitere Geheimnisse, ebenfalls **nur bei Cloudflare** (Schritt F). Fehlt eines, zeigt `/anmeldung` nach dem Absenden „Das hat nicht geklappt …“; der Rest der Seite läuft normal. Vorschauen nutzen dieselben Geheimnisse und denselben Speicher wie die echte Seite, verschicken also echte Mails und zählen Anmeldungen mit der echten Seite zusammen (höchstens 5 pro Stunde je Verbindung).

| Geheimnis (Cloudflare, Worker `scpp-homepage`) | Woher | Wofür |
|---|---|---|
| `RESEND_API_KEY` | Resend, Schritt F2 | Mails der Anmeldung verschicken (eigener Schlüssel, nicht der von Bingo) |
| `REGISTRATION_SECRET` | selbst erzeugt, Schritt F3 | Angaben im Bestätigungslink verschlüsseln; Verbindungen ohne IP-Adresse zählen |

Der Speicher `scpp-homepage-anmeldung` (KV, Schritt F1) ist kein Geheimnis: Seine Kennung steht in `wrangler.jsonc`.

## Einrichten (einmalig)

Die Bezeichnungen der Knöpfe sind die vom Dezember 2026; die Dienste ändern sie gelegentlich. Die KI begleitet jeden Schritt im Chat. Das Cloudflare-Konto und die Adresse gibt es schon (von Bingo).

**A. Cloudflare**

1. https://dash.cloudflare.com öffnen, links „Workers & Pages“. Auf der Übersicht steht rechts die **Account ID** (dieselbe wie bei Bingo): kopieren.
2. „Erstellen“ → „Worker“ → „Hello World“ → Name `scpp-homepage` → „Bereitstellen“. Danach im Worker `scpp-homepage` → „Einstellungen“ → „Domains und Routen“ → „Vorschau-URLs“ einschalten. (Die Vorschau braucht einen vorhandenen Worker; die erste Veröffentlichung ersetzt „Hello World“ durch die Seite.)
3. **Token für Vorschauen:** Oben rechts aufs Profil → „Profil“ → „API-Token“ → „Token erstellen“ → ganz unten „Benutzerdefiniertes Token erstellen“. Name `scpp-homepage-vorschau`. Berechtigung: „Konto“ → „Workers-Skripte“ → „Bearbeiten“. Kontoressourcen: das eigene Konto. Keine Zonen. „Weiter zur Übersicht“ → „Token erstellen“ → den Token kopieren; er wird nur einmal angezeigt. Gleich in Schritt B1 eintragen.
4. **Token fürs Veröffentlichen:** wieder „Token erstellen“ → Vorlage „Cloudflare Workers bearbeiten“. Name `scpp-homepage-veroeffentlichen`. Bei „Kontoressourcen“ das eigene Konto, bei „Zonenressourcen“ „Bestimmte Zone“ → `scpisteundprosecco.de`. Unter „Berechtigungen“ eine Zeile ergänzen: „Zone“ → „DNS“ → „Bearbeiten“ (damit Cloudflare die Einträge für die Hauptadresse und `www` selbst anlegen kann). „Weiter zur Übersicht“ → „Token erstellen“ → kopieren und gleich in Schritt B2 eintragen.
5. Links „Domains“ (bzw. die Adresse wählen) → „DNS“ → „Einträge“ nachsehen: Gibt es schon einen Eintrag vom Typ `A`, `AAAA` oder `CNAME` mit dem Namen `scpisteundprosecco.de` (bzw. `@`) oder `www`, **ersetzt die erste Veröffentlichung ihn ohne Rückfrage**. Steht dort etwas, das du noch brauchst, der KI Bescheid sagen, bevor der Pull Request übernommen wird. Die Einträge von Resend (`send`, `resend._domainkey`) und für Bingo (`bingo`) bleiben unberührt.
6. Links „SSL/TLS“ → „Edge-Zertifikate“ → „Immer HTTPS verwenden“ einschalten, damit auch `http://scpisteundprosecco.de` verschlüsselt geöffnet wird. (Für `www` erledigt das schon `src/worker.ts`.)

**B. GitHub** (im Repo `sebivtt/scpp-homepage` → „Settings“)

1. „Environments“ → „New environment“ → Name `preview` → „Configure environment“ → unter „Environment secrets“ „Add environment secret“: Name `CLOUDFLARE_API_TOKEN`, Wert aus Schritt A3.
2. „Environments“ → „New environment“ → Name `production`. Unter „Deployment branches and tags“ „Selected branches and tags“ → „Add deployment branch or tag rule“ → `main`. Dann „Add environment secret“: Name `CLOUDFLARE_API_TOKEN`, Wert aus Schritt A4.
3. „Secrets and variables“ → „Actions“ → „New repository secret“: Name `CLOUDFLARE_ACCOUNT_ID`, Wert aus Schritt A1.
4. Empfohlen, wie bei Bingo: „Branches“ → „Add classic branch protection rule“ → Branch name pattern `main` → „Require a pull request before merging“ anhaken und darunter den Haken bei **„Require approvals“ entfernen** (GitHub setzt ihn mit; Pull Requests laufen unter Sebastians Konto, und den eigenen kann niemand freigeben, #12) → „Require status checks to pass before merging“ mit der Prüfung `pruefen` → „Create“.

Danach den Lauf „Vorschau“ des offenen Pull Requests neu starten („Actions“ → „Vorschau“ → „Re-run all jobs“).

**C. Impressum und Kontaktadresse** (einmalig für #3, **bevor** der Pull Request zu #3 übernommen wird; sonst bricht das Veröffentlichen ab)

1. Bei GitHub im Repo `sebivtt/scpp-homepage` → „Settings“ → „Environments“ → `production` → unter „Environment variables“ „Add environment variable“. Name `IMPRINT_NAME`, Wert: dein Name → „Add variable“. Wichtig: bei „Environment variables“, nicht bei „Environment secrets“, und nicht bei den Variablen des ganzen Repos (dann sähe sie auch die Vorschau).
2. Genauso `IMPRINT_ADDRESS` mit der Wohnanschrift (z. B. Straße und Hausnummer, Zeilenumbruch, Postleitzahl und Ort) und `IMPRINT_EMAIL` mit `kontakt@scpisteundprosecco.de`. Danach stehen unter „Environment variables“ genau diese drei Namen.
3. Bei Cloudflare (https://dash.cloudflare.com) die Adresse `scpisteundprosecco.de` wählen → links „E-Mail“ → „E-Mail-Routing“ → „Erste Schritte“ bzw. „E-Mail-Routing aktivieren“.
4. „Benutzerdefinierte Adresse“: `kontakt`, Aktion „An eine E-Mail senden“, Ziel: dein privates Postfach → „Speichern“. Cloudflare schickt an dein Postfach eine Mail mit dem Betreff „Verify email address“ o. ä.; den Link darin öffnen. Danach steht das Ziel als „Verifiziert“.
5. Cloudflare schlägt nun DNS-Einträge vor (drei vom Typ `MX` und einen `TXT` mit `v=spf1 include:_spf.mx.cloudflare.net ~all`, alle mit dem Namen `scpisteundprosecco.de` bzw. `@`) → „Einträge hinzufügen und aktivieren“. **Nicht anfassen:** die Einträge `send` (für Resend), `resend._domainkey`, `_dmarc` und `bingo`. Bietet Cloudflare an, bestehende Einträge zu löschen oder zu ersetzen, die nicht zur Hauptadresse gehören, abbrechen und der KI Bescheid sagen.
6. Probe: Von einem anderen Postfach eine Mail an `kontakt@scpisteundprosecco.de` schicken. Sie kommt nach spätestens wenigen Minuten in deinem Postfach an (eventuell im Spam-Ordner nachsehen). Bingo-Anmeldemails kommen weiter an (einmal bei Bingo anmelden).

**D. Bearbeitungsbereich `/redaktion`** (einmalig für #23, nach dem Übernehmen des Pull Requests)

Eine **GitHub App** ist ein Zugang, den GitHub für eine bestimmte Seite ausstellt. Wer sich im Bearbeitungsbereich anmeldet, bekommt darüber einen Zugang, der nach 8 Stunden abläuft; an ihm erkennt das Programm bei Cloudflare, wer angemeldet ist. Laden und Speichern erledigt das Programm mit dem Zugang der App selbst (#43); der gilt nur für dieses Repo und nur für Inhalte und Pull Requests. Ob der offene Vorschlag wegen einer roten Prüfung hängt, liest es mit einem zweiten Zugang, der nur Prüfergebnisse lesen darf (#60).

1. Bei GitHub oben rechts aufs Profilbild → „Settings“ → ganz unten links „Developer settings“ → „GitHub Apps“ → „New GitHub App“. Ausfüllen:
   - „GitHub App name“: `scpp-redaktion` (ist der Name vergeben, z. B. `scpp-redaktion-sebivtt`)
   - „Homepage URL“: `https://scpisteundprosecco.de`
   - „Callback URL“: `https://scpisteundprosecco.de/redaktion`
   - „Expire user authorization tokens“: angehakt lassen. „Request user authorization (OAuth) during installation“ und „Enable Device Flow“: nicht anhaken.
   - „Webhook“: den Haken bei „Active“ entfernen.
   - „Permissions“ → „Repository permissions“: „Contents“ auf „Read and write“, „Pull requests“ auf „Read and write“, „Checks“ auf „Read-only“ (#60). „Metadata“ steht dann von selbst auf „Read-only“. Alles andere bleibt „No access“.
   - „Where can this GitHub App be installed?“: „Only on this account“.
   - „Create GitHub App“. Danach steht die Seite der App da.
2. Auf dieser Seite steht oben die **Client ID** (beginnt mit `Iv`): kopieren. Darunter „Generate a new client secret“ → den angezeigten Schlüssel kopieren; er wird nur einmal angezeigt.
3. Bei Cloudflare (https://dash.cloudflare.com) → „Workers & Pages“ → `scpp-homepage` → „Einstellungen“ → „Variablen und Geheimnisse“ → „Hinzufügen“: Typ „Geheimnis“, Name `GITHUB_CLIENT_ID`, Wert die Client ID → „Bereitstellen“. Genauso `GITHUB_CLIENT_SECRET` mit dem Schlüssel aus Schritt D2. Danach stehen dort genau diese zwei Namen als „Geheimnis“.
4. Zurück bei GitHub auf der Seite der App links „Install App“ → bei deinem Konto „Install“ → „Only select repositories“ → `scpp-homepage` → „Install“.
5. Probe: https://scpisteundprosecco.de/redaktion öffnen → „Anmelden mit GitHub“ → GitHub fragt einmal „Authorize scpp-redaktion“ → bestätigen. Danach stehen die Abschnitte der Startseite zum Bearbeiten da.
6. Empfohlen: im Repo → „Settings“ → „General“ → unter „Pull Requests“ „Automatically delete head branches“ anhaken. Dann verschwinden die Zweige `redaktion/…` nach dem Übernehmen von selbst.
7. **Privater Schlüssel der App** (einmalig für #43, **bevor** der Pull Request zu #43 übernommen wird; sonst zeigt `/redaktion` danach auch dir „Die Anmeldung ist noch nicht eingerichtet.“): Bei GitHub oben rechts aufs Profilbild → „Settings“ → „Developer settings“ → „GitHub Apps“ → bei `scpp-redaktion` „Edit“. Links „Credentials“ → Reiter „Key pairs“ → „New key“. Der Browser lädt eine Datei herunter, die auf `.private-key.pem` endet; sie landet im Ordner „Downloads“. Die Datei nicht öffnen (TextEdit öffnet sie ohnehin nicht); kopiert wird sie in Schritt D8 über das Terminal, damit der Schlüssel nie auf dem Bildschirm steht.
8. Schlüssel kopieren, im Terminal (ein Befehl je Schritt; jeden mit der Eingabetaste abschicken):
   1. Terminal öffnen: Cmd+Leertaste, `Terminal` tippen, Eingabetaste. Ein Fenster mit einer Eingabezeile erscheint.
   2. Dateinamen finden: `ls -t ~/Downloads/*private-key*.pem` – Danach steht der volle Pfad da, z. B. `/Users/<name>/Downloads/scpp-redaktion.2026-12-13.private-key.pem`. Stehen mehrere da, ist die oberste die neueste; nur sie gilt. „no matches found“ (oder „No such file or directory“) heißt: Der Download fehlt, Schritt D7 noch einmal.
   3. Kopieren: `pbcopy < ` (mit Leerzeichen am Ende) tippen, dann den Pfad aus dem Unterschritt davor in Anführungszeichen dahinter, z. B. `pbcopy < "/Users/<name>/Downloads/scpp-redaktion.2026-12-13.private-key.pem"`. Die Anführungszeichen braucht es, falls der Name ein Leerzeichen enthält (z. B. „private-key (1).pem“ nach einem zweiten Download). Danach erscheint nichts außer einer neuen Eingabezeile: Der Schlüssel ist jetzt in der Zwischenablage, ohne dass er angezeigt wurde. Das Terminal offen lassen.
9. Eintragen und aufräumen:
   1. Bei Cloudflare → „Workers & Pages“ → `scpp-homepage` → „Einstellungen“ → „Variablen und Geheimnisse“ → „Hinzufügen“: Typ „Geheimnis“, Name `GITHUB_APP_PRIVATE_KEY`, Wert einfügen (Cmd+V; dass dabei die Zeilenumbrüche verschwinden, ist in Ordnung) → „Bereitstellen“. Danach steht `GITHUB_APP_PRIVATE_KEY` dort als „Geheimnis“.
   2. Zurück im Terminal die Datei löschen: `rm ` tippen und denselben Pfad in Anführungszeichen wie in Schritt D8 dahinter, z. B. `rm "/Users/<name>/Downloads/scpp-redaktion.2026-12-13.private-key.pem"`. Danach erscheint nichts außer einer neuen Eingabezeile. (`rm` löscht sofort, ohne Papierkorb.)
   3. Probe: `ls -t ~/Downloads/*private-key*.pem` – Danach steht „no matches found“ (oder „No such file or directory“); das ist hier das gewünschte Ergebnis. Stehen noch ältere Dateien da, löschst du sie genauso.
   4. Zwischenablage leeren: `pbcopy < /dev/null` – Danach erscheint nichts außer einer neuen Eingabezeile; Cmd+V fügt jetzt nichts mehr ein. Der Schlüssel steht nur noch bei Cloudflare; das Terminal kannst du schließen.

   Geht der Schlüssel verloren oder ist er in falsche Hände geraten: Schritt D7–D9 mit einem neuen Schlüssel wiederholen und erst danach bei GitHub auf der Seite der App unter „Credentials“ → „Key pairs“ den alten Schlüssel löschen (erkennbar am älteren Datum). In dieser Reihenfolge funktioniert `/redaktion` die ganze Zeit.
10. Probe nach dem Übernehmen des Pull Requests zu #43: wie Schritt D5. Danach unter „Pull requests“ nachsehen, wenn du etwas gespeichert hast: Der Vorschlag ist von `scpp-redaktion` angelegt, und in seinem Text steht dein GitHub-Name.
11. **Recht „Checks“ nachtragen** (einmalig für #60, für die schon eingerichtete App, **bevor** der Pull Request zu #60 übernommen wird; ohne das Recht fehlt nur der Hinweis bei roter Prüfung, alles andere geht): Bei GitHub oben rechts aufs Profilbild → „Settings“ → „Developer settings“ → „GitHub Apps“ → bei `scpp-redaktion` „Edit“ → links „Permissions & events“ → unter „Repository permissions“ bei „Checks“ „Read-only“ wählen → ganz unten „Save changes“. Danach oben rechts aufs Profilbild → „Settings“ → links „Applications“ → Reiter „Installed GitHub Apps“ → bei `scpp-redaktion` „Configure“. Oben steht ein Hinweis, dass die App neue Rechte möchte; „Review request“ → „Accept new permissions“. Danach steht dort unter „Permissions“ auch „Read access to checks“.

**E. Automatische Übernahme aus `/redaktion`** (einmalig für #24, nach dem Übernehmen des Pull Requests)

1. Zweigschutz nachsehen: im Repo → „Settings“ → „Branches“ → bei der Regel `main` „Edit“. Angehakt sein müssen „Require a pull request before merging“ und „Require status checks to pass before merging“ mit der Prüfung `pruefen`; **nicht** angehakt sein darf „Require approvals“ (sonst lehnt GitHub jede automatische Übernahme ab). Am 05.12.2026 war das genau so eingerichtet (Schritt B4); dann nichts ändern, nur „Cancel“.
2. Falls noch nicht geschehen: Schritt D6 („Automatically delete head branches“), damit die Zweige `redaktion/…` nach dem Übernehmen verschwinden.
3. Seit #43 legt die App die Vorschläge aus `/redaktion` an, nicht mehr die Person. GitHub schickt Mails zu fehlgeschlagenen Prüfungen nur an die Person, die sie ausgelöst hat; bei Vorschlägen aus `/redaktion` bekommt deshalb vermutlich niemand eine Mail (gegen das echte GitHub nicht ausprobiert). Für Sebastians eigene Pull Requests gilt weiter: auf https://github.com/settings/notifications unter „System“ → „Actions“ den Haken bei „Email“ setzen und „Only notify for failed workflows“ anhaken.
4. Probe: unter https://scpisteundprosecco.de/redaktion einen Text leicht ändern und speichern. Nach etwa 5–10 Minuten steht er auf der Startseite. Unter „Actions“ steht dann ein grüner Lauf „Automatisch übernehmen“ mit dem Hinweis „Pull Request Nr. … übernommen“ und danach ein grüner Lauf „Veröffentlichen“ für `main`; darin sind die beiden Schritte „pruefen“ und „veroeffentlichen“ grün (#66). Ein eigener Lauf „Prüfungen“ für `main` erscheint dabei nicht; das ist richtig.

**F. Anmeldung zur Fahrt** (einmalig für #34, **bevor** die erste Anmeldung geöffnet wird; F1 schon vor dem Übernehmen des Pull Requests)

1. **Speicher anlegen:** Bei Cloudflare (https://dash.cloudflare.com) links „Speicher und Datenbanken“ → „Workers KV“ → „Instanz erstellen“ bzw. „Namespace erstellen“. Name `scpp-homepage-anmeldung` → „Erstellen“. In der Liste steht danach eine lange **ID** aus Ziffern und Buchstaben: kopieren und der KI geben (sie ist kein Geheimnis; sie kommt in `wrangler.jsonc`).
2. **Resend-Schlüssel:** https://resend.com öffnen und mit dem Konto anmelden, das auch Bingo nutzt (die Adresse `scpisteundprosecco.de` ist dort schon eingerichtet). Links „API Keys“ → „Create API Key“. Name `scpp-homepage`, „Permission“: „Sending access“, „Domain“: `scpisteundprosecco.de` → „Add“. Den Schlüssel (beginnt mit `re_`) kopieren; er wird nur einmal angezeigt.
3. **Eigenes Geheimnis erzeugen:** Im Programm „Terminal“ auf dem Mac diesen Befehl eingeben. Danach steht dort eine Zeile aus etwa 44 zufälligen Zeichen; die ganze Zeile kopieren:
   ```bash
   openssl rand -base64 32
   ```
4. Bei Cloudflare → „Workers & Pages“ → `scpp-homepage` → „Einstellungen“ → „Variablen und Geheimnisse“ → „Hinzufügen“: Typ „Geheimnis“, Name `RESEND_API_KEY`, Wert aus Schritt F2 → „Bereitstellen“. Genauso `REGISTRATION_SECRET` mit der Zeile aus Schritt F3. Danach stehen dort `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `RESEND_API_KEY` und `REGISTRATION_SECRET` als „Geheimnis“.
5. Probe, sobald die erste Anmeldung offen ist: unter https://scpisteundprosecco.de/anmeldung mit der eigenen Mail-Adresse anmelden. Nach spätestens wenigen Minuten kommt eine Mail von „Ski Club Piste&Prosecco“ mit dem Betreff „Bitte bestätige deine Anmeldung: …“ (eventuell im Spam-Ordner). Den Link darin öffnen: Die Seite sagt „Danke, deine Anmeldung ist angekommen.“, und über `kontakt@` kommt die Mail „Anmeldung: …“ mit deinen Angaben. Abmelden ist nicht nötig; die Mail einfach löschen.

Wird `REGISTRATION_SECRET` später geändert, gelten Bestätigungslinks der letzten 24 Stunden nicht mehr; die Betroffenen sehen „Dieser Link ist abgelaufen …“ und melden sich neu an.

**Eine Person freischalten** (#43; die Person bekommt **kein** Schreibrecht im Repo)

1. Die Person legt sich selbst ein GitHub-Konto an (https://github.com/signup) und schickt dir ihren GitHub-Namen.
2. Im Repo `sebivtt/scpp-homepage` → „Settings“ → links „Environments“ → `production` → unter „Environment variables“:
   - Gibt es dort noch keine Variable `REDAKTION_EDITORS`: „Add environment variable“ → Name `REDAKTION_EDITORS`, Wert: der GitHub-Name → „Add variable“.
   - Gibt es sie schon: daneben auf den Stift („Edit“) → hinten ein Komma und den neuen GitHub-Namen anfügen, z. B. `anna-beispiel, ben-beispiel` → „Update variable“.
   Wichtig, wie bei Schritt C1: bei „Environment variables“ von `production`, nicht bei „Environment secrets“ und nicht bei den Variablen des ganzen Repos. Groß- und Kleinschreibung ist egal. Dich selbst brauchst du nicht einzutragen.
3. Damit die Liste gilt, neu veröffentlichen: im Repo → „Actions“ → links „Veröffentlichen“ → rechts „Run workflow“ → Branch `main` → „Run workflow“. Der Lauf prüft zuerst und veröffentlicht dann; nach etwa 5–10 Minuten ist er grün.
4. Die Person meldet sich unter https://scpisteundprosecco.de/redaktion an. Sieht sie „Dein GitHub-Konto „…“ ist nicht zum Bearbeiten freigeschaltet.“, ist der Name falsch geschrieben oder „Veröffentlichen“ noch nicht fertig.
5. Mitpflegende, die auch auf GitHub als Protokoll oder Freigabe zählen sollen, trägst du zusätzlich in `docs/entscheidungen.md` ein (`CLAUDE.md`, „Datenschutz und Sicherheit“). Für den Bearbeitungsbereich allein ist das nicht nötig.

**Eine Person wieder sperren**

1. Wie Schritt 2 oben die Variable `REDAKTION_EDITORS` bearbeiten und den GitHub-Namen samt Komma löschen → „Update variable“. Steht danach niemand mehr darin, die Variable mit dem Papierkorb daneben löschen.
2. Neu veröffentlichen wie Schritt 3 oben. Ab dann lehnt das Programm jedes Laden und Speichern der Person ab; ist sie gerade angemeldet, sieht sie beim nächsten Speichern die Meldung, und nichts wird geschrieben. Lesen kann sie die Texte ohnehin, weil das Repo öffentlich ist.

## Wenn etwas schiefgeht

- **Vorschau scheitert bei „Vorschau-Adresse prüfen“:** Meist sind beim Worker die Vorschau-Adressen ausgeschaltet (Schritt A2). Einschalten, dann den Lauf neu starten.
- **Vorschau oder Veröffentlichen scheitert bei „hochladen“ mit „Authentication error“:** Token oder Account ID falsch oder in der falschen Umgebung (Schritte B1–B3). Bei Cloudflare einen neuen Token anlegen und eintragen.
- **Veröffentlichen scheitert mit „Publishing to Custom Domain … was skipped“:** Der Token fürs Veröffentlichen darf die Einträge der Adresse nicht ändern. Schritt A4 prüfen (Zeile „Zone“ → „DNS“ → „Bearbeiten“, Zone `scpisteundprosecco.de`), dann den Lauf neu starten.
- **Veröffentlichen scheitert bei „Seite bauen“ mit „Impressum: In der GitHub-Umgebung production fehlt …“:** Die genannte Variable fehlt oder ist leer, oder sie steht bei den Geheimnissen bzw. beim ganzen Repo statt bei den Variablen von `production`. Schritt C1–C2 prüfen, dann den Lauf neu starten („Re-run all jobs“). Die bisherige Seite war die ganze Zeit online.
- **`/redaktion` zeigt „Die Anmeldung ist noch nicht eingerichtet.“:** Bei Cloudflare fehlt `GITHUB_CLIENT_ID` oder `GITHUB_CLIENT_SECRET` (Schritt D3), oder sie stehen als „Text“ statt als „Geheimnis“.
- **`/redaktion` zeigt „Die Anmeldung hat nicht geklappt.“:** Meist passt die „Callback URL“ der App nicht (Schritt D1, genau `https://scpisteundprosecco.de/redaktion`) oder der Schlüssel bei Cloudflare ist veraltet. In der App einen neuen Schlüssel erzeugen und in Schritt D3 eintragen.
- **`/redaktion` zeigt nach der Anmeldung „Die Anmeldung ist noch nicht eingerichtet.“:** Bei Cloudflare fehlt `GITHUB_APP_PRIVATE_KEY` (Schritt D7–D9) oder steht als „Text“ statt als „Geheimnis“.
- **`/redaktion` zeigt „Dein GitHub-Konto „…“ ist nicht zum Bearbeiten freigeschaltet.“:** Der Name fehlt in `REDAKTION_EDITORS` oder ist falsch geschrieben, oder seit der Änderung der Liste wurde noch nicht neu veröffentlicht („Eine Person freischalten“, Schritt 2–3).
- **Speichern im Bearbeitungsbereich meldet „Speichern hat nicht geklappt“, oder `/redaktion` sagt „Die Abschnitte ließen sich nicht laden.“:** Meist ist die App nicht im Repo installiert (Schritt D4), ihr fehlen die Rechte aus Schritt D1, oder der Schlüssel bei Cloudflare gehört zu einem gelöschten Schlüssel der App (dann Schritt D7–D9 wiederholen). Steht bei Cloudflare unter „Protokolle“ des Workers der Fehler 1102 oder „Too many subrequests“, ist das kostenlose Kontingent je Aufruf erschöpft (etwa 50 Anfragen an GitHub und wenige Millisekunden Rechenzeit); das wird erst bei sehr vielen Abschnitten oder vielen Fotos auf einmal knapp. Dann eine neue Session der KI bitten: „/redaktion stößt an die Grenzen von Cloudflare. Bitte nach `CLAUDE.md` lösen.“ Nach einer Änderung der Rechte fragt GitHub dich unter „Settings“ → „Applications“ → „Installed GitHub Apps“, ob du sie annimmst.
- **Eine Änderung aus `/redaktion` fällt bei einer Prüfung durch** (z. B. weil ein Abschnitt keinen Text mehr hat oder ein Bild fehlt; den Wortlaut der Abschnitte prüft seit #41 kein Test mehr): Nichts geht online, der alte Text bleibt stehen, und der Pull Request bleibt offen. Eine Mail kommt seit #43 vermutlich nicht (Schritt E3); du siehst den Pull Request mit rotem Kreuz unter „Pull requests“, und wer `/redaktion` öffnet, sieht ganz oben den Hinweis „Die zuletzt gespeicherten Änderungen sind noch nicht online: Eine automatische Prüfung ist fehlgeschlagen. …“ mit der Bitte, sich bei `kontakt@scpisteundprosecco.de` zu melden (#60). Fehlt der Hinweis trotz rotem Kreuz, hat die App das Recht „Checks“ noch nicht (Schritt D11). Ist der Fehler im Text, kann ihn die Person, die gespeichert hat, unter `/redaktion` korrigieren und noch einmal speichern; das kommt in denselben Pull Request, und sind die Prüfungen dann grün, geht alles zusammen online. Sonst eine neue Session der KI bitten: „Die Prüfung in Pull Request #<nummer> ist fehlgeschlagen. Bitte nach `CLAUDE.md` klären, warum.“ Soll die Änderung ganz weg, den Pull Request auf GitHub unten mit „Close pull request“ schließen; danach beginnt `/redaktion` wieder beim Stand der Startseite.
- **Mail von GitHub: „Vorschlag prüfen“ fehlgeschlagen** (#42): Ein Pull Request, den du übernommen hast, ändert online dieselbe Stelle wie der offene Vorschlag aus `/redaktion`; oben im Lauf steht, welcher Abschnitt. So kann der Vorschlag nicht übernommen werden. Zu tun: `/redaktion` öffnen (du oder jemand aus der Redaktion). Beim Öffnen steht in diesem Abschnitt die Fassung von der Seite, darüber ein Hinweis und darunter der Text aus dem Vorschlag zum Kopieren; das wird gleich gespeichert, und der Vorschlag kann wieder geprüft und übernommen werden. Wer den Text aus dem Vorschlag noch braucht, kopiert ihn dort, passt ihn an und speichert. Der Text zum Kopieren steht nur bis zum nächsten Speichern oder Neuladen da. Der rote Lauf bleibt danach in der Liste stehen; das ist in Ordnung. Zum Nachsehen: „Actions“ → links „Vorschlag prüfen“ → rechts „Run workflow“ → „Run workflow“; nach dem Öffnen von `/redaktion` ist er grün. Ist er dann noch rot, hat seit dem Anlegen des Vorschlags vermutlich ein Pull Request auch einen Ablauf (`.github/workflows/`) geändert, und GitHub lässt `/redaktion` den neuen Stand deshalb nicht holen (`docs/entscheidungen.md`, Eintrag zu #42, Nr. 7). Dann eine neue Session der KI bitten: „Der Vorschlag aus /redaktion passt nicht mehr zu main. Bitte nach `CLAUDE.md` lösen.“
- **`/redaktion` meldet „Dieses Bild lässt sich nicht verwenden.“** (#33): Die Datei ist kein Foto im Format JPEG, PNG oder HEIC, größer als 20 MB, oder der Browser kann sie nicht lesen. iPhone-Fotos (HEIC) lesen meist nur Browser auf Apple-Geräten; am Windows-Rechner oder Android-Handy das Foto vorher als JPEG speichern oder vom iPhone aus einfügen.
- **Eine Prüfung fällt wegen eines Bildes durch** (#32): „Höchstens 3 Bilder je Abschnitt: <datei> hat mehr“ heißt, im genannten Abschnitt stehen mehr als drei Bilder; eines aus dem Text nehmen. „Could not find requested image `bilder/…`“ heißt, die Bilddatei fehlt in `src/content/sections/bilder/` oder ist anders geschrieben. Bis das behoben ist, bleibt die bisherige Seite online.
- **Mail von GitHub: „Paketprüfung“ fehlgeschlagen** (#41): In einem Paket der Seite ist eine Sicherheitslücke bekannt geworden. Die Seite bleibt online, und Texte aus `/redaktion` gehen weiter online; nur Pull Requests mit Code bleiben rot, bis die Pakete aktualisiert sind. Eine neue Session der KI bitten: „Die tägliche Paketprüfung ist rot. Bitte nach `CLAUDE.md` die Pakete aktualisieren.“ Erneut prüfen: „Actions“ → links „Paketprüfung“ → rechts „Run workflow“ → „Run workflow“. Gibt es 60 Tage lang keine Änderung im Repo, schaltet GitHub den täglichen Lauf ab und sagt das per Mail; dann dort „Enable workflow“ wählen.
- **Ein Pull Request aus `/redaktion` ist grün, wird aber nicht übernommen:** Unter „Actions“ → „Automatisch übernehmen“ den letzten Lauf öffnen; oben steht der Grund („Nicht automatisch übernommen: …“). „ändert nicht nur Texte“ heißt: Er wartet absichtlich auf dich; dahinter stehen die Dateien, die nicht passen (z. B. ein Bild in einer anderen Dateiart oder in einem anderen Ordner als `src/content/sections/bilder/`). Ist der Lauf rot mit „405“ oder „Required status check“, passt der Zweigschutz nicht (Schritt E1). Ist er aus einem anderen Grund rot, oder steht dort „Prüfungen liefen nicht eindeutig …“ (dann gibt es zum selben Zweig noch einen Pull Request auf einen anderen Zweig als `main`), den Link zum Lauf einer neuen Session der KI geben. Ist der Lauf „abgebrochen“ (graues Zeichen), „Re-run all jobs“ wählen.
- **Übernommen, aber die Seite zeigt nach 10 Minuten noch den alten Text:** Unter „Actions“ → links „Veröffentlichen“ nachsehen, ob nach „Automatisch übernehmen“ ein Lauf gestartet ist (#66). Ist er rot beim Schritt „pruefen“, ist der neue Stand von `main` nicht in Ordnung, und die bisherige Seite bleibt mit Absicht online; eine neue Session der KI bitten: „Veröffentlichen ist nach einer Übernahme aus /redaktion bei den Prüfungen rot. Bitte nach `CLAUDE.md` lösen.“ Ist er rot bei „veroeffentlichen“, gelten die Hinweise oben zu „Veröffentlichen scheitert …“. Fehlt der Lauf ganz, von Hand starten: „Actions“ → links „Veröffentlichen“ → rechts „Run workflow“ → Branch `main` → „Run workflow“. Der Lauf prüft zuerst und veröffentlicht dann; nach etwa 5–10 Minuten steht der Text online.
- **`/anmeldung` meldet nach dem Absenden „Das hat nicht geklappt …“** (#34): Bei Cloudflare fehlt `RESEND_API_KEY` oder `REGISTRATION_SECRET` (Schritt F4), oder sie stehen als „Text“ statt als „Geheimnis“, oder Resend hat die Mail abgelehnt. Bei Resend unter „Emails“ bzw. „Logs“ nachsehen, ob dort eine Anfrage mit Fehler steht; „API key is invalid“ heißt, den Schlüssel neu anlegen (Schritt F2) und eintragen. Steht dort nichts, ist Resend nicht erreichbar oder der Speicher fehlt (Schritt F1); später noch einmal probieren, sonst einer neuen Session der KI Bescheid geben.
- **Die Mail mit dem Bestätigungslink kommt nicht an:** im Spam-Ordner nachsehen. Bei Resend unter „Emails“ steht jede verschickte Mail mit ihrem Stand („Delivered“, „Bounced“ …); „Bounced“ heißt meist, die Mail-Adresse war falsch eingetippt.
- **Eine Anmeldung kommt bei Sebastian nicht an:** Erst der Klick auf den Link schickt sie (S3). Hat die Person geklickt und „Danke …“ gesehen, bei Resend unter „Emails“ nach der Mail an `kontakt@` sehen und, wie unten, ob `kontakt@` weiterleitet.
- **Vorschau oder Veröffentlichen scheitert beim Hochladen mit einem Fehler zu „KV“ oder „namespace“:** Die Kennung des Speichers in `wrangler.jsonc` passt nicht zum Speicher aus Schritt F1, oder der Token darf ihn nicht nutzen. Für den Token der Vorschau (Schritt A3) bei Cloudflare eine Zeile „Konto“ → „Workers KV-Speicher“ → „Lesen“ ergänzen, dann den Lauf neu starten.
- **Mail an `kontakt@` kommt nicht an:** bei Cloudflare unter „E-Mail-Routing“ nachsehen, ob die Adresse aktiv und das Ziel „Verifiziert“ ist (Schritt C4) und ob die Einträge aus Schritt C5 stehen.
- **Die Seite zeigt nach dem Veröffentlichen noch „Hello World“ oder einen alten Stand:** einige Minuten warten, dann im Browser neu laden. Hilft das nicht, unter „Actions“ → „Veröffentlichen“ nachsehen, ob der Lauf grün ist; ein übersprungener Lauf („Übersprungen: main ist inzwischen bei …“) ist in Ordnung, ebenso ein grauer, abgebrochener Lauf: Warten mehrere Veröffentlichungen, verwirft GitHub die mittleren, und die neueste veröffentlicht. Ist bei einem von Hand gestarteten Lauf der Schritt „veroeffentlichen“ übersprungen, war beim Start vermutlich nicht Branch `main` gewählt; dann noch einmal mit `main` starten (#66).
