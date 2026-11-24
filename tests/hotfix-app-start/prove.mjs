import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const appPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'public/app.js');
const htmlPath = process.argv[3] ? path.resolve(process.argv[3]) : path.join(root, 'public/index.html');
const [app, html] = await Promise.all([readFile(appPath, 'utf8'), readFile(htmlPath, 'utf8')]);

const mapStart = app.indexOf('const elements = {');
const mapEnd = app.indexOf('\n};', mapStart);
assert.ok(mapStart >= 0 && mapEnd > mapStart, 'elements map is present');
const mapSource = app.slice(mapStart, mapEnd);
const keys = new Set([...mapSource.matchAll(/(?:^|[,\n])\s*([A-Za-z_$][\w$]*)\s*:/g)].map((match) => match[1]));
assert.ok(keys.size > 0, 'elements map has keys');

const refs = new Set([...app.matchAll(/(?<![.\w$])elements\.([A-Za-z_$][\w$]*)\b/g)].map((match) => match[1]));
const missing = [...refs].filter((name) => !keys.has(name)).sort();
assert.deepEqual(missing, [], `elements references missing from map: ${missing.join(', ')}`);

const ids = new Set([...html.matchAll(/\bid\s*=\s*(["'])(.*?)\1/g)].map((match) => match[2]));
const selectors = [...mapSource.matchAll(/:\s*\$\(['"]#([^'"]+)['"]\)/g)].map((match) => match[1]);
const missingIds = selectors.filter((id) => !ids.has(id));
assert.deepEqual(missingIds, [], `elements map selectors missing from public/index.html: ${missingIds.join(', ')}`);

console.log(`P1a PASS: ${refs.size} elements references resolve to ${keys.size} map keys; ${selectors.length} mapped #id selectors exist in public/index.html.`);
console.log('P1b INDETERMINATE: headless browser load is unavailable; this environment has no Playwright, Puppeteer, jsdom, or Chromium executable.');
