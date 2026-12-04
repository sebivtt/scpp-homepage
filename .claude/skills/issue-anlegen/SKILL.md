---
name: issue-anlegen
description: Neuen Fehler oder neue Anforderung als GitHub-Issue anlegen, nach Vorlage und mit Prüfung auf Abhängigkeiten zu offenen Issues. Verwenden, sobald Sebastian einen Fehler meldet oder etwas Neues wünscht, oder die KI selbst einen Fehler findet.
---

# Issue anlegen

Neue Fehler und Anforderungen stehen nur als Issue auf GitHub. Gesprochen wird nach `CLAUDE.md`, „Zusammenarbeit mit Sebastian“.

## 1. Einordnen

- **Fehler** (Label `bug`): Die Seite tut etwas Falsches. Vorlage `.github/ISSUE_TEMPLATE/fehler.yml`.
- **Anforderung** (Label `enhancement`): Die Seite soll etwas Neues können. Vorlage `.github/ISSUE_TEMPLATE/anforderung.yml`.
- Ein Thema pro Issue. Für später Gedachtes zusätzlich `vorgemerkt` (Abschnitt „Labels“).

## 2. Inhalt aufbauen

- Alle Überschriften der Vorlage als `### <Feldname>` in derselben Reihenfolge übernehmen, auch die der Auswahlfelder. Leere freiwillige Felder mit `_No response_` füllen, wie GitHub es tut.
- Auswahlfelder (Priorität, Auswirkung) nicht raten, sondern Sebastian fragen oder aus `docs/anforderungen.md` übernehmen.
- Begriffe nach dem Glossar in `docs/anforderungen.md`; steht die Anforderung dort schon, ihre ID eintragen.
- Akzeptanzkriterien so, dass man sie durch Ausprobieren prüfen kann. Noch nicht ausfragen; das macht `grill-me`.

## 3. Abhängigkeiten prüfen

Alle offenen Issues lesen, nicht nur die Titel:

```bash
gh api --paginate "repos/sebivtt/scpp-homepage/issues?state=open&per_page=100" \
  --jq '.[] | select(.pull_request == null) | "#\(.number) \(.title)"'
```

Eine Abhängigkeit liegt vor, wenn das neue Issue erst nach einem anderen sinnvoll ist (**blockiert durch**), ein anderes auf das neue wartet (**blockiert**), beide dieselbe Stelle ändern, oder es dasselbe Thema ist (Dublette: dann das bestehende ergänzen; bei Label `geklärt` gilt `CLAUDE.md`, „Neuer Inhalt zu einem geklärten Issue“). Gefundene Abhängigkeiten Sebastian je in einem Satz mit Grund nennen und erst nach seinem Okay eintragen.

## 4. Anlegen

Erst den fertigen Text Sebastian zeigen und sein Okay abwarten. Dann:

```bash
gh api repos/sebivtt/scpp-homepage/issues \
  -f title='…' -F body=@<datei.md> -f 'labels[]=enhancement' -F milestone=<nummer des Meilensteins>
```

Abhängigkeiten über die eingebaute Funktion von GitHub (braucht die interne `id`, nicht die Nummer):

```bash
gh api repos/sebivtt/scpp-homepage/issues/<nummer> --jq '.id'
gh api repos/sebivtt/scpp-homepage/issues/<neu>/dependencies/blocked_by -F issue_id=<id der anderen>
```

Gehört es zum Start (Priorität „Muss“), kommt es in den Meilenstein „Start Vereinsseite“, und seine Nummer an die passende Stelle der Reihenfolge in dessen Beschreibung (Stelle Sebastian zeigen).

## Labels

- `enhancement`, `bug`: Art.
- `vorgemerkt`: für später, nicht im Meilenstein. Was beim Klären auf später verschoben wird, bekommt ein eigenes Issue mit `vorgemerkt` und Verweis auf das Protokoll, aus dem es stammt.
- `geklärt`: setzt nur Sebastian (Skill `grill-me`, Abschnitt 8).

## 5. Abschluss

Sebastian den Link nennen und in einem Satz, welche Abhängigkeiten eingetragen sind und welchen Platz es im Meilenstein hat. Umgesetzt wird es erst, wenn es geklärt ist.
