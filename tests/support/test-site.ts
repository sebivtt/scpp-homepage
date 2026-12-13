// Testseite für alle Rauchtests (playwright.config.ts, #41): baut eine Kopie der Seite mit den erfundenen Abschnitten
// (tests/support/site-copy.ts) und liefert sie unter http://127.0.0.1:4321 aus, bis Playwright den Server beendet.
// So bleiben die Rauchtests grün, egal was unter /redaktion an den echten Abschnitten geändert wird.
// Jede Datei kommt mit denselben Sicherheitsangaben wie im Betrieb (#50, src/lib/security-headers.ts): Im Betrieb setzt
// sie das Programm bei Cloudflare, das hier nicht läuft; deshalb setzt sie hier der Server von Astro.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCopy } from './site-copy.ts';

const build = buildCopy({});
if (build.status !== 0) {
  process.stderr.write(`Bau der Testseite fehlgeschlagen:\n${build.output}\n`);
  build.remove();
  process.exit(1);
}

// `--ignore-lock` hält den Server im Vordergrund; sonst startet Astro ihn unter einer KI im Hintergrund, und
// Playwright hält ihn für abgestürzt.
const astro = join(import.meta.dirname, '..', '..', 'node_modules', 'astro', 'bin', 'astro.mjs');
const copy = join(build.dist, '..');
writeFileSync(
  join(copy, 'astro.testseite.config.mjs'),
  [
    "import config from './astro.config.mjs';",
    "import { SECURITY_HEADERS } from './src/lib/security-headers.ts';",
    'export default { ...config, server: { headers: SECURITY_HEADERS } };',
  ].join('\n'),
);
const args = [astro, 'preview', '--config', 'astro.testseite.config.mjs', '--host', '127.0.0.1', '--port', '4321', '--ignore-lock'];
const server = spawn(process.execPath, args, {
  cwd: copy,
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => {
  build.remove();
  process.exit(code ?? 0);
});
