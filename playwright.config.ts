import { defineConfig, devices } from '@playwright/test';

/** Rauchtests mit WebKit (Safari-Technik) in iPhone-Größe gegen den fertigen Bau der Seite (CONTRIBUTING.md, Abschnitt 3). */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4321',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'iphone-webkit',
      use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
    },
  ],
  // Gegen den Bau statt gegen den Entwicklungsserver, damit genau das geprüft wird, was veröffentlicht wird; gebaut
  // mit erfundenen statt der echten Abschnitte, damit Änderungen unter /redaktion keinen Test rot machen (#41).
  webServer: {
    command: 'node tests/support/test-site.ts',
    url: 'http://127.0.0.1:4321',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
