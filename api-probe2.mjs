import { spawn, spawnSync } from 'node:child_process';
const port = 8820;
const base = `http://127.0.0.1:${port}`;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const server = spawn(npx, ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1'], { cwd: "C:/Users/Rishit/KitchenCare", stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, shell: process.platform === 'win32' });
let log = '';
server.stdout.on('data', (c) => { log += c; });
server.stderr.on('data', (c) => { log += c; });
const stop = () => { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); else server.kill('SIGTERM'); };
async function wait(timeoutMs = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) return r; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}
const out = [];
try {
  const h = await wait();
  if (!h) { out.push('SERVER_NOT_READY'); }
  else {
    out.push('health: ' + JSON.stringify(await h.json()));
    const reg = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'x@example.com', password: 'password123' }) });
    out.push('register: ' + reg.status + ' ' + JSON.stringify(await reg.json()));
    const me = await fetch(`${base}/api/me`, { headers: { 'Content-Type': 'application/json' } });
    out.push('me: ' + me.status + ' ' + JSON.stringify(await me.json()));
    const del = await fetch(`${base}/api/account/delete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'password123' }) });
    out.push('delete: ' + del.status + ' ' + JSON.stringify(await del.json()));
    const exp = await fetch(`${base}/api/me/export`, { headers: { 'Content-Type': 'application/json' } });
    out.push('export: ' + exp.status);
  }
} finally { stop(); }
console.log(out.join('\n'));
