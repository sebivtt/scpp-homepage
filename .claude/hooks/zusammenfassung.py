"""Erinnerung nach einer automatischen Zusammenfassung in Claude Code (`CLAUDE.md`, „Sessions“).

Claude Code ruft diese Datei beim Fortsetzen einer Sitzung auf (`.claude/settings.json`, Hook
`SessionStart` mit Auslöser `compact`). Nur bei `compact` gibt der Hook den Verweis aus; bei jedem
anderen Auslöser und bei kaputter Eingabe gibt er nichts aus. Er endet immer mit Exit 0.
"""

import contextlib
import json
import sys

HINWEIS = "Claude Code hat das Gespräch zusammengefasst. Weiter nach `CLAUDE.md`, „Sessions“."


def main():
    # Kaputte Eingabe darf nie eine Sitzung stören: dann keine Ausgabe, Exit 0.
    with contextlib.suppress(Exception):
        daten = json.load(sys.stdin)
        if isinstance(daten, dict) and daten.get("source") == "compact":
            sys.stdout.write(HINWEIS + "\n")


if __name__ == "__main__":
    main()
