// Bescheid an Sebastian, wenn der offene Vorschlag aus /redaktion nicht mehr zu main passt (Issue #42, S5 aus dem
// Kommentar „Szenarien (07.12.2026)“). Geprüft werden die Regel gegen das nachgebaute GitHub und, was in der Datei des
// Ablaufs steht. Den echten Lauf und die Mail von GitHub gibt es erst auf GitHub nach dem Übernehmen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { moveSection, planChanges, sectionsFromFiles } from '../../src/lib/redaktion/editor.ts';
import { checkProposal, createApi, loadState, saveChanges } from '../../src/lib/redaktion/github.ts';
import { createFakeGitHub, type FakeGitHub } from '../support/fake-github.ts';
import { sectionFile, testSectionFiles } from '../support/site-copy.ts';

const root = join(import.meta.dirname, '..', '..');
const WILLKOMMEN = 'src/content/sections/willkommen.md';
const TESTFAHRT = 'src/content/sections/testfahrt.md';

const repoFiles = () => Object.fromEntries(Object.entries(testSectionFiles()).map(([name, content]) => [`src/content/sections/${name}`, content]));
const api = (fake: FakeGitHub, token: string) => createApi(token, (input, init) => fake.handle(new Request(input, init)));

/** Anna speichert eine Änderung an „Willkommen“; der Vorschlag bleibt offen. */
async function annaProposal(fake: FakeGitHub) {
  const anna = api(fake, 'token-anna');
  const state = await loadState(anna);
  assert.ok(state.access);
  const list = sectionsFromFiles(state.files);
  list[0].body = 'Annas Text.';
  assert.equal((await saveChanges(anna, state.base, planChanges(list, state.files), state.login)).status, 'saved');
}

describe('Bescheid, wenn der offene Vorschlag nicht mehr passt (#42, S5)', () => {
  it('S5: Ändert ein Pull Request online denselben Text wie Annas Vorschlag, meldet die Prüfung den Abschnitt, ohne etwas zu schreiben', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake);
    fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von der Seite.'));
    const before = fake.requests.length;
    const branch = fake.openPulls()[0].head.ref;
    const files = fake.filesOn(branch);
    assert.deepEqual(await checkProposal(api(fake, 'token-erika')), ['Willkommen']);
    assert.deepEqual(fake.requests.slice(before).filter((request) => !request.startsWith('GET')), []);
    assert.deepEqual(fake.filesOn(branch), files);
  });

  it('ändert der Pull Request online einen anderen Abschnitt, ist alles in Ordnung (S1)', async () => {
    const fake = createFakeGitHub(repoFiles());
    await annaProposal(fake);
    fake.changeMain(TESTFAHRT, sectionFile('Testfahrt 2099', 20, 'Neuer Text von der Seite.'));
    assert.deepEqual(await checkProposal(api(fake, 'token-erika')), []);
  });

  it('Befund 2 der Prüfung: Anna sortiert um, online ändert sich eine Überschrift: Git sähe einen Konflikt, also meldet die Prüfung den Abschnitt', async () => {
    const fake = createFakeGitHub(repoFiles());
    const anna = api(fake, 'token-anna');
    const state = await loadState(anna);
    assert.ok(state.access);
    const list = sectionsFromFiles(state.files);
    const moved = moveSection(list, list[1].key, -1);
    assert.equal((await saveChanges(anna, state.base, planChanges(moved, state.files), state.login)).status, 'saved');
    fake.changeMain(WILLKOMMEN, sectionFile('Willkommen im Testclub', 10, 'Wir sind ein erfundener Club für die Tests.\n\nMitfahren kann, wer eingeladen wird.'));
    assert.deepEqual(await checkProposal(api(fake, 'token-erika')), ['Willkommen im Testclub']);
  });

  it('ohne offenen Vorschlag ist alles in Ordnung', async () => {
    const fake = createFakeGitHub(repoFiles());
    fake.changeMain(WILLKOMMEN, sectionFile('Willkommen', 10, 'Text von der Seite.'));
    assert.deepEqual(await checkProposal(api(fake, 'token-erika')), []);
  });

  it('der Ablauf prüft nach jeder Änderung an main, darf nur lesen und wird bei einem Widerspruch rot', () => {
    const workflow = readFileSync(join(root, '.github/workflows/vorschlag-pruefen.yml'), 'utf8');
    assert.match(workflow, /^on:\n {2}push:\n {4}branches: \[main\]\n/m);
    assert.match(workflow, /^permissions:\n {2}contents: read\n {2}pull-requests: read\n\n/m);
    assert.doesNotMatch(workflow, /write/);
    assert.match(workflow, /run: node scripts\/vorschlag-pruefen\.ts/);
    const script = readFileSync(join(root, 'scripts/vorschlag-pruefen.ts'), 'utf8');
    assert.match(script, /checkProposal/);
    assert.match(script, /process\.exitCode = 1/);
  });
});
