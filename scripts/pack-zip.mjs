import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;

const outDir = path.join(root, 'dist-release');
fs.mkdirSync(outDir, { recursive: true });

const zipName = `openchamber-whiteboard-v${version}.zip`;
const zipPath = path.join(outDir, zipName);
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

const RUNTIME_ENTRIES = [
  'package.json',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'README.md',
  'page',
  'service',
  'plugin',
  'skills',
];

for (const entry of RUNTIME_ENTRIES) {
  if (!fs.existsSync(path.join(root, entry))) {
    console.error(`Missing required runtime entry "${entry}". Run npm run build first.`);
    process.exit(1);
  }
}

execFileSync('zip', ['-r', '-q', zipPath, ...RUNTIME_ENTRIES, '-x', '*.DS_Store'], {
  cwd: root,
});

const zipBytes = fs.readFileSync(zipPath);
const sha256 = crypto.createHash('sha256').update(zipBytes).digest('hex');
const sumsPath = path.join(outDir, 'SHA256SUMS.txt');
fs.writeFileSync(sumsPath, `${sha256}  ${zipName}\n`, 'utf8');

console.log(`Created ${path.relative(root, zipPath)} (${zipBytes.length} bytes)`);
console.log(`SHA-256: ${sha256}`);
