import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const base = execFileSync('git', ['show', 'origin/main:src/server.js'], { encoding: 'utf8' });

function extractFunction(source, name) {
  const start = source.indexOf(`async function ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Could not read ${name}`);
}

function createUsagePool(initialCount, { actualUsd = 0, reservedUsd = 0 } = {}) {
  const state = { count: initialCount, actualUsd, reservedUsd };
  const client = {
    async query(sql, values = []) {
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK' || sql.startsWith('INSERT INTO monthly_usage')) return { rowCount: 1, rows: [] };
      if (sql.includes('SET run_count = run_count + 1')) {
        const exempt = Boolean(values[2]);
        if (!exempt && state.count >= 30) return { rowCount: 0, rows: [] };
        state.count += 1;
        return { rowCount: 1, rows: [{ run_count: state.count }] };
      }
      if (sql.includes('SET reserved_usd = reserved_usd + $3::numeric')) {
        const cap = Number(values[3]);
        const amount = Number(values[2]);
        if (state.actualUsd + state.reservedUsd + amount > cap) return { rowCount: 0, rows: [] };
        state.reservedUsd += amount;
        return { rowCount: 1, rows: [{ reserved_usd: state.reservedUsd }] };
      }
      throw new Error(`Unexpected fixture SQL: ${sql}`);
    },
    release() {},
  };
  return { state, pool: { connect: async () => client, query: client.query } };
}

const setting = server.match(/const testRunExemptAccounts = new Set\([\s\S]*?\);/)?.[0];
assert.ok(setting, 'setting is parsed once at process start');
const exemptionFn = extractFunction(server, 'isTestRunExempt');
const reserveFn = extractFunction(server, 'reserveMonthlyRun');

function exemptionContext(settingValue, users = {}) {
  const context = {
    process: { env: settingValue === undefined ? {} : { TEST_RUN_EXEMPT_ACCOUNTS: settingValue } },
    clerkClient: { users: { getUser: async (id) => {
      if (!(id in users)) throw new Error('fixture user missing');
      return users[id];
    } } },
  };
  vm.createContext(context);
  vm.runInContext(`${setting}\n${exemptionFn}\n${reserveFn}\nglobalThis.isTestRunExempt=isTestRunExempt; globalThis.reserveMonthlyRun=reserveMonthlyRun;`, context);
  return context;
}

// P1: listed sign-in email at the limit passes the monthly gate.
const designated = exemptionContext('fixture@example.test', {
  'user_fixture': { emailAddresses: [{ emailAddress: 'Fixture@Example.Test' }] },
});
assert.equal(await designated.isTestRunExempt('user_fixture'), true);
const p1 = createUsagePool(30);
assert.equal(await designated.reserveMonthlyRun(p1.pool, 'user_fixture', '2026-11-01', true), true);
assert.equal(p1.state.count, 31);
console.log('P1 PASS: listed email account at 30 runs passes the gate.');

// P2: an unlisted account at the same count remains blocked.
const unlisted = exemptionContext('fixture@example.test', {});
assert.equal(await unlisted.isTestRunExempt('other_fixture'), false);
const p2 = createUsagePool(30);
assert.equal(await unlisted.reserveMonthlyRun(p2.pool, 'other_fixture', '2026-11-01', false), false);
assert.equal(p2.state.count, 30);
console.log('P2 PASS: unlisted account at 30 runs is refused and not incremented.');

// P3: the allowed designated run still increments monthly_usage.
assert.equal(p1.state.count, 31);
console.log('P3 PASS: designated run increments runs-used from 30 to 31.');

// P4: a designated account still reserves against the global AI monthly cost cap.
const callForUserStart = server.indexOf('async function callForUser(');
const callForUserEnd = server.indexOf('\nasync function initDb', callForUserStart);
const callForUser = server.slice(callForUserStart, callForUserEnd);
const capFixture = createUsagePool(30, { actualUsd: 0.20 });
const capContext = {
  configReady: () => true, currentMonthStart: () => '2026-11-01', estimateUsd: () => 0.01,
  monthlyCostCap: 0.20, monthlyProfileCallCap: 8, pool: capFixture.pool,
  process: { env: {} }, askModel: async () => { throw new Error('provider must not be called'); },
};
vm.createContext(capContext);
vm.runInContext(`${callForUser}\nglobalThis.callForUser=callForUser;`, capContext);
assert.equal(await designated.reserveMonthlyRun(capFixture.pool, 'user_fixture', '2026-11-01', true), true);
await assert.rejects(capContext.callForUser('user_fixture', 'run', 'fixture system', 'fixture input', 10), (error) => error.status === 429);
assert.equal(capFixture.state.count, 31);
assert.equal(capFixture.state.actualUsd, 0.20);
console.log('P4 PASS: designated run is counted, then stops at exhausted AI_MONTHLY_CAP_USD before provider call.');

// P5: absent and empty settings match the base SQL gate on identical fixture inputs.
const baseUpdateSql = base.match(/UPDATE monthly_usage SET run_count = run_count \+ 1 WHERE user_id = \$1 AND month_start = \$2 AND \(run_count < 30 OR \$3::boolean\) RETURNING run_count/)?.[0];
assert.ok(baseUpdateSql, 'base build monthly gate SQL is present');
async function reserveBaseMonthlyRun(usagePool) {
  const client = await usagePool.connect();
  await client.query('BEGIN');
  await client.query('INSERT INTO monthly_usage (user_id, month_start) VALUES ($1, $2) ON CONFLICT DO NOTHING', ['other_fixture', '2026-11-01']);
  const result = await client.query(baseUpdateSql, ['other_fixture', '2026-11-01', false]);
  await client.query(result.rowCount ? 'COMMIT' : 'ROLLBACK');
  client.release();
  return Boolean(result.rowCount);
}
for (const value of [undefined, '']) {
  const context = exemptionContext(value);
  assert.equal(await context.isTestRunExempt('other_fixture'), false);
  const current = createUsagePool(30);
  assert.equal(await context.reserveMonthlyRun(current.pool, 'other_fixture', '2026-11-01', false), false);
  const baseFixture = createUsagePool(30);
  assert.equal(await reserveBaseMonthlyRun(baseFixture.pool), false);
  assert.deepEqual(current.state, baseFixture.state);
}
const idDesignated = exemptionContext('user_fixture');
assert.equal(await idDesignated.isTestRunExempt('user_fixture'), true);
console.log('P5 PASS: absent and empty settings match base SQL gate outcomes/counts at 30; direct Clerk user-ID matching also passes.');

// P6: the F2e proof and its chained earlier proof sets still pass.
execFileSync(process.execPath, ['tests/phase5-f2e/prove.mjs'], { stdio: 'inherit' });
console.log('P6 PASS: F2e and its chained F2a, F2a-2, F2c, and F2d proof sets pass.');
