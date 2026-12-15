import { access, readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseManifestJson } from '@openchamber/sdk/schemas';

const root = resolve(import.meta.dirname, '..');
const problems = [];

const REQUIRED_SERVICE_WASMS = [
  'tree-sitter.wasm',
  'tree-sitter-typescript.wasm',
  'tree-sitter-tsx.wasm',
  'tree-sitter-javascript.wasm',
  'tree-sitter-python.wasm',
  'tree-sitter-go.wasm',
  'tree-sitter-rust.wasm',
  'tree-sitter-java.wasm',
];

const exists = (filePath) => access(filePath).then(() => true, () => false);

const pagesIn = (manifestText) => [
  ...new Set([...manifestText.matchAll(/"([^"]+\.html)"/g)].flatMap(([, page]) => (page ? [page] : []))),
];

const checkPage = async (page) => {
  const pagePath = join(root, page);
  if (!(await exists(pagePath))) {
    problems.push(`${page} is missing.`);
    return;
  }
  const html = await readFile(pagePath, 'utf8');
  for (const [, source] of html.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/g)) {
    if (!source || /^[a-z]+:/i.test(source)) continue;
    problems.push(
      `${page} references external script ${source}. Inline JS directly so opaque-origin frames work behind SameSite=Lax proxies (e.g. Coder).`,
    );
  }
  for (const [, href] of html.matchAll(/<link[^>]*\shref=["']([^"']+)["']/g)) {
    if (!href || /^[a-z]+:/i.test(href)) continue;
    problems.push(
      `${page} references external stylesheet/link ${href}. Inline CSS directly so opaque-origin frames work behind SameSite=Lax proxies (e.g. Coder).`,
    );
  }
  if (!/<style>[\s\S]+<\/style>/i.test(html)) {
    problems.push(`${page} must contain non-empty inlined <style> content.`);
  }
  if (!/<script>[\s\S]+<\/script>/i.test(html)) {
    problems.push(`${page} must contain non-empty inlined <script> content.`);
  }
  if (page === 'page/index.html') {
    if (await exists(join(dirname(pagePath), 'main.js'))) {
      problems.push('Stale page/main.js present; remove it so all page JS stays inlined in page/index.html.');
    }
    if (await exists(join(dirname(pagePath), 'main.css'))) {
      problems.push('Stale page/main.css present; remove it so all page CSS stays inlined in page/index.html.');
    }
  }
};

const checkService = async (entry) => {
  const servicePath = join(root, entry);
  if (!(await exists(servicePath))) {
    problems.push(`${entry} is missing. Run npm run build:service.`);
    return;
  }
  const code = await readFile(servicePath, 'utf8');
  if (/from\s+["']@openchamber\/sdk/.test(code)) {
    problems.push(`${entry} still imports @openchamber/sdk. Bundle it inline.`);
  }
  if (!code.includes('OPENCHAMBER_SERVICE_PORT')) {
    problems.push(`${entry} never reads OPENCHAMBER_SERVICE_PORT, so the host cannot reach it.`);
  }
  for (const wasmName of REQUIRED_SERVICE_WASMS) {
    const wasmPath = join(dirname(servicePath), 'wasm', wasmName);
    if (!(await exists(wasmPath))) {
      problems.push(`service/wasm/${wasmName} is missing. Run npm run build:service.`);
    }
  }
};

const checkPlugin = async (pluginDir) => {
  const entryPath = join(root, pluginDir, 'index.js');
  if (!(await exists(entryPath))) {
    problems.push(`${pluginDir}/index.js is missing. Run npm run build:plugin.`);
    return;
  }
  const code = await readFile(entryPath, 'utf8');
  for (const line of code.split('\n')) {
    const match = line.match(/^import\s+.*?from\s+["']([^"']+)["']/);
    if (match && !match[1].startsWith('node:')) {
      problems.push(`${pluginDir}/index.js has disallowed external import "${match[1]}". Only node:* is allowed.`);
    }
  }
  try {
    const mod = await import(`${pathToFileURL(entryPath).href}?check=${Date.now()}`);
    if (!mod?.default || mod.default.id !== 'openchamber-whiteboard' || typeof mod.default.setup !== 'function') {
      problems.push(`${pluginDir}/index.js default export must provide { id: "openchamber-whiteboard", setup: Function }.`);
    }
  } catch (error) {
    problems.push(`${pluginDir}/index.js failed dynamic ESM import: ${error instanceof Error ? error.message : String(error)}`);
  }
};

const checkSkills = async (skillsDir) => {
  const skillsPath = join(root, skillsDir);
  if (!(await exists(skillsPath))) {
    problems.push(`contributes.skills directory "${skillsDir}" is missing.`);
    return;
  }
  const entries = await readdir(skillsPath, { withFileTypes: true });
  let foundSkill = false;
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (await exists(join(skillsPath, entry.name, 'SKILL.md'))) {
      foundSkill = true;
      break;
    }
  }
  if (!foundSkill) {
    problems.push(`${skillsDir} must contain at least one <skill-name>/SKILL.md file.`);
  }
};

const manifestPath = join(root, 'package.json');
if (!(await exists(manifestPath))) {
  console.error(`No package.json in ${root}.`);
  process.exit(1);
}

const parsed = parseManifestJson(await readFile(manifestPath, 'utf8'));
if (!parsed.ok) {
  console.error(`package.json: ${parsed.code}: ${parsed.message}`);
  process.exit(1);
}

const { contributes } = parsed.manifest;
await Promise.all(pagesIn(JSON.stringify(contributes)).map(checkPage));
if (contributes.service) {
  await checkService(contributes.service.entry);
}
if (contributes.opencodePlugin) {
  await checkPlugin(contributes.opencodePlugin);
}
if (contributes.skills) {
  await checkSkills(contributes.skills);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}

console.log('Package is ready to add in Settings → Extensions.');
