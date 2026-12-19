/**
 * Starts a local Wrangler (workerd) dev server with a local D1 database, runs
 * server-tests/api.test.mjs against it, and stops the server.
 *
 * Prerequisite: deploy/public exists (run `bash scripts/prepare-deploy.sh`).
 * Run: node server-tests/run-api-tests.mjs
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const deployDir = resolve(root, 'deploy');
const port = Number(process.env.API_TEST_PORT || 8787);
const base = `http://127.0.0.1:${port}`;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

if (!existsSync(resolve(deployDir, 'public', 'index.html'))) {
  console.error('deploy/public/index.html is missing. Run: bash scripts/prepare-deploy.sh');
  process.exit(1);
}

const server = spawn(npx, ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1'], {
  cwd: deployDir,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
  shell: process.platform === 'win32',
});

let log = '';
server.stdout.on('data', (chunk) => {
  log += chunk.toString();
});
server.stderr.on('data', (chunk) => {
  log += chunk.toString();
});

function stopServer() {
  if (server.pid == null || server.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.kill('SIGTERM');
  }
}

async function waitForServer(timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (server.exitCode !== null) return false;
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return true;
    } catch {
      // not ready yet
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  return false;
}

let exitCode = 1;
try {
  const ready = await waitForServer(90000);
  if (!ready) {
    console.error('Wrangler dev server did not become ready.');
    console.error(log.slice(-4000));
  } else {
    const result = spawnSync(process.execPath, ['--test', resolve(here, 'api.test.mjs')], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, API_BASE: base },
    });
    exitCode = result.status ?? 1;
  }
} finally {
  stopServer();
}
process.exit(exitCode);
