/**
 * Minimal local static server for the staged web build in deploy/public.
 *
 * It mirrors the deployed worker's routing: extensionless paths map to their
 * .html file, unknown paths fall back to index.html, and /version.json is
 * served as JSON. Useful for checking a release before deploying it.
 *
 * Usage: node scripts/serve-dist.mjs [port]
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.cwd(), 'deploy/public');
const port = Number(process.argv[2] ?? 4317);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function send(res, file, status = 200) {
  res.writeHead(status, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': extname(file) === '.html' ? 'no-store' : 'public, max-age=31536000, immutable',
  });
  createReadStream(file).pipe(res);
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  const pathname = decodeURIComponent(url.pathname);
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const direct = join(root, safe);

  if (existsSync(direct) && statSync(direct).isFile()) return send(res, direct);

  if (!/\.[a-z0-9]+$/i.test(pathname)) {
    const html = `${direct.replace(/\/$/, '')}.html`;
    if (existsSync(html)) return send(res, html);
  }

  const shell = join(root, 'index.html');
  if (existsSync(shell)) return send(res, shell);
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('not found');
}).listen(port, '127.0.0.1', () => {
  console.log(`serving ${root} at http://127.0.0.1:${port}`);
});
