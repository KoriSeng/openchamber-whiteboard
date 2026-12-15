import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');

const ENTRY_CONFIGS = [
  {
    entryPoints: [path.resolve(root, 'src/panel/main.tsx')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    target: ['es2022'],
    metafile: true,
    write: false,
    outdir: path.resolve(root, '.tmp-notices'),
  },
  {
    entryPoints: [path.resolve(root, 'src/page/main.tsx')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    target: ['es2022'],
    metafile: true,
    write: false,
    outdir: path.resolve(root, '.tmp-notices'),
  },
  {
    entryPoints: [path.resolve(root, 'src/service/main.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: ['node20'],
    external: ['node:*'],
    metafile: true,
    write: false,
    outdir: path.resolve(root, '.tmp-notices'),
  },
];

function extractPackageRoot(inputPath) {
  const normalized = inputPath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('node_modules/');
  if (idx === -1) return null;
  const rest = normalized.slice(idx + 'node_modules/'.length);
  const parts = rest.split('/');
  const pkgName = parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
  return path.resolve(root, normalized.slice(0, idx), 'node_modules', pkgName);
}

function normalizeRepoUrl(pkg) {
  const raw =
    typeof pkg.repository === 'string'
      ? pkg.repository
      : pkg.repository?.url ?? pkg.homepage ?? '';
  if (!raw) return 'https://www.npmjs.com/package/' + pkg.name;
  return raw
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@github\.com\//, 'https://github.com/')
    .replace(/\.git(?:#.*)?$/, '');
}

const packageDirs = new Set();

for (const cfg of ENTRY_CONFIGS) {
  const result = await esbuild.build(cfg);
  for (const inputKey of Object.keys(result.metafile?.inputs ?? {})) {
    const pkgDir = extractPackageRoot(inputKey);
    if (pkgDir && fs.existsSync(path.join(pkgDir, 'package.json'))) {
      packageDirs.add(pkgDir);
    }
  }
}

// Also include @vscode/tree-sitter-wasm for the pre-built language grammars in service/wasm/
const vscodeWasmDir = path.resolve(root, 'node_modules/@vscode/tree-sitter-wasm');
if (fs.existsSync(path.join(vscodeWasmDir, 'package.json'))) {
  packageDirs.add(vscodeWasmDir);
}

const packages = [];
for (const pkgDir of packageDirs) {
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
  const files = fs.readdirSync(pkgDir);
  const licenseFile =
    files.find((f) => /^licen[sc]e(\.(md|txt))?$/i.test(f)) ??
    files.find((f) => /licen[sc]e/i.test(f));

  if (!licenseFile && !pkg.license) {
    throw new Error(`Missing LICENSE file and license field in ${pkg.name} (${pkgDir})`);
  }

  const licenseText = licenseFile
    ? fs.readFileSync(path.join(pkgDir, licenseFile), 'utf8').trim()
    : `License declared in package.json: ${String(pkg.license)}\nSee upstream repository for the full license text: ${normalizeRepoUrl(pkg)}`;
  packages.push({
    name: pkg.name,
    version: pkg.version ?? 'unknown',
    license: typeof pkg.license === 'string' ? pkg.license : JSON.stringify(pkg.license),
    source: normalizeRepoUrl(pkg),
    licenseText,
  });
}

packages.sort((a, b) => a.name.localeCompare(b.name));

const lines = [
  '# Third-Party Notices',
  '',
  'This repository ships pre-bundled runtime artifacts (`panel/main.js`, `page/main.js`, `page/main.css`, `service/main.js`, and `service/wasm/*.wasm`) in addition to TypeScript source code. The third-party open-source packages included in those bundles are listed below along with their license texts.',
  '',
  '> [!NOTE]',
  '> **ELK.js (`elkjs`) — Eclipse Public License 2.0 (EPL-2.0):** `elkjs` is included unmodified in `page/main.js` under the EPL-2.0. The unmodified upstream source code is available at https://github.com/kieler/elkjs.',
  '>',
  '> **Tree-sitter Grammar WASMs (`service/wasm/*.wasm`):** `tree-sitter-typescript.wasm`, `tree-sitter-tsx.wasm`, `tree-sitter-javascript.wasm`, `tree-sitter-python.wasm`, and `tree-sitter-go.wasm` are sourced unmodified from `@vscode/tree-sitter-wasm` (MIT License; upstream Tree-sitter grammars are MIT-licensed).',
  '',
  '## Summary of Bundled Packages',
  '',
  '| Package | Version | License | Source |',
  '| :--- | :--- | :--- | :--- |',
  ...packages.map((p) => `| \`${p.name}\` | \`${p.version}\` | ${p.license} | ${p.source} |`),
  '',
  '---',
  '',
  '## Full License Texts',
  '',
];

for (const pkg of packages) {
  lines.push(`### ${pkg.name} (${pkg.version}) — ${pkg.license}`);
  lines.push('');
  lines.push(`Source: ${pkg.source}`);
  lines.push('');
  lines.push('```text');
  lines.push(pkg.licenseText.replace(/```/g, "'''"));
  lines.push('```');
  lines.push('');
}

const outPath = path.resolve(root, 'THIRD_PARTY_NOTICES.md');
fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`Generated ${outPath} (${packages.length} packages)`);
