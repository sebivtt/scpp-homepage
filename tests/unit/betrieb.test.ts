// Betrieb (NFA-01, Issue #2): Vorschau je Pull Request, Veröffentlichen nach dem Übernehmen in main.
// Die Abläufe laufen nur auf GitHub mit echten Schlüsseln; hier wird geprüft, was in den Dateien steht.
// Vorbild: sebivtt/bingo, tests/unit/betrieb.test.ts (dort ohne Datenbank-Teile).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

/** Die Datei ohne reine Kommentarzeilen, damit Erklärungen nicht mitzählen. */
const withoutComments = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*(#|\/\/)/.test(line))
    .join('\n');

const preview = () => withoutComments(read('.github/workflows/vorschau.yml'));
const publish = () => withoutComments(read('.github/workflows/veroeffentlichen.yml'));

/** Stelle von `needle` im Text; schlägt fehl, wenn sie fehlt, damit ein Reihenfolge-Vergleich nicht mit -1 rechnet. */
function positionOf(text: string, needle: string) {
  const position = text.indexOf(needle);
  assert.ok(position >= 0, `„${needle}“ kommt vor`);
  return position;
}

type WranglerConfig = {
  name: string;
  main: string;
  workers_dev: boolean;
  preview_urls: boolean;
  routes: { pattern: string; custom_domain?: boolean }[];
  assets: { directory: string; binding: string; not_found_handling: string; run_worker_first: boolean };
  kv_namespaces?: { binding: string; id: string; preview_id?: string }[];
};
const wrangler = () => JSON.parse(withoutComments(read('wrangler.jsonc'))) as WranglerConfig;

describe('Vorschau je Pull Request', () => {
  it('läuft bei jedem Pull Request', () => {
    assert.match(preview(), /^on:\s*\n\s+pull_request:/m);
  });

  it('nutzt nur die Vorschau-Umgebung, nie die echte', () => {
    assert.ok(preview().includes('environment: preview'));
    assert.ok(!preview().includes('production'));
  });

  it('lädt die Seite nur als Vorschau mit fester Adresse je Pull Request hoch, ohne sie zu veröffentlichen', () => {
    assert.ok(preview().includes('--preview-alias pr-${{ github.event.pull_request.number }}'));
    assert.doesNotMatch(preview(), /wrangler deploy|command: deploy/);
  });

  it('meldet einen Fehler, wenn die Vorschau-Adresse nach dem Hochladen nicht die Seite zeigt', () => {
    const address = 'https://pr-${{ github.event.pull_request.number }}-scpp-homepage.scpisteundprosecco.workers.dev/';
    assert.ok(positionOf(preview(), 'versions upload') < positionOf(preview(), address));
    assert.ok(preview().includes('<title>Ski Club Piste&amp;Prosecco</title>'));
  });

  it('zeigt nie echte Angaben für das Impressum (S6)', () => {
    assert.doesNotMatch(preview(), /IMPRINT_/);
  });

  it('läuft nicht für Pull Requests aus fremden Kopien des Repos', () => {
    assert.ok(preview().includes('github.event.pull_request.head.repo.full_name == github.repository'));
  });
});

describe('Veröffentlichen nach dem Übernehmen in main', () => {
  it('startet erst, wenn die Prüfungen auf main grün sind', () => {
    assert.match(publish(), /workflow_run:\s*\n\s+workflows: \[Prüfungen\]/);
    assert.ok(publish().includes('branches: [main]'));
    assert.ok(publish().includes("github.event.workflow_run.conclusion == 'success'"));
  });

  it('baut genau den geprüften Stand', () => {
    assert.ok(publish().includes('ref: ${{ github.event.workflow_run.head_sha }}'));
  });

  it('nutzt die echte Umgebung, nie die Vorschau-Umgebung', () => {
    assert.ok(publish().includes('environment: production'));
    assert.ok(!publish().includes('environment: preview'));
  });

  it('veröffentlicht keinen älteren Stand, wenn main inzwischen weiter ist', () => {
    assert.ok(positionOf(publish(), 'git ls-remote origin refs/heads/main') < positionOf(publish(), 'command: deploy'));
    const guarded = publish().split("steps.current.outputs.latest == 'true'").length - 1;
    assert.ok(guarded >= 3, 'Installieren, Bauen und Veröffentlichen sind an die Prüfung gebunden');
  });

  it('setzt beim Bauen Name, Anschrift und Kontakt aus der Umgebung production ein und verlangt sie (REC-01, S9)', () => {
    const build = publish().slice(positionOf(publish(), 'name: Seite bauen'), positionOf(publish(), 'name: Seite veröffentlichen'));
    for (const variable of ['IMPRINT_NAME', 'IMPRINT_ADDRESS', 'IMPRINT_EMAIL']) {
      assert.ok(build.includes(`${variable}: ${'${{'} vars.${variable} }}`), variable);
    }
    assert.ok(build.includes("IMPRINT_REQUIRED: 'true'"));
  });

  it('gibt die Liste der Mitpflegenden aus der Umgebung production an das Programm bei Cloudflare, auch wenn sie leer ist (#43, S5)', () => {
    const deploy = publish().slice(positionOf(publish(), 'name: Seite veröffentlichen'));
    // Ohne Platzhalter bräche wrangler-action bei leerer Liste ab; „-“ ist kein GitHub-Name und zählt nicht.
    assert.ok(deploy.includes(`REDAKTION_EDITORS: ${'${{'} vars.REDAKTION_EDITORS || '-' }}`));
    assert.match(deploy, /vars: \|?\s*REDAKTION_EDITORS/);
    assert.doesNotMatch(preview(), /REDAKTION_EDITORS/);
  });

  it('veröffentlicht nie zwei Fassungen gleichzeitig', () => {
    assert.match(publish(), /concurrency:\s*\n\s+group: production\s*\n\s+cancel-in-progress: false/);
  });
});

describe('Hosting bei Cloudflare', () => {
  it('läuft unter der Hauptadresse und unter www (das umleitet), nie unter bingo', () => {
    assert.deepEqual(wrangler().routes, [
      { pattern: 'scpisteundprosecco.de', custom_domain: true },
      { pattern: 'www.scpisteundprosecco.de', custom_domain: true },
    ]);
  });

  it('ist im Betrieb nur unter der eigenen Adresse erreichbar, Vorschauen unter eigenen Adressen', () => {
    assert.equal(wrangler().name, 'scpp-homepage');
    assert.equal(wrangler().workers_dev, false);
    assert.equal(wrangler().preview_urls, true);
  });

  it('/impressum und /datenschutz antworten ohne Umweg über einen Schrägstrich am Ende (Bingo verlinkt darauf, #3)', () => {
    // Cloudflare leitet bei Ordnern (impressum/index.html) /impressum auf /impressum/ um; bei impressum.html nicht.
    assert.match(read('astro.config.mjs'), /build:\s*\{\s*format:\s*'file'/);
  });

  it('liefert die gebaute Seite aus, zeigt bei unbekannten Pfaden die Fehlerseite und prüft vorher auf www', () => {
    assert.equal(wrangler().main, 'src/worker.ts');
    assert.deepEqual(wrangler().assets, {
      directory: './dist',
      binding: 'ASSETS',
      not_found_handling: '404-page',
      run_worker_first: true,
    });
  });

  it('gibt dem Programm den Speicher der Anmeldung zur Fahrt, Vorschauen denselben (#34, Schritt F1)', () => {
    // Kennung aus Sebastians Kommentar am Pull Request #40 (07.12.2026); preview_id gilt nur für `wrangler dev`,
    // Vorschauen unter workers.dev sind Fassungen desselben Workers und nutzen denselben Speicher.
    assert.deepEqual(wrangler().kv_namespaces, [{ binding: 'REGISTRATION_STORE', id: '1adbf790fa974310b1c70df0f304b1a7' }]);
  });
});
