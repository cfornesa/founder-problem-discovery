import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const server = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const start = server.indexOf('function hasNoProfileText(');
const end = server.indexOf('\nasync function writeRunDiagnostic(', start);
assert.ok(start >= 0 && end > start);
const check = vm.runInNewContext(server.slice(start, end) + '\nhasNoProfileText');
const phrase = 'distinctive private phrase';
assert.equal(check(['topic ' + phrase], { summary: phrase }), false);
assert.equal(check(['topic ' + phrase], { skills: [phrase] }), false);
console.log('P1 passed');
assert.equal(check(['topic source text fragment'], { sourceText: 'source text fragment' }), false);
assert.equal(check(['topic skills entry fragment'], { skills: ['skills entry fragment'] }), false);
console.log('P2 passed');
assert.equal(check(['housing London'], { summary: phrase, geography: ['London'] }), true);
assert.equal(check(['private'], { summary: phrase }), true);
console.log('P3 passed');

const doc = await readFile(new URL('../docs/04-srs.md', import.meta.url), 'utf8');
function section(heading, next) {
  const a = doc.indexOf(heading), b = doc.indexOf(next, a + heading.length);
  assert.ok(a >= 0 && b > a);
  return doc.slice(a, b);
}
const upload = section('### FR-20 ', '\n### ');
const limits = upload.split('\n').find(line => line.startsWith('Limits and safety rules:'));
assert.ok(limits.includes('Size cap: 2 MB'));
assert.ok(!limits.includes('Size cap: 10 MB'));
assert.doesNotMatch(upload, /run through OCR|OCR draft/);
assert.ok(!section('### FR-15 ', '\n### ').includes('The next request or the next job tick restarts'));
const deletion = doc.split('\n').find(line => line.startsWith('Deletion:'));
const gates = doc.split('\n').find(line => line.startsWith('Card gates:'));
assert.ok(deletion && !deletion.includes('delete one problem from any owned set version'));
assert.ok(gates && !gates.includes('passes gates G1 to G4'));
console.log('P4 passed');
