import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const baseline = new Set([
  'tests/async-manual-runs/prove.mjs',
  'tests/issue106/prove-postgres.mjs',
  'tests/issue147/prove-endpoints.mjs',
  'tests/phase4-01/prove.mjs',
  'tests/phase4-02/prove.mjs',
  'tests/phase4-04/prove.mjs',
  'tests/phase4-06/prove.mjs',
  'tests/phase4-07/prove.mjs',
  'tests/phase4-09/prove.mjs',
  'tests/phase4-12/prove.mjs',
  'tests/phase4-17/prove.mjs',
  'tests/phase4-18/prove.mjs',
  'tests/phase4-26/prove.mjs',
  'tests/phase5-error-capture/prove.mjs',
  'tests/phase5-f1/prove.mjs',
  'tests/phase5-f2a/prove.mjs',
  'tests/phase5-f2a2/prove.mjs',
  'tests/phase5-f2c/prove.mjs',
  'tests/phase5-f2d/prove.mjs',
  'tests/phase5-f2e/prove.mjs',
  'tests/phase5-f2g/prove.mjs',
  'tests/phase5-f2i/prove.mjs',
  'tests/phase5-f2k/prove.mjs',
  'tests/phase5-issue130/prove.mjs',
  'tests/phase5-issue135/prove.mjs',
  'tests/phase5-issue76/prove.mjs',
  'tests/phase5-issue77-fixes/prove.mjs',
  'tests/phase5-test-exemption/prove.mjs',
]);

function collect(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collect(full);
    return /^prove.*\.mjs$/.test(entry.name) && !full.startsWith(path.join('tests', 'generation-reset')) ? [full] : [];
  });
}

const scripts = collect('tests').sort();
const failures = [];
for (const script of scripts) {
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8', timeout: 45000, env: process.env });
  if (result.error || result.status !== 0) failures.push(script);
}
const newFailures = failures.filter((script) => !baseline.has(script));
assert.deepEqual(newFailures, [], `New failing proof scripts: ${newFailures.join(', ')}`);
console.log(`P7 PASS: ${scripts.length} proof scripts ran; ${failures.length} failures, all in the P0 baseline set.`);
console.log(`Post-change failures: ${failures.join(', ') || '(none)'}`);
