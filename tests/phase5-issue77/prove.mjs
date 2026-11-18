import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';

const server = fs.readFileSync(new URL('../../src/server.js', import.meta.url), 'utf8');
const fn = (name, nextName = null) => {
  const start = server.indexOf(`async function ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const end = nextName ? server.indexOf(`\nasync function ${nextName}(`, start) : server.indexOf('\nasync function ', start + 1);
  return server.slice(start, end === -1 ? undefined : end);
};

const line = {
  RUN_ALLOWANCE_REACHED: 'You have used all 30 runs this month. They start again on the first of next month.',
  MONTH_CALL_LIMIT: "This month's AI steps are used up for your account. They start again on the first of next month.",
  MONTH_MONEY_CAP: "Your account reached its monthly AI spending limit. This is our limit, not a fault in your set. Write to us if you need more.",
  RUN_CALL_BUDGET: 'This run used all its AI steps before it finished. We saved what it had. Try again later.',
};

const allowanceSource = fn('reserveMonthlyRun', 'callForUser');
const allowanceContext = vm.createContext({ monthlyRunAllowance: 30 });
vm.runInContext(`${allowanceSource}\nglobalThis.reserveMonthlyRun=reserveMonthlyRun`, allowanceContext);
const allowancePool = { connect: async () => ({
  query: async (sql) => sql.includes('RETURNING run_count') ? { rowCount: 0 } : {},
  release() {},
}) };
assert.equal(await allowanceContext.reserveMonthlyRun(allowancePool, 'u', '2026-11-01', false), false);
assert.match(server, /failureResult\(429, 'You have used all 30 runs this month\. They start again on the first of next month\.'/);
assert.match(server, /errorCode: 'RUN_ALLOWANCE_REACHED', guard: 'RUN_ALLOWANCE_REACHED'/);
assert.match(server, /code: purpose === 'profile' \? 'AI_CAP_REACHED' : 'MONTH_CALL_LIMIT',[\s\S]*?guard: purpose === 'profile' \? null : 'MONTH_CALL_LIMIT'/);
assert.match(server, /code: 'MONTH_MONEY_CAP', guard: 'MONTH_MONEY_CAP'/);
assert.match(server, /code: 'RUN_CALL_BUDGET', guard: 'RUN_CALL_BUDGET'/);

const callSource = fn('callForUser', 'initDb');
async function makeCaller({ runCalls = 0, reserved = 0, actual = 0 } = {}) {
  let sent = 0;
  const pool = { connect: async () => ({
    query: async (sql) => {
      if (sql.includes('SELECT run_calls')) return { rows: [{ run_calls: runCalls, profile_calls: 0, reserved_usd: reserved, actual_usd: actual }] };
      if (sql.includes('RETURNING reserved_usd')) return { rowCount: 1, rows: [{ reserved_usd: reserved + 0.001 }] };
      return { rowCount: 1, rows: [] };
    }, release() {},
  }), query: async () => ({ rowCount: 1 }) };
  const context = vm.createContext({
    configReady: () => true,
    currentMonthStart: () => '2026-11-01',
    estimateUsd: () => 0.001,
    monthlyProfileCallCap: 8,
    monthlyRunCallLimit: 30 * 5,
    monthlyCostCap: 1.00,
    perRunCallBudget: 5,
    perRunMoneyBudget: 0.03,
    pool,
    actualUsd: () => 0.001,
    askModel: async () => { sent += 1; return { value: {}, usage: { prompt_tokens: 1, completion_tokens: 1 } }; },
  });
  vm.runInContext(`${callSource}\nglobalThis.callForUser=callForUser`, context);
  return { call: context.callForUser, get sent() { return sent; } };
}

const callGuard = async ({ runCalls, reserved, actual }, expectedCode) => {
  const fixture = await makeCaller({ runCalls, reserved, actual });
  await assert.rejects(fixture.call('u', 'run', 's', 'u', 1), (error) => {
    assert.equal(error.code, expectedCode);
    assert.equal(error.message, line[expectedCode]);
    assert.equal(error.guard, expectedCode);
    return true;
  });
  assert.equal(fixture.sent, 0, `${expectedCode} refuses before provider call`);
};
await callGuard({ runCalls: 150, reserved: 0, actual: 0 }, 'MONTH_CALL_LIMIT');
await callGuard({ runCalls: 0, reserved: 0.5, actual: 0.5 }, 'MONTH_MONEY_CAP');
assert.match(server, /const monthlyRunCallLimit = monthlyRunAllowance \* perRunCallBudget;/);
assert.doesNotMatch(server, /run_calls[^\n]{0,160}\b90\b|callLimit\s*=\s*90\b/);

const fixture = await makeCaller();
const runBudget = { callsUsed: 0, reservedUsd: 0 };
for (let i = 0; i < 5; i += 1) await fixture.call('u', 'run', 's', 'u', 1, { runBudget });
await assert.rejects(fixture.call('u', 'run', 's', 'u', 1, { runBudget }), (error) => {
  assert.equal(error.code, 'RUN_CALL_BUDGET');
  assert.equal(error.message, line.RUN_CALL_BUDGET);
  assert.equal(error.guard, 'RUN_CALL_BUDGET');
  return true;
});
assert.equal(fixture.sent, 5, 'the sixth call is refused before it is sent');
assert.equal(runBudget.callsUsed, 5);

assert.match(server, /outcome: error\.code === 'RUN_CALL_BUDGET' \? 'RUN_CALL_BUDGET'/);
assert.match(server, /message = error\.code === '23505'.*guard \? error\.message : 'The run could not finish\. Try again later\.'/);
assert.match(server, /failureClass: guard \? 'guard' : 'instrument', guard: guard \? error\.code : null/);
assert.match(server, /const judge = await judgeCandidateSupport\(userId, whoHasIt, statement, sourceSet, runBudget\)/);
assert.match(server, /progress\.callsUsed = runBudget\.callsUsed/);

const failureStart = server.indexOf('  const failureResult = async (status, error, options = {}) => {', server.indexOf('async function runForUser'));
const failureEnd = server.indexOf('\n  try {', failureStart);
const failureClosure = server.slice(failureStart, failureEnd);
const failureContext = vm.createContext({
  crypto,
  runExecutionId: 'execution-fixture', trigger: 'manual', currentStage: 'support', userId: 'u',
  progress: { searchesAttempted: 0, searchesFailed: 0, articles: 0, places: 0, candidates: 0, valid: 0, dropCounts: {}, callsUsed: 5, costUsd: 0.02 },
  pool: {},
  writeRunDiagnostic: async (_pool, record) => { failureContext.record = record; },
});
vm.runInContext(`${failureClosure}\nglobalThis.failureResult=failureResult`, failureContext);
const budgetResult = await failureContext.failureResult(200, line.RUN_CALL_BUDGET, {
  outcome: 'RUN_CALL_BUDGET', failureClass: 'guard', errorCode: 'RUN_CALL_BUDGET', guard: 'RUN_CALL_BUDGET',
  error: Object.assign(new Error(line.RUN_CALL_BUDGET), { code: 'RUN_CALL_BUDGET' }),
});
assert.equal(budgetResult.body.error, line.RUN_CALL_BUDGET);
assert.equal(failureContext.record.failureClass, 'guard');
assert.equal(failureContext.record.errorCode, 'RUN_CALL_BUDGET');
assert.equal(failureContext.record.guard, 'RUN_CALL_BUDGET');
const writer = fn('writeRunDiagnostic', 'writeRunCandidateDiagnostics');
const writerContext = vm.createContext({});
vm.runInContext(`${writer}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic`, writerContext);
const savedParams = [];
await writerContext.writeRunDiagnostic({ query: async (_sql, params) => savedParams.push(params) }, failureContext.record);
assert.equal(savedParams[0][17], 'guard');
assert.equal(savedParams[0][18], 'RUN_CALL_BUDGET');
assert.equal(savedParams[0][26], 'RUN_CALL_BUDGET');

console.log('PASS #77: allowance, monthly call, monthly money, and per-run guards use their own codes and lines.');
console.log('PASS #77: monthly calls derive from run allowance × per-run call budget; no 90 constant remains.');
console.log('PASS #77: five calls are sent; the sixth is refused before provider dispatch.');
console.log('PASS #77: guard lines pass through the run catch and diagnostics carry guard/error_code.');
