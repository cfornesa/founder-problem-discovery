import assert from 'node:assert/strict';

const base = process.argv[2];
if (!base) throw new Error('Pass the development preview URL.');
let id = 0;
async function call(tier, method, params) {
  const token = process.env['PROBE_TOKEN_' + tier.toUpperCase()] || 'probe-test-' + tier;
  const response = await fetch(new URL('/probe/mcp', base), {
    method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params })
  });
  return { status: response.status, body: await response.json() };
}
async function list(tier) {
  const r = await call(tier, 'tools/call', { name: 'entries.list' });
  assert.equal(r.status, 200);
  return JSON.parse(r.body.result.content[0].text);
}
for (const tier of ['restricted', 'standard', 'resume']) {
  assert.equal((await call(tier, 'initialize', {})).status, 200);
}
console.log('A1 PASS');
const before = await list('standard');
assert.equal(before.length, 3);
for (const [action, check] of [['publish', 'A2'], ['delete', 'A3']]) {
  assert.equal((await call('restricted', 'tools/call', { name: 'entries.' + action, arguments: { id: 'draft' } })).status, 403);
  assert.deepEqual(await list('standard'), before);
  console.log(check + ' PASS 403; rows unchanged');
}
assert.deepEqual((await list('resume')).map(row => row.id), ['published']);
console.log('A4 PASS');
for (const method of ['initialize', 'tools/call']) {
  assert.equal((await call('revoked', method, { name: 'entries.list' })).status, 401);
}
console.log('A5 PASS 401');
const home = await fetch(new URL('/', base));
const status = await fetch(new URL('/api/status', base));
assert.equal(home.status, 200);
assert.deepEqual(await status.json(), { database: true, databaseReady: true, signIn: true, generation: true });
for (const header of ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy']) {
  assert.ok(home.headers.get(header), 'Missing ' + header);
}
assert.equal(home.headers.get('x-frame-options'), 'DENY');
console.log('A6 PASS 200; status all true; development security headers present');
