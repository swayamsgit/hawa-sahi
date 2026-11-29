// Local server that mirrors the Pages deployment: static files from dist/, /api/* from the worker, and the same security headers.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import worker from './dist/_worker.js';
import { HEADERS } from './security-headers.mjs';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
const ASSETS = {
  fetch: async (req) => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/') p = '/index.html';
    const f = path.normalize(path.join('dist', p));
    if (!f.startsWith('dist' + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
      return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(f), {
      headers: { 'content-type': types[path.extname(f)] || 'application/octet-stream', ...HEADERS },
    });
  },
};
const port = Number(process.env.PORT) || 8788;
http
  .createServer(async (rq, rs) => {
    const b = [];
    for await (const c of rq) b.push(c);
    const r = await worker.fetch(
      new Request(`http://localhost:${port}` + rq.url, {
        method: rq.method,
        body: rq.method === 'POST' ? Buffer.concat(b) : undefined,
        headers: rq.headers,
      }),
      { ASSETS, GEMINI_API_KEY: process.env.GEMINI_API_KEY },
    );
    rs.writeHead(r.status, Object.fromEntries(r.headers));
    rs.end(Buffer.from(await r.arrayBuffer()));
  })
  .listen(port, () => console.log(`Hawa Sahi on http://localhost:${port}`));
