import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import esbuild from 'esbuild';

const root = resolve(import.meta.dirname, '..');

const TARGETS = {
  panel: {
    entryPoints: [resolve(root, 'src/panel/main.tsx')],
    outfile: resolve(root, 'panel/main.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    minify: true,
    jsx: 'automatic',
    target: ['es2022'],
  },
  page: {
    entryPoints: [resolve(root, 'src/page/main.tsx')],
    outfile: resolve(root, 'page/main.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    minify: true,
    jsx: 'automatic',
    target: ['es2022'],
  },
  service: {
    entryPoints: [resolve(root, 'src/service/main.ts')],
    outfile: resolve(root, 'service/main.js'),
    bundle: true,
    format: 'esm',
    platform: 'node',
    minify: false,
    target: ['node20'],
    external: ['node:*'],
  },
  plugin: {
    entryPoints: [resolve(root, 'src/plugin/index.ts')],
    outfile: resolve(root, 'plugin/index.js'),
    bundle: true,
    format: 'esm',
    platform: 'node',
    minify: false,
    target: ['node20'],
    external: ['node:*'],
  },
};

const requested = process.argv.slice(2);
const names = requested.length > 0 ? requested : ['panel', 'page', 'service', 'plugin'];

for (const name of names) {
  const options = TARGETS[name];
  if (!options) {
    console.error(`Unknown build target "${name}". Valid targets: ${Object.keys(TARGETS).join(', ')}`);
    process.exit(1);
  }
  mkdirSync(dirname(options.outfile), { recursive: true });
  await esbuild.build(options);
  console.log(`Built ${name} -> ${options.outfile.slice(root.length + 1)}`);
}
