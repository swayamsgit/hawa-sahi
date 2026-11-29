import { build } from 'esbuild'; import fs from 'node:fs';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist');
await build({ entryPoints: { app: 'src/main.tsx' }, bundle: true, minify: true, outdir: 'dist', jsx: 'automatic', loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]-[hash]', define: { 'process.env.NODE_ENV': '"production"' } });
fs.copyFileSync('index.html', 'dist/index.html'); fs.copyFileSync('_worker.js', 'dist/_worker.js');
for (const f of ['manifest.webmanifest','icon-192.png','icon-512.png']) fs.copyFileSync(f, 'dist/' + f);
fs.writeFileSync('dist/_headers', '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n');
