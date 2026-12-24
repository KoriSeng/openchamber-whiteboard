import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import esbuild from 'esbuild';

const root = resolve(import.meta.dirname, '..');

const GRAMMAR_WASMS = [
  'tree-sitter-typescript.wasm',
  'tree-sitter-tsx.wasm',
  'tree-sitter-javascript.wasm',
  'tree-sitter-python.wasm',
  'tree-sitter-go.wasm',
  'tree-sitter-rust.wasm',
  'tree-sitter-java.wasm',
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

function escapeInlineCss(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

function escapeInlineJs(js) {
  return js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3c!--');
}

function renderInlinedPageHtml(cssText, jsText) {
  const baseStyles = [
    'html, body, #root {',
    '  margin: 0;',
    '  padding: 0;',
    '  width: 100%;',
    '  height: 100%;',
    '  overflow: hidden;',
    '  background: var(--oc-bg, #111317);',
    '  color: var(--oc-fg, #e6e8ec);',
    '  font-family: var(--oc-font, system-ui, -apple-system, sans-serif);',
    '}',
    '* { box-sizing: border-box; }',
    '/* In RTL locales (ar, he) code, diffs, paths and the diagram canvas stay left-to-right. */',
    'pre, code, .react-flow, [style*="--oc-mono"] { direction: ltr; unicode-bidi: plaintext; }',
    '.react-flow { unicode-bidi: normal; }',
  ].join('\n');

  return [
    '<!doctype html>',
    '<html lang="en">',
    '  <head>',
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '    <title>Whiteboard Review</title>',
    `    <style>\n${escapeInlineCss(baseStyles)}\n    </style>`,
    `    <style>\n${escapeInlineCss(cssText)}\n    </style>`,
    '  </head>',
    '  <body>',
    '    <div id="root"></div>',
    `    <script>\n${escapeInlineJs(jsText)}\n    </script>`,
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}

async function buildInlinedPage() {
  const pageDir = resolve(root, 'page');
  mkdirSync(pageDir, { recursive: true });

  const result = await esbuild.build({
    entryPoints: [resolve(root, 'src/page/main.tsx')],
    outdir: pageDir,
    entryNames: 'main',
    bundle: true,
    format: 'iife',
    platform: 'browser',
    minify: true,
    jsx: 'automatic',
    target: ['es2022'],
    write: false,
  });

  const jsFile = result.outputFiles.find((file) => file.path.endsWith('.js'));
  const cssFile = result.outputFiles.find((file) => file.path.endsWith('.css'));
  if (!jsFile) {
    throw new Error('esbuild did not produce a JS output for page');
  }

  const html = renderInlinedPageHtml(cssFile ? cssFile.text : '', jsFile.text);
  writeFileSync(join(pageDir, 'index.html'), html, 'utf8');
  rmSync(join(pageDir, 'main.js'), { force: true });
  rmSync(join(pageDir, 'main.css'), { force: true });
  console.log('Built page -> page/index.html (self-contained inline CSS & JS)');
}

const TARGETS = {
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
const names = requested.length > 0 ? requested : ['page', 'service', 'plugin'];

for (const name of names) {
  if (name === 'page') {
    await buildInlinedPage();
    continue;
  }
  const options = TARGETS[name];
  if (!options) {
    console.error(`Unknown build target "${name}". Valid targets: page, ${Object.keys(TARGETS).join(', ')}`);
    process.exit(1);
  }
  mkdirSync(dirname(options.outfile), { recursive: true });
  await esbuild.build(options);
  if (name === 'service') {
    copyServiceWasmAssets();
  }
  console.log(`Built ${name} -> ${options.outfile.slice(root.length + 1)}`);
}
