---
name: grill-me
description: Ein GitHub-Issue vor der Umsetzung vollständig klären, indem Sebastian Frage für Frage ausgefragt wird, dann das Issue überarbeiten, bei Bedarf aufteilen und für Sebastians Freigabe mit dem Label „geklärt“ vorbereiten. Verwenden, bevor ein Issue ohne Label „geklärt“ umgesetzt wird, und wenn Sebastian „grill me“, „frag mich aus“ oder „Issue klären“ sagt.
---

# Grill-Me: ein Issue vor der Umsetzung klären

Umgesetzt wird nur, was vollständig geklärt ist. Dieser Ablauf fragt Sebastian so lange aus, bis zu einem Issue keine Fragen mehr offen sind, und hält alle Antworten im Issue fest. Gesprochen wird nach `CLAUDE.md`, „Zusammenarbeit mit Sebastian“; dort steht auch, wer was entscheidet. Fachlich ist alles, was regelt, wer was darf, wie etwas aussieht und was im Grenzfall passiert.

**Kurzform:** Für Issues mit höchstens einem neuen Punkt oder ohne fachliches Verhalten schlägt die KI in der Übersicht die Kurzform vor: nur das Issue und die betroffenen Dateien lesen, nur die zutreffenden Themen. Ohne Sebastians Bestätigung gilt die volle Klärung.

## 1. Vorbereiten, ohne zu fragen

Sebastian wird nie etwas gefragt, was im Code oder in der Doku steht.

- Das Issue samt Kommentaren; gibt es ein Protokoll einer unterbrochenen Runde, dort weitermachen.
  ```bash
  gh api repos/sebivtt/scpp-homepage/issues/<nummer> --jq '.title, .body'
  gh api repos/sebivtt/scpp-homepage/issues/<nummer>/comments --paginate --jq '.[].body'
  ```
- Alle offenen Issues und die eingetragenen Abhängigkeiten:
  ```bash
  gh api --paginate "repos/sebivtt/scpp-homepage/issues?state=open&per_page=100" \
    --jq '.[] | select(.pull_request == null) | "#\(.number) \(.title)"'
  gh api repos/sebivtt/scpp-homepage/issues/<nummer>/dependencies/blocked_by --jq '.[] | "#\(.number) \(.state)"'
  ```
- In `docs/anforderungen.md` die betroffenen IDs und das Glossar; in `docs/entscheidungen.md` die Einträge zum Thema (`grep -n -E '#<nummer>\b|<ID>|<Stichwort>' docs/entscheidungen.md`). Nicht die ganzen Dateien.
- Den betroffenen Code, gezielt.

## 2. Übersicht zeigen

Vor der ersten Frage: in zwei, drei Sätzen, was die KI verstanden hat; welche Themen zu klären sind und wie viele Fragen es etwa werden; Widersprüche im Issue.

Diese Themen durchgehen, nur Unzutreffendes auslassen:
- **Ziel:** Welches Problem, für wen? Woran merkt man, dass es erfüllt ist?
- **Fachliches Verhalten:** Ändert sich für Besucher der Seite etwas? Wenn nicht, festhalten („Szenarien: keine.“ mit Grund).
- **Rechte:** Wer darf es sehen, wer ändern, wer ausdrücklich nicht (Besucher, Sebastian als Pflegender, später weitere Pflegende)? Bringt das Issue neue Daten (z. B. Anmeldungen), wird hier festgelegt, wer sie sehen, anlegen, ändern und löschen darf.
- **Ablauf:** Auf welcher Seite, was passiert vorher und danach?
- **Grenzfälle:** fehlende Angaben (z. B. noch kein Termin), veraltete Inhalte, sehr lange Texte, Bilder, schmale Bildschirme, Seite ohne JavaScript.
- **Meldungen:** Was sieht man bei Fehler und Erfolg, mit welchem Wortlaut?
- **Aussehen und Bedienung** auf dem Handy und am Rechner.
- **Vorschau:** Ändert das Issue, was man sieht oder bedient, gehört sie dazu (`CLAUDE.md`, Ablauf je Aufgabe Nr. 5); ein Verzicht kommt als Zeile „Vorschau: keine.“ mit Grund ins Issue.
- **Abhängigkeiten** zu offenen Issues.
- **Umsetzungsmöglichkeiten** mit spürbaren Folgen (Kosten, Aufwand, Risiko), jeweils mit Empfehlung.
- **Abgrenzung:** Was gehört ausdrücklich nicht dazu? Was wird auf später verschoben?
- **Prüfbarkeit:** Ist jedes Akzeptanzkriterium durch Ausprobieren prüfbar?

## 3. Einzeln fragen

- **Genau eine Frage pro Nachricht**, mit dem Auswahl-Werkzeug (`AskUserQuestion`), wenn vorhanden.
- Jede Frage hat ein, zwei Sätze Hintergrund, die Frage, die Möglichkeiten mit Folgen und eine **Empfehlung** mit Begründung.
- Den Stand mitzählen („Frage 4 von etwa 9“); ändert sich die Zahl, kurz sagen.
- Ist eine Antwort unklar oder widerspricht einer früheren: nachfragen statt deuten.
- Bei „Pause“ oder „stop“ sofort anhalten und den Stand als Kommentar ins Issue schreiben (beantwortete Fragen mit Antwort, offene Fragen).

## 4. Zusammenfassen und bestätigen lassen

Alle Entscheidungen als kurze Liste zeigen, dazu, was die KI selbst ergänzt hat, und fragen, ob das so stimmt. Erst nach Sebastians Bestätigung weiter.

## 5. Szenarien

- Die KI schlägt Szenarien vor: wer tut was, was passiert; gruppiert nach erlaubt, verboten und Grenzfälle; mit erfundenen Personen (Anna, Ben, Carla …).
- Sebastian entscheidet je Szenario: passt, ändern oder es fehlt ein Fall.
- Dazu der Abschnitt **„Was bleibt unverändert?“**: welche bestehenden Abläufe dieselben Daten berühren und gleich bleiben müssen.
- Danach als Kommentar „Szenarien (Datum)“ ins Issue, mit seinen Entscheidungen.

## 6. Issue überarbeiten

- Den Text des Issues so neu schreiben, dass er ohne das Gespräch vollständig ist, mit den Überschriften der Vorlage (`.github/ISSUE_TEMPLATE/`). Danach steht im Issue immer eine Überschrift „Offene Fragen“ mit „Keine, geklärt am <Datum>“; hat die Vorlage das Feld nicht (Fehler), kommt die Überschrift als letzte dazu.
- Abhängigkeiten auf GitHub eintragen (Skill `issue-anlegen`, Abschnitt 4).
- Auf später Verschobenes als eigenes Issue mit Label `vorgemerkt` anlegen.
- Einen Kommentar „Protokoll der Klärung (Datum)“ anhängen: jede Frage, die Antwort, bei Bedarf der Grund.
- Regeln, die über das Issue hinaus gelten, kommen im Pull Request der Umsetzung in `docs/entscheidungen.md`.

```bash
gh api -X PATCH repos/sebivtt/scpp-homepage/issues/<nummer> -F body=@<datei.md>
gh api repos/sebivtt/scpp-homepage/issues/<nummer>/comments -F body=@<protokoll.md>
```

## 7. Ein Issue oder mehrere?

Aufteilen, wenn es mehrere Seiten betrifft, die sich einzeln prüfen lassen, wenn erst ein Grundgerüst nötig ist oder wenn die Beschreibung des Pull Requests nicht mehr auf eine Bildschirmseite passen würde. Jeder Teil muss für sich umsetzbar und ausprobierbar sein. Vorschlag zeigen, Sebastians Okay abwarten, dann die Teile als Unter-Issues anlegen:

```bash
gh api repos/sebivtt/scpp-homepage/issues/<teil> --jq '.id'
gh api repos/sebivtt/scpp-homepage/issues/<sammel>/sub_issues -F sub_issue_id=<id des Teils>
```

## 8. Freigeben

Ist alles geklärt und stehen „Szenarien (Datum)“ oder „Szenarien: keine.“ im Issue, bittet die KI Sebastian, das Label `geklärt` selbst zu setzen, und schickt den Link. Danach prüft sie auf GitHub, ob das Label da ist.
