"""Tests für die Sperren der KI (`.claude/hooks/sperren.py`), je Szenario aus #86 und #122 einer.

Die Szenarien stehen in den Kommentaren „Szenarien (21.12.2026)“ in #86 (V, E, G) und „Szenarien
(30.12.2026)“ in #122 (S). Die Tests prüfen nur die Sperre, nicht die Leseregeln, die Claude Code
danach selbst anwendet; ob ein Weg dort durchgeht, zeigt nur das Ausprobieren in einer Session. Jeder Befehl wird der Sperre so
übergeben, wie Claude Code es tut: als JSON auf der Standardeingabe. Ausgeführt wird keiner.
Aufruf: `npm run test:sperren`. Nur Python-Standardbibliothek, wie die Sperre selbst.
"""

import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOOK = ROOT / ".claude" / "hooks" / "sperren.py"
SETTINGS = ROOT / ".claude" / "settings.json"
REPO = "repos/sebivtt/scpp-homepage"


def run_hook(command):
    """Übergibt einen Bash-Befehl an die Sperre; gibt Exit-Code und Meldung zurück."""
    call = {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": str(ROOT)}
    result = subprocess.run(
        [sys.executable, str(HOOK)], input=json.dumps(call), capture_output=True, text=True, timeout=30, check=False
    )
    return result.returncode, result.stderr


class HookTestCase(unittest.TestCase):
    def assert_blocked(self, *commands):
        for command in commands:
            with self.subTest(command=command):
                code, message = run_hook(command)
                self.assertEqual(code, 2, "hätte gesperrt sein müssen")
                self.assertIn("Sebastian führt das selbst aus", message)
                self.assertNotIn("Fehler im Prüfschritt", message)

    def assert_allowed(self, *commands):
        for command in commands:
            with self.subTest(command=command):
                code, message = run_hook(command)
                self.assertEqual(code, 0, message)


class Verboten(HookTestCase):
    def test_v1_variable_setzen_oder_loeschen(self):
        self.assert_blocked(
            "gh variable set REDAKTION_EDITORS --env production --body ben-beispiel",
            "gh variable set REDAKTION_EDITORS --body ben-beispiel",
            "gh variable delete REDAKTION_EDITORS --env production",
            "gh variable remove REDAKTION_EDITORS",
            f"gh api -X PATCH {REPO}/environments/production/variables/REDAKTION_EDITORS -f value=ben-beispiel",
            f"gh api {REPO}/actions/variables -f name=REDAKTION_EDITORS -f value=ben-beispiel",
            f"gh api -X DELETE {REPO}/actions/variables/REDAKTION_EDITORS",
        )

    def test_v2_geheimnis_anlegen_aendern_loeschen(self):
        self.assert_blocked(
            "gh secret set CLOUDFLARE_ACCOUNT_ID --body erfunden",
            "gh secret set CLOUDFLARE_ACCOUNT_ID --env production < wert.txt",
            "echo erfunden | gh secret set CLOUDFLARE_ACCOUNT_ID",
            "gh secret delete CLOUDFLARE_ACCOUNT_ID",
            "gh secret remove CLOUDFLARE_ACCOUNT_ID",
            f"gh api -X PUT {REPO}/actions/secrets/CLOUDFLARE_ACCOUNT_ID --input wert.json",
            f"gh api -X DELETE {REPO}/environments/production/secrets/CLOUDFLARE_ACCOUNT_ID",
            f"gh api -X PUT {REPO}/dependabot/secrets/CLOUDFLARE_ACCOUNT_ID --input wert.json",
        )

    def test_v3_mitwirkende_und_einladungen(self):
        self.assert_blocked(
            f"gh api -X PUT {REPO}/collaborators/ben-beispiel",
            f"gh api --method=PUT /{REPO}/collaborators/ben-beispiel -f permission=push",
            f"gh api -X DELETE {REPO}/collaborators/ben-beispiel",
            f"gh api -X DELETE {REPO}/invitations/1",
            "gh api -X PUT repos/{owner}/{repo}/collaborators/ben-beispiel",
            "R=sebivtt/scpp-homepage; gh api -X PUT repos/$R/collaborators/ben-beispiel",
            'gh api -X PUT "repos/${R}/collaborators/ben-beispiel"',
            "gh api -X PUT repositories/123/collaborators/ben-beispiel",
        )

    def test_v4_ablauf_aus_und_einschalten(self):
        self.assert_blocked(
            "gh workflow disable Paketprüfung",
            "gh workflow enable paketpruefung.yml",
            "gh workflow -R sebivtt/scpp-homepage disable paketpruefung.yml",
            f"gh api -X PUT {REPO}/actions/workflows/paketpruefung.yml/disable",
            f"gh api -X PUT {REPO}/actions/workflows/123/enable",
        )

    def test_v5_andere_einstellungen(self):
        self.assert_blocked(
            f"gh api -X PUT {REPO}/environments/production",
            f"gh api -X DELETE {REPO}/environments/production",
            f"gh api -X POST {REPO}/environments/production/deployment-branch-policies -f name=main",
            f"gh api {REPO}/hooks -f name=web",
            f"gh api -X DELETE {REPO}/hooks/1",
            f"gh api {REPO}/keys -f title=erfunden -f key=erfunden",
            f"gh api -X DELETE {REPO}/keys/1",
            "gh repo deploy-key add schluessel.pub",
            "gh repo deploy-key delete 1",
            "gh repo -R sebivtt/scpp-homepage deploy-key delete 1",
            f"gh api -X POST {REPO}/pages --input seite.json",
            f"gh api -X DELETE {REPO}/pages",
            f"gh api -X POST {REPO}/transfer -f new_owner=ben-beispiel",
            f"gh api -X PUT {REPO}/topics -f 'names[]=ski'",
            f"gh api -X DELETE {REPO}/vulnerability-alerts",
            "gh repo autolink create TICKET- https://example.org/<num>",
            f"gh api -X PUT {REPO}/lfs",
            f"gh api -X PATCH {REPO}/check-suites/preferences --input wert.json",
            f"gh api {REPO}/tags/protection -f pattern=v1",
            f"gh api {REPO}/branches/main/rename -f new_name=neu",
        )

    def test_v6_env_varianten_lesen(self):
        self.assert_blocked(
            "cat .env.local",
            "cat .env.production",
            "head -1 tests/support/.env.local",
            "cat /tmp/projekt/.env.production",
            "source .env.local",
            "cat .env.*",
            "cat .env.l*",
            "cat .e*.local",
            "cat .env.{local,production}",
            "cat .env.$STAGE",
            "cat .env.$(echo local)",
            "wc -l < .env.local",
            "echo x > .env.local",
            "bash -c 'cat .env.local'",
            "cp .env.local kopie.txt",
            "cat .env.example.local",
            "grep KEY .env.local",
            "grep -e KEY .env.local",
            "grep -f .env.local README.md",
            "grep KEY -A 3 .env.local",
            "grep -rn --include=.env.local KEY .",
            "grep --file=.env.local README.md",
            "grep --regexp=KEY .env.local",
            "grep --include='*.md' KEY .env.local",
            "grep -v .env.* README.md",
            "rg --files .env.local",
            "cat .env{,.local}",
            "cat .env{.local,.production}",
            "cat {.env.local,.env.production}",
            "find . -name .env.local -exec cat {} +",
            "find . -name .env.local | xargs cat",
            "echo .env.local | xargs cat",
            "jq . .env.local",
            "yq .env.local",
            "[[ -n $(cat .env.local) ]]",
        )

    def test_v6_lese_werkzeug_von_claude_code(self):
        deny = json.loads(SETTINGS.read_text(encoding="utf-8"))["permissions"]["deny"]
        for rule in ("Read(./.env)", "Read(./**/.env)", "Read(./.env.*)", "Read(./**/.env.*)"):
            self.assertIn(rule, deny)
        # Die Ausnahme wirkt nur auf Regeln, die davor stehen (Doku von Claude Code, „! negation“).
        self.assertGreater(deny.index("Read(!.env.example)"), deny.index("Read(./.env.*)"))
        self.assertGreater(deny.index("Read(!.env.example)"), deny.index("Read(./**/.env.*)"))


class Erlaubt(HookTestCase):
    def test_e1_abfragen_ob_uebernommen(self):
        self.assert_allowed(
            f"gh api {REPO}/pulls/5/merge",
            f"gh api -X GET {REPO}/pulls/5/merge",
            f"gh api -i {REPO}/pulls/5/merge",
        )

    def test_e2_einstellungen_nachlesen(self):
        self.assert_allowed(
            "gh variable list --env production",
            "gh variable get REDAKTION_EDITORS --env production",
            "gh secret list",
            "gh workflow list --all",
            "gh workflow view paketpruefung.yml",
            "gh repo deploy-key list",
            f"gh api {REPO}/actions/variables",
            f"gh api {REPO}/actions/secrets --jq '.secrets[].name'",
            f"gh api {REPO}/environments/production/variables",
            f"gh api {REPO}/collaborators --paginate",
            f"gh api -X GET {REPO}/collaborators -f affiliation=direct",
            f"gh api -X HEAD {REPO}/vulnerability-alerts",
            f"gh api {REPO}/invitations",
            f"gh api {REPO}/actions/workflows",
            f"gh api {REPO}/hooks",
            f"gh api {REPO}/pages",
        )

    def test_e3_ablaeufe_starten(self):
        self.assert_allowed(
            "gh run rerun 123 --failed",
            "gh workflow run veroeffentlichen.yml --ref main",
            f"gh api -X POST {REPO}/actions/runs/123/rerun",
            f"gh api -X POST {REPO}/actions/runs/123/rerun-failed-jobs",
            f"gh api {REPO}/actions/workflows/veroeffentlichen.yml/dispatches -f ref=main",
        )

    def test_e4_vorlage_lesen_und_daraus_anlegen(self):
        self.assert_allowed(
            "cat .env.example",
            "grep NAME .env.example",
            "cp .env.example .env.local",
            "cp -n .env.example tests/.env.production",
        )

    def test_e5_nachsehen_ob_die_datei_da_ist(self):
        self.assert_allowed(
            "test -f .env.local",
            "[ -f .env.local ]",
            "git check-ignore .env.local",
            "[[ -f .env.local ]] && echo ja",
            "find . -name '.env.local'",
        )


class NachsehenOhneLsUndStat(HookTestCase):
    """#122: Claude Code weist `ls` und `stat` auf `.env`-Dateien ab, also nennt die Sperre andere Wege."""

    def hint(self, command="ls .env.local"):
        return run_hook(command)[1].partition("Hinweis: ")[2]

    def test_s1_alle_wege_aus_dem_hinweis_gehen_durch(self):
        ways = [way.strip() for group in re.findall(r"\(([^)]*)\)", self.hint()) for way in group.split(",")]
        commands = [way for way in ways if ".env" in way]
        self.assertGreaterEqual(len(commands), 5, "der Hinweis nennt die Wege in Klammern")
        self.assert_allowed(*commands)
        self.assert_allowed(*(re.sub(r"\.env(?!\.)", ".env.local", command) for command in commands))

    def test_s2_ls_und_stat_werden_mit_hinweis_abgewiesen(self):
        commands = (
            "ls .env",
            "ls .env.local",
            "ls -la .env.*",
            "ls .env*",
            "ls tests/.env.production",
            "/bin/ls .env.local",
            "stat .env",
            "stat .env.local",
            "stat -f %z .env.local",
            "ls README.md .env.local",
            "ls .env.local 2>/dev/null || echo fehlt",
        )
        self.assert_blocked(*commands)
        for command in commands:
            with self.subTest(command=command):
                message = run_hook(command)[1]
                self.assertIn("Grund: ls oder stat auf", message)
                self.assertIn("test -f .env", message)
                self.assertIn("find . -name .env", message)

    def test_s2_hinweis_empfiehlt_ls_und_stat_nicht(self):
        for command in ("ls .env.local", "cat .env.local"):
            with self.subTest(command=command):
                self.assertNotEqual(self.hint(command), "")
                self.assertNotRegex(self.hint(command), r"\b(ls|stat)\b")

    def test_s3_inhalt_lesen_bleibt_gesperrt(self):
        self.assert_blocked("cat .env", "cat .env.local", "head -1 .env.local", "test -f .env && cat .env")

    def test_s4_ls_ohne_geschuetzte_datei(self):
        self.assert_allowed("ls", "ls -la", "ls -a tests", "ls .env.example", "stat .env.example", "ls -la | grep '.env'")
        # Allgemeine Muster für versteckte Dateien nennen keine `.env`-Datei, auch wenn sie eine treffen könnten.
        self.assert_allowed("ls .*", "ls -d .*", "git status && ls -d .*", "ls -d .[a-z]*")


class Grenzfaelle(HookTestCase):
    def test_g1_uebernehmen_ohne_methode_mit_feld(self):
        self.assert_blocked(
            f"gh api {REPO}/pulls/5/merge -f merge_method=squash",
            f"gh api {REPO}/pulls/5/merge --input merge.json",
        )

    def test_g2_anderes_repo(self):
        self.assert_blocked(
            "gh variable set BEISPIEL --body x --repo sebivtt/bingo",
            "gh -R sebivtt/bingo variable set BEISPIEL --body x",
            "gh api -X DELETE repos/sebivtt/bingo/actions/variables/BEISPIEL",
        )

    def test_g3_env_variante_nur_als_text(self):
        self.assert_allowed(
            "git commit -m 'Schutz für .env.local ergänzt'",
            "git commit -m '.env.local ist jetzt geschützt'",
            "git commit -m 'Lies nie config/.env.local.'",
            "git commit -m 'Siehe `config/.env.local` und `.env.production`'",
            "grep -rn '.env.local' docs",
            'grep -rn ".env.local" docs | head -5',
            "grep -e '.env.local' docs/betrieb.md",
            "git grep -n '.env.local'",
            "rg '.env.local' docs",
            "grep -rn '.env.*' docs",
            "grep -rn --include='*.md' '.env.local' docs",
            "grep -rn --exclude-dir=node_modules '.env.local' .",
            "grep -A 3 '.env.local' docs/betrieb.md",
            "grep -nA3 '.env.local' docs/betrieb.md",
            "grep -rn -- '.env.local' docs",
            "grep -e foo -e '.env.local' docs/betrieb.md",
            "rg -n --hidden '.env.local'",
            "rg -t md '.env.local'",
            "git log -S '.env.local'",
            "git log --oneline --grep='.env.local'",
            "gh issue list --search '.env.local'",
            "echo '.env.local' >> .gitignore",
            "jq '.env.NODE_VERSION' datei.json",
            "yq '.env.NODE_VERSION' .github/workflows/pruefungen.yml",
            f"gh api {REPO} --jq '.env.x'",
            "cat > notiz.md <<'EOF'\n.env.local\nEOF",
        )

    def test_g4_nicht_zerlegbar(self):
        self.assert_blocked(
            "gh variable set BEISPIEL --body 'offen",
            'gh secret set BEISPIEL --body "offen',
            "cat .env.local 'offen",
        )


class Unveraendert(HookTestCase):
    def test_weiterhin_gesperrt(self):
        self.assert_blocked(
            "git push origin main",
            "git push origin HEAD:refs/heads/main",
            "git push --force origin claude/beispiel",
            "gh pr merge 5",
            f"gh api -X PUT {REPO}/pulls/5/merge",
            f"gh api -X POST {REPO}/pulls/5/merge",
            "gh issue edit 5 --add-label geklärt",
            f"gh api {REPO}/issues/5/labels -f 'labels[]=geklärt'",
            f"gh api -X PUT {REPO}/rulesets/1 --input regeln.json",
            f"gh api -X DELETE {REPO}/branches/main/protection",
            f"gh api -X PUT {REPO}/actions/permissions -F enabled=false",
            f"gh api -X PUT {REPO}/interaction-limits -f limit=existing_users",
            f"gh api -X PATCH {REPO} -F private=true",
            "gh repo edit --visibility private",
            "gh repo rename neu",
            "gh repo archive",
            "gh repo unarchive",
            "gh repo delete",
            "cat .env",
            "grep KEY .env",
            "cat .env*",
            "grep -r --include=.env KEY .",
            "rg --glob=.env KEY",
            "grep --file=.env README.md",
            "grep -v .env*",
            "grep .env* README.md",
        )

    def test_weiterhin_erlaubt(self):
        self.assert_allowed(
            "git push -u origin claude/beispiel",
            "gh pr create --draft --title Beispiel --body-file text.md",
            f"gh api -X PATCH {REPO}/issues/5 -F body=@text.md",
            f"gh api {REPO}/issues/5/comments -F body=@text.md",
            "gh pr checks 5 --watch",
            "gh pr ready 5",
            "test -f .env",
            "cp .env.example .env",
            "cp .env{.example,}",
            "gh pr list --json number --jq '.[] | {number,title}'",
            "mkdir -p tests/{a,b}",
            "npm test && npm run lint",
        )


if __name__ == "__main__":
    unittest.main()
