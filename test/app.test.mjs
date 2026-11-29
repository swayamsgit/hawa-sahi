// Server-render smoke tests for the interface: structure and accessibility landmarks. Effects and browser APIs are not run here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
await build({
  entryPoints: { App: 'src/App.tsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  outdir: 'test/.build',
  logLevel: 'silent',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
});
const { App } = await import('./.build/App.js');
const html = renderToStaticMarkup(React.createElement(App));

test('renders one main landmark, one h1 and a working skip link', () => {
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<a class="skip-link" href="#main"[^>]*>Skip to main content<\/a>/);
  assert.match(html, /<main[^>]*id="main"/);
});
test('has labelled navigation and marks the current page', () => {
  assert.match(html, /<nav[^>]*aria-label="Sections"/);
  assert.match(html, /aria-current="page"/);
});
test('the day textarea has an accessible name and every icon svg is hidden from screen readers', () => {
  assert.match(html, /<textarea[^>]*aria-label="Your day"/);
  for (const svg of html.match(/<svg\b[^>]*>/g) || [])
    if (!/role="img"/.test(svg)) assert.match(svg, /aria-hidden="true"/, svg);
});
test('no unlabeled buttons, and no role=menu without menu items', () => {
  for (const b of html.match(/<button\b[^>]*>.*?<\/button>/g) || [])
    assert.ok(b.replace(/<[^>]+>/g, '').trim() || /aria-label=/.test(b), b);
  assert.ok(!/role="menu"/.test(html));
});
test('does not show a plan before the user builds one', () => {
  assert.ok(!html.includes('Illustrative sample'));
  assert.match(html, /Next: today/);
});
test('every external link opens safely', () => {
  for (const a of html.match(/<a\b[^>]*target="_blank"[^>]*>/g) || [])
    assert.match(a, /rel="noopener noreferrer"/);
});
