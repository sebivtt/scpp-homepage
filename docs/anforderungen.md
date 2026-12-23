# Anforderungen

Was die Vereinsseite des Ski Club Piste&Prosecco können muss. Geklärt mit Sebastian am 04.12.2026 (Protokoll: `docs/entscheidungen.md`, 04.12.2026). Änderungen nur mit Sebastians Zustimmung und einem Eintrag in `docs/entscheidungen.md`.

**Lesehinweise:** Jede Anforderung hat eine ID (z. B. `REC-01`), die nie still neu gedeutet wird. Prioritäten:
- **Muss:** online bis 31.01.2027 (Meilenstein „Start Vereinsseite“), damit Bingo rechtzeitig vor seinem Termin am 19.02.2027 auf Impressum und Datenschutz verlinken kann.
- **Soll:** danach, ohne festen Termin.
- **Später:** bei Bedarf; als Issue mit Label `vorgemerkt`.

Einzelheiten (Wortlaut, Grenzfälle) klärt `grill-me` je Issue; sie stehen dann im Issue, nicht hier.

## Allgemein (NFA)

| ID | Anforderung | Priorität |
|---|---|---|
| NFA-01 | Die Seite ist unter `https://scpisteundprosecco.de` erreichbar; `www.scpisteundprosecco.de` leitet dorthin um. | Muss |
| NFA-02 | Die Seite ist ohne Anmeldung lesbar und auf dem Handy (iPhone-Größe) wie am Rechner gut zu bedienen. | Muss |
| NFA-03 | Die Seite lädt nichts von fremden Servern, setzt keine Cookies und zählt keine Besucher. Ausgenommen ist der Bearbeitungsbereich `/redaktion`: Zum Anmelden leitet er zu GitHub weiter und merkt sich die Anmeldung im Browser, nur bei Angemeldeten. (Ausnahme mit Sebastians Zustimmung, Frage 8 der Klärung von #9, umgesetzt in #23; Wortlaut nach #43 angepasst in #83.) | Muss |
| NFA-04 | Die Seite trägt den ruhigen Stil des Vereins (Vorlage Anmeldebestätigung: Sand, Karamell, Serifenschrift), hell und dunkel passend zur Einstellung des Handys. Alle Texte erfüllen Kontrast nach WCAG AA. | Soll |

## Rechtliches (REC)

| ID | Anforderung | Priorität |
|---|---|---|
| REC-01 | Unter `/impressum` steht das Impressum. Es gilt für die Vereinsseite und für Bingo (`bingo.scpisteundprosecco.de`); verantwortlich ist Sebastian. Name und Anschrift stehen nicht im Repo, sondern kommen aus einer Einstellung, die Sebastian selbst einträgt. | Muss |
| REC-02 | Unter `/datenschutz` steht die Datenschutzerklärung in Alltagssprache, mit je einem Abschnitt für die Vereinsseite und für Bingo. | Muss |
| REC-03 | Impressum und Datenschutz sind von jeder Seite aus verlinkt. | Muss |

## Inhalte (INH)

| ID | Anforderung | Priorität |
|---|---|---|
| INH-01 | „Über uns“: kurz, wer der Ski Club Piste&Prosecco ist, ohne echte Namen. | Soll |
| INH-02 | „Nächste Fahrt“: Termin, Ort und Kosten der nächsten Fahrt und wie man sich anmeldet (zunächst per Mail, ohne Formular). | Soll |
| INH-03 | Hinweis und Link auf Bingo (`bingo.scpisteundprosecco.de`). | Soll |

## Pflege (SPT-02)

SPT-02 war vorgemerkt und ist seit der Klärung von #9 am 05.12.2026 eine Muss-Anforderung (Sebastians Zustimmung: Frage 10 der Klärung, `docs/entscheidungen.md`, 05.12.2026). Die ID bleibt.

| ID | Anforderung | Priorität |
|---|---|---|
| SPT-02 | Sebastian und 1–3 weitere Personen aus dem Club können nach einer Anmeldung Texte und Abschnitte der Startseite selbst ändern, anlegen, löschen und umsortieren, ohne GitHub zu bedienen und ohne KI. Umgesetzt in drei Teilen: #22, #23, #24. | Muss |

## Anmeldung (SPT-01)

SPT-01 war vorgemerkt und ist seit der Klärung von #8 am 06.12.2026 eine Soll-Anforderung (Sebastians Zustimmung: Kommentar in #8 vom 06.12.2026, `docs/entscheidungen.md`, 06.12.2026). Die ID bleibt.

| ID | Anforderung | Priorität |
|---|---|---|
| SPT-01 | Anmeldung zur Fahrt über ein eigenes Formular auf der Seite. Umgesetzt in zwei Teilen: #34, #35. | Soll |

## Später (vorgemerkt)

Derzeit keine.

## Gestrichen

Gestrichene Anforderungen bleiben mit ihrer ID stehen; die ID wird nie neu vergeben.

| ID | Anforderung | Gestrichen |
|---|---|---|
| SPT-03 | Fotogalerie vergangener Fahrten, nur mit Einwilligung der abgebildeten Personen. | gestrichen am 05.12.2026, #10; Begründung: `docs/entscheidungen.md`, 06.12.2026, „Fotogalerie gestrichen“ |

## Glossar

| Deutsch | Englisch im Code | Bedeutung |
|---|---|---|
| Vereinsseite | homepage, site | diese Website unter `scpisteundprosecco.de` |
| Fahrt | trip | eine Skiausfahrt des Vereins |
| Impressum | imprint | Anbieterkennzeichnung nach § 5 DDG |
| Datenschutzerklärung | privacy | Seite `/datenschutz` |
| Vorschau | preview | eigene Adresse je Pull Request, getrennt von der echten Seite |
