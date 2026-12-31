// Test server for the app. Only src/ is given out: photos and logs stay on this computer.
// npm start          this computer only
// npm run start:lan  also phones on the same Wi-Fi
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./src', import.meta.url)), PORT = Number(process.env.PORT ?? 4173);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };

export function fileFor(url) {
  let path;
  try { path = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  if (path.split(/[\\/]/).includes('..')) return null;
  const file = resolve(join(ROOT, path === '/' ? 'index.html' : path));
  return file.startsWith(ROOT + sep) ? file : null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lan = process.argv.includes('--lan');
  createServer(async (req, res) => {
    const file = fileFor(req.url);
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPE[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  }).listen(PORT, lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`http://localhost:${PORT}`);
    if (lan) for (const n of Object.values(networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`http://${n.address}:${PORT}`);
  });
}
