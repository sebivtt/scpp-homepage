// Prüft den Link „Zur Startseite“ am Ende einer Seite (#128), gemeinsam genutzt von den Rauchtests zur Anmeldung und zu
// Impressum und Datenschutz.
import { expect, type Page } from '@playwright/test';

/** Der Link im Inhalt der Seite; das Logo im Kopf zählt nicht. */
export const homeLink = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Zur Startseite', exact: true });

/** Aussehen des Links, soweit es ihn von einem Knopf unterscheidet. */
const look = (page: Page) =>
  homeLink(page).evaluate((element) => {
    const { backgroundColor, color, display, fontSize, fontWeight, padding, textDecorationLine } = getComputedStyle(element);
    return { backgroundColor, color, display, fontSize, fontWeight, padding, textDecorationLine };
  });

/**
 * Die geöffnete Seite endet mit „Zur Startseite“: genau einmal, in einer eigenen Zeile unter allem anderen, mit
 * demselben Aussehen wie auf der Fehlerseite, und ein Tipp führt zur Startseite. Danach ist die Startseite offen.
 */
export async function expectHomeLinkAtEnd(page: Page) {
  const origin = new URL(page.url()).origin;
  await expect(homeLink(page)).toHaveCount(1);
  await expect(homeLink(page)).toBeVisible();
  const last = page.getByRole('main').locator(':scope > *').last();
  await expect(last).toHaveText('Zur Startseite');
  const before = page.getByRole('main').locator(':scope > *').nth(-2);
  const bottom = await before.evaluate((element) => element.getBoundingClientRect().bottom);
  expect(await homeLink(page).evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThanOrEqual(bottom);

  const here = page.url();
  const linkLook = await look(page);
  await page.goto(`${origin}/gibt-es-nicht`);
  expect(linkLook).toEqual(await look(page));

  await page.goto(here);
  await homeLink(page).click();
  await expect(page).toHaveURL(`${origin}/`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Ski Club Piste&Prosecco');
}
