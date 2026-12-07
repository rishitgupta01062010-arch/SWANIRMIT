/**
 * Writes deploy/public/version.json from src/constants/build.ts.
 *
 * The deployed worker serves it at /version.json, so anyone can confirm which
 * release a URL is actually running without opening the app.
 *
 * Run: node scripts/write-version-json.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(resolve(root, 'src/constants/build.ts'), 'utf8');

function readConst(name) {
  const match = source.match(new RegExp(`export const ${name} = '([^']*)';`));
  if (!match) throw new Error(`Could not read ${name} from src/constants/build.ts`);
  return match[1];
}

const payload = {
  app: readConst('APP_NAME'),
  version: readConst('APP_VERSION'),
  buildId: readConst('BUILD_ID'),
  builtAt: readConst('BUILD_DATE'),
  channel: readConst('BUILD_CHANNEL_LABEL'),
  generatedAt: new Date().toISOString(),
};

const target = resolve(root, 'deploy/public/version.json');
writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log('wrote', target, payload);
