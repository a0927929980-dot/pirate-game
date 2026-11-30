import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const delivery = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const captures = readdirSync(new URL('./screenshots/', import.meta.url), { withFileTypes: true })
  .filter(item => !item.name.startsWith('.'));
if (captures.length < 3 || captures.length > 4 ||
    !captures.every(item => item.isFile() && /^[A-Za-z0-9_][A-Za-z0-9_.-]*\.(png|jpe?g)$/i.test(item.name))) {
  throw new Error('Hand-in stopped: screenshots/ requires 3 or 4 real browser PNG/JPEG captures. Run the Chrome acceptance first.');
}
mkdirSync(delivery, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const source = fileURLToPath(new URL('./' + part + '/', import.meta.url));
  cpSync(source, resolve(delivery, part), { recursive: true });
}
const dossier = buildDossier(delivery, {
  screenshots: { max_bytes: 256 * 1024, max: 4 },
  game_max_files: 993, game_path_max_bytes: 1000,
  game_max_bytes: 48 * 1024 * 1024, text_max_bytes: 160 * 1024
});
writeFileSync(resolve(delivery, 'dossier.json'), dossier);
