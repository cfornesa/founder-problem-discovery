import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');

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
        const allowance = Number(sql.match(/run_count < (\d+)/)?.[1]);
        if (!exempt && state.count >= allowance) return { rowCount: 0, rows: [] };
        state.count += 1;
        return { rowCount: 1, rows: [{ run_count: state.count }] };
      }
      if (sql.startsWith('SELECT run_calls, profile_calls, reserved_usd, actual_usd')) return { rows: [{ run_calls: 0, profile_calls: 0, reserved_usd: state.reservedUsd, actual_usd: state.actualUsd }] };
      if (sql.includes('SET reserved_usd = reserved_usd + $3::numeric')) {
        const amount = Number(values[2]);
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
    monthlyRunAllowance: 30,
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
const capFixture = createUsagePool(30, { actualUsd: 1.00 });
const capContext = {
  configReady: () => true, currentMonthStart: () => '2026-11-01', estimateUsd: () => 0.01,
  monthlyRunCallLimit: 150, monthlyCostCap: 1.00, monthlyProfileCallCap: 8, pool: capFixture.pool,
  process: { env: {} }, askModel: async () => { throw new Error('provider must not be called'); },
};
vm.createContext(capContext);
vm.runInContext(`${callForUser}\nglobalThis.callForUser=callForUser;`, capContext);
assert.equal(await designated.reserveMonthlyRun(capFixture.pool, 'user_fixture', '2026-11-01', true), true);
await assert.rejects(capContext.callForUser('user_fixture', 'run', 'fixture system', 'fixture input', 10), (error) => error.status === 429 && error.code === 'MONTH_MONEY_CAP');
assert.equal(capFixture.state.count, 31);
assert.equal(capFixture.state.actualUsd, 1.00);
console.log('P4 PASS: designated run is counted, then the $1.00 monthly money guard stops it before provider call.');

// P5: absent and empty settings match the base SQL gate on identical fixture inputs.
for (const value of [undefined, '']) {
  const context = exemptionContext(value);
  assert.equal(await context.isTestRunExempt('other_fixture'), false);
  const current = createUsagePool(30);
  assert.equal(await context.reserveMonthlyRun(current.pool, 'other_fixture', '2026-11-01', false), false);
  assert.equal(current.state.count, 30);
}
const idDesignated = exemptionContext('user_fixture');
assert.equal(await idDesignated.isTestRunExempt('user_fixture'), true);
console.log('P5 PASS: absent and empty settings both keep the 30-run gate; direct Clerk user-ID matching also passes.');

// P6: the F2e proof and its chained earlier proof sets still pass.
execFileSync(process.execPath, ['tests/phase5-f2e/prove.mjs'], { stdio: 'inherit' });
console.log('P6 PASS: F2e and its chained F2a, F2a-2, F2c, and F2d proof sets pass.');
