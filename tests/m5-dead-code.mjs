import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { registerManualRunRoutes } from '../src/manual-runs.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const names = ['seedCandidate', 'generationParseFailureAction', 'sameAdministrativePlace',
  'isUniversalTool', 'snapshotToolKey', 'rawDiagnosticValue', 'ensureInitialVersion', 'userSeed'];
async function inspect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = directory + '/' + entry.name;
    if (entry.isDirectory()) await inspect(path);
    else if (entry.isFile()) {
      const content = await readFile(path, 'utf8');
      for (const name of names) assert.ok(!content.includes(name), path + ': ' + name);
    }
  }
}
await inspect(root + 'src');
await inspect(root + 'public');
console.log('P1 PASS');

const env = await readFile(root + '.env.example', 'utf8');
assert.doesNotMatch(env, /AI_WEEKLY_CAP_USD|PUBLIC_SHOWCASE_HANDLE/);
assert.match(env, /^PUBLIC_SHOWCASE_USER_ID=/m);
console.log('P2 PASS');

const app = express();
app.use(express.json());
const pass = (_req, _res, next) => next();
const user = (req, _res, next) => { req.userId = req.get('x-user'); next(); };
const runs = [];
registerManualRunRoutes(app, {
  pool: {}, requireDb: pass, requireUser: user, sameOrigin: pass,
  writeRunDiagnostic: async () => true,
  runForUser: async (...args) => { runs.push(args); },
});
const server = await new Promise(resolve => {
  const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
});
try {
  for (const [id, body] of [['plain', {}], ['seeded', { userSeed: { problem: 'x'.repeat(501), plan: 'x'.repeat(1001) } }]]) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/run', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-user': id }, body: JSON.stringify(body),
    });
    assert.equal(response.status, 202);
    const result = await response.json();
    assert.equal(result.outcome, 'running');
    assert.deepEqual(runs.at(-1), [id, 'manual', result.executionId]);
  }
  assert.equal(runs.length, 2);
  console.log('P3 PASS');
} finally {
  await new Promise(resolve => server.close(resolve));
}
