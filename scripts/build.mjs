import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import esbuild from 'esbuild';

const root = resolve(import.meta.dirname, '..');

const GRAMMAR_WASMS = [
  'tree-sitter-typescript.wasm',
  'tree-sitter-tsx.wasm',
  'tree-sitter-javascript.wasm',
  'tree-sitter-python.wasm',
  'tree-sitter-go.wasm',
];

function copyServiceWasmAssets() {
  const wasmOutDir = resolve(root, 'service/wasm');
  mkdirSync(wasmOutDir, { recursive: true });

  copyFileSync(
    resolve(root, 'node_modules/web-tree-sitter/tree-sitter.wasm'),
    join(wasmOutDir, 'tree-sitter.wasm'),
  );

  for (const filename of GRAMMAR_WASMS) {
    copyFileSync(
      resolve(root, 'node_modules/@vscode/tree-sitter-wasm/wasm', filename),
      join(wasmOutDir, filename),
    );
  }
}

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
    banner: {
      js: "import { createRequire as __ocCreateRequire } from 'node:module'; const require = __ocCreateRequire(import.meta.url);",
    },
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
  if (name === 'service') {
    copyServiceWasmAssets();
  }
  console.log(`Built ${name} -> ${options.outfile.slice(root.length + 1)}`);
}
