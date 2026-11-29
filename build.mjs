import { build } from 'esbuild';
import fs from 'node:fs';
import { HEADERS } from './security-headers.mjs';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist');
await build({
  entryPoints: { app: 'src/main.tsx' },
  bundle: true,
  minify: true,
  outdir: 'dist',
  jsx: 'automatic',
  loader: { '.woff2': 'file' },
  assetNames: 'fonts/[name]-[hash]',
  define: { 'process.env.NODE_ENV': '"production"' },
});
// The Pages worker is bundled so worker/handler.mjs can stay a separate, testable module.
await build({
  entryPoints: ['_worker.js'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  outfile: 'dist/_worker.js',
});
fs.copyFileSync('index.html', 'dist/index.html');
for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']) fs.copyFileSync(f, 'dist/' + f);
fs.writeFileSync(
  'dist/_headers',
  '/*\n' +
    Object.entries(HEADERS)
      .map(([k, v]) => `  ${k}: ${v}`)
      .join('\n') +
    '\n',
);
