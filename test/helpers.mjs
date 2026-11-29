// Compiles the TypeScript modules under test to plain ESM so node:test can import them. No network.
import { build } from 'esbuild';

await build({
  entryPoints: {
    engine: 'src/engine.ts',
    util: 'src/util.ts',
    openMeteo: 'src/openMeteo.ts',
    ai: 'src/ai.ts',
    storage: 'src/storage.ts',
  },
  bundle: true,
  format: 'esm',
  outdir: 'test/.build',
  logLevel: 'silent',
  sourcemap: 'inline',
});

export const E = await import('./.build/engine.js');
export const U = await import('./.build/util.js');
export const M = await import('./.build/openMeteo.js');
export const A = await import('./.build/ai.js');
export const S = await import('./.build/storage.js');
export const hh = (over = {}) => ({ vulnerable: false, wfh: false, transit: false, biomass: false, ...over });

/** Replaces globalThis.fetch for one test. `handler(url, init)` returns a Response-like object. */
export function stubFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init);
  };
  return { calls, restore: () => (globalThis.fetch = original) };
}
export const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
