---
name: vorschau
description: Eine sichtbare Änderung vor der unabhängigen Prüfung als Bildschirmfotos in iPhone-Größe und als Vorschau-Link zeigen. Verwenden, sobald bei einem Issue mit sichtbarer Änderung die Seite steht und die Tests vorher rot waren.
---

# Vorschau: das Ergebnis zeigen, bevor geprüft wird

Wann sie nötig ist: `CLAUDE.md`, Ablauf je Aufgabe Nr. 5. Hier steht nur der Handgriff.

## 1. Fälle wählen

Aus den Szenarien die Fälle, in denen die Seite anders aussieht: je betroffener Seite und Zustand (z. B. mit und ohne Termin der nächsten Fahrt) einer, in iPhone-Größe (390 × 844), bei Bedarf zusätzlich in Rechnergröße.

## 2. Erzeugen

- **Bildschirmfotos:** mit Playwright gegen den lokalen Bau der Seite mit erfundenen Angaben, je Fall ein Bild, gesammelt in einer HTML-Datei `lokal/vorschau-<nummer>.html` (git ignoriert `lokal/`). Die Datei öffnet sich mit Doppelklick und lädt nichts von fremden Servern.
- **Vorschau-Link:** GitHub baut zu jedem Pull Request eine eigene Vorschau-Adresse, getrennt von der echten Seite (Adresse und Ablauf: `docs/betrieb.md`). Dafür den Pull Request als Entwurf schon jetzt anlegen. So kann Sebastian es auf dem eigenen iPhone ausprobieren. Die Vorschau hat keine Schlüssel (#77): Anmeldung zur Fahrt und Speichern in `/redaktion` gehen dort nicht; das gehört zu „was die Vorschau nicht zeigt“.

## 3. Zeigen

Den Stand committen (Tests liegen schon als eigener Commit davor). Dann Kommentar „Vorschau (Datum)“ ins Issue: gezeigte Fälle, Kennung des Commits, Dateipfad bzw. Link, was die Vorschau nicht zeigt, „wartet auf Sebastian“. Sebastian die Datei und den Link schicken und auf seine Antwort warten.

## 4. Antwort festhalten

In denselben Kommentar: Sebastians Anmerkungen wörtlich, was daraus wurde, die neue Kennung, sein Okay wörtlich. Ändert eine Anmerkung ein Szenario, gilt `CLAUDE.md`, „Neuer Inhalt zu einem geklärten Issue“. Der Pull Request verlinkt den Kommentar.
