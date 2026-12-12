// Rauchtests zu Mitpflegenden ohne Schreibrecht (Issue #43) mit WebKit in iPhone-Größe: Wer auf der Liste steht,
// speichert über das Programm bei Cloudflare; alle anderen außer Sebastian sehen die Meldung. Szenarien S1, S2, S5 und
// S6 aus #43, Kommentar „Szenarien (07.12.2026)“; die Regeln dahinter prüft tests/unit/redaktion-ohne-schreibrecht.test.ts.
// GitHub ist nachgebaut; alle Personen und Texte sind erfunden (#41).
import { expect, test } from '@playwright/test';
import { createFakeGitHub } from '../support/fake-github.ts';
import { card, expectTitles, openAs, repoFiles, save, savedFiles, startTitles, textField } from '../support/redaktion-page.ts';

const notUnlocked = (login: string) =>
  `Dein GitHub-Konto „${login}“ ist nicht zum Bearbeiten freigeschaltet. Melde dich bei kontakt@scpisteundprosecco.de.`;

test('S1: Carla steht auf der Liste, hat kein Schreibrecht im Repo und speichert einen Vorschlag', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-carla', 'carla-beispiel');
  await expectTitles(page, startTitles);
  await textField(card(page, 0)).fill('Neuer Text von Carla.');
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
  expect(Object.values(savedFiles(fake)).some((text) => text.includes('Neuer Text von Carla.'))).toBe(true);
  expect(fake.writes.filter((entry) => entry.startsWith('carla-beispiel '))).toEqual([]);
});

test('S2: Ben steht nicht auf der Liste und sieht nach der Anmeldung die Meldung, keine Texte', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-ben', 'anna-beispiel');
  await expect(page.getByRole('alert')).toHaveText(notUnlocked('ben-beispiel'));
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Speichern' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible();
  expect(fake.writes).toEqual([]);
});

test('S5: Anna wird während der Arbeit von der Liste genommen; beim Speichern sieht sie die Meldung, ihr Text bleibt stehen', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  const routing = await openAs(page, fake, 'token-anna', 'anna-beispiel');
  await expectTitles(page, startTitles);
  await textField(card(page, 0)).fill('Annas neuer Text.');
  routing.setEditors('dirk-beispiel');
  await save(page);
  await expect(page.getByRole('status')).toHaveText(notUnlocked('anna-beispiel'));
  await expect(textField(card(page, 0))).toHaveValue('Annas neuer Text.');
  expect(fake.writes).toEqual([]);
  expect(fake.openPulls()).toEqual([]);
});

test('S6: Ohne Liste bearbeitet Sebastian wie bisher', async ({ page }) => {
  const fake = createFakeGitHub(repoFiles());
  await openAs(page, fake, 'token-sebastian', '-');
  await expectTitles(page, startTitles);
  await textField(card(page, 0)).fill('Text von Sebastian.');
  await save(page);
  await expect(page.getByRole('status')).toContainText('Gespeichert');
});
