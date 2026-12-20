import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
const port = 8830;
const base = `http://127.0.0.1:${port}`;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const server = spawn(npx, ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1'], { cwd: 'deploy', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, shell: process.platform === 'win32' });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
async function wait() {
  const started = Date.now();
  while (Date.now() - started < 90000) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) return r; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}
const out = [];
try {
  const h = await wait();
  if (!h) out.push('SERVER_NOT_READY');
  else {
    const page = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] }).then((b) => b.newPage());
    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);
    out.push('welcome text: ' + (await page.locator('body').innerText()).slice(0, 200).replace(/\n/g, ' | '));
    const btn = page.getByRole('button', { name: /^Start Wellness Check$/ }).first();
    out.push('start button visible: ' + (await btn.count()));
    await btn.click();
    await page.waitForTimeout(2500);
    out.push('url: ' + page.url());
    out.push('body: ' + (await page.locator('body').innerText()).slice(0, 300).replace(/\n/g, ' | '));
  }
} finally {
  server.kill('SIGTERM');
}
console.log(out.join('\n'));
