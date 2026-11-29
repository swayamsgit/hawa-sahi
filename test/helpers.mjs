// Compiles the TypeScript modules under test to plain ESM so node:test can import them. No network.
import { build } from 'esbuild';
await build({ entryPoints: { engine: 'src/engine.ts', util: 'src/util.ts' }, bundle: true, format: 'esm', outdir: 'test/.build', logLevel: 'silent', sourcemap: 'inline' });
export const E = await import('./.build/engine.js');
export const U = await import('./.build/util.js');
export const hh = (over = {}) => ({ vulnerable: false, wfh: false, transit: false, biomass: false, ...over });
