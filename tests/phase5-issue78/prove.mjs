import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const start = server.indexOf('async function callForUser(');
const end = server.indexOf('\nasync function initDb(', start);
assert.ok(start >= 0 && end > start, 'callForUser exists');
const source = server.slice(start, end);
const modelStart = server.indexOf('async function askModel(');
const modelEnd = server.indexOf('\nfunction estimateUsd(', modelStart);
const modelSource = server.slice(modelStart, modelEnd);
const estimateStart = server.indexOf('function estimateUsd(');
const estimateEnd = server.indexOf('\nfunction actualUsd(', estimateStart);
const estimateSource = server.slice(estimateStart, estimateEnd);
const estimateContext = vm.createContext({ Buffer, mistralInputUsdPerMillion: 0.15, mistralOutputUsdPerMillion: 0.6 });
vm.runInContext(`${estimateSource}\nglobalThis.estimateUsd = estimateUsd;`, estimateContext);
assert.equal(estimateContext.estimateUsd('', 'a'.repeat(4000), 0), 0.00015);
console.log('PASS estimator: 4,000 UTF-8 bytes reserve 1,000 input tokens at $0.15/M.');

async function forcedModelReply(reply) {
  const context = vm.createContext({
    configReady: () => true,
    maxOutputTokens: 10,
    process: { env: { AI_BASE_URL: 'https://provider.invalid', MISTRAL_API_KEY: 'fixture', AI_MODEL: 'fixture' } },
    fetch: async () => reply,
    AbortSignal: { timeout: () => ({}) },
    console: { error() {} },
  });
  vm.runInContext(`${modelSource}\nglobalThis.askModel=askModel;`, context);
  return context.askModel('system', 'user');
}

async function fixture(providerError, responseUsage = { prompt_tokens: 1000, completion_tokens: 500 }, runBudgetLimit = 0.03) {
  const writes = [];
  let dispatched = 0;
  const pool = {
    connect: async () => ({
      async query(sql) {
        if (sql.includes('SELECT run_calls')) return { rows: [{ run_calls: 0, profile_calls: 0, reserved_usd: 0, actual_usd: 0 }] };
        if (sql.includes('RETURNING reserved_usd')) return { rowCount: 1, rows: [{ reserved_usd: 0.01 }] };
        return { rowCount: 1, rows: [] };
      },
      release() {},
    }),
    async query(sql, params) { writes.push({ sql, params }); return { rowCount: 1 }; },
  };
  const context = vm.createContext({
    configReady: () => true, currentMonthStart: () => '2026-11-01', estimateUsd: () => 0.01,
    monthlyProfileCallCap: 8, monthlyRunCallLimit: 150, monthlyCostCap: 1,
    perRunCallBudget: 5, perRunMoneyBudget: runBudgetLimit, pool,
    actualUsd: (usage) => usage ? Number(((usage.prompt_tokens * 2 + usage.completion_tokens * 4) / 1_000_000).toFixed(6)) : null,
    askModel: async () => { dispatched += 1; if (providerError) throw providerError; return { value: {}, usage: responseUsage }; },
  });
  vm.runInContext(`${source}\nglobalThis.callForUser = callForUser;`, context);
  return { call: context.callForUser, writes, get dispatched() { return dispatched; } };
}

function settlement(f) {
  const params = f.writes.find(({ sql }) => sql.includes('actual_usd = actual_usd +'))?.params;
  return params && JSON.parse(JSON.stringify(params));
}

const parseError = Object.assign(new SyntaxError('invalid provider JSON'), {
  code: 'MODEL_CONTENT_JSON_PARSE', responseReceived: true,
  usage: { prompt_tokens: 1000, completion_tokens: 500 },
});
await assert.rejects(forcedModelReply({
  ok: true,
  json: async () => ({ choices: [{ message: { content: 'not json' } }], usage: { prompt_tokens: 1000, completion_tokens: 500 } }),
}), (error) => error.code === 'MODEL_CONTENT_JSON_PARSE' && error.responseReceived && error.usage?.completion_tokens === 500 && true);
const parse = await fixture(parseError);
const parseRunBudget = { callsUsed: 0, reservedUsd: 0 };
await assert.rejects(parse.call('user', 'run', 's', 'u', 10, { runBudget: parseRunBudget }), (error) => error.code === 'MODEL_CONTENT_JSON_PARSE');
assert.deepEqual(settlement(parse), ['user', '2026-11-01', 0.01, 0.004]);
assert.equal(parseRunBudget.reservedUsd, 0.004, 'provider response replaces run reservation with actual cost');
console.log('PASS parse response: released $0.01 reservation and recorded usage cost $0.004.');

const timeoutError = Object.assign(new Error('forced timeout'), { name: 'TimeoutError', code: 'ETIMEDOUT' });
const timeout = await fixture(timeoutError);
const timeoutRunBudget = { callsUsed: 0, reservedUsd: 0 };
await assert.rejects(timeout.call('user', 'run', 's', 'u', 10, { runBudget: timeoutRunBudget }), (error) => error.code === 'ETIMEDOUT');
assert.equal(settlement(timeout), undefined, 'no response means no settlement update');
assert.equal(timeoutRunBudget.reservedUsd, 0.01, 'no provider response keeps the run reservation');
console.log('PASS timeout: no response kept the reservation and added no actual cost.');

const noUsage = await fixture(null, null);
const noUsageReply = await noUsage.call('user', 'run', 's', 'u', 10);
assert.equal(noUsageReply.costUsd, 0);
assert.deepEqual(settlement(noUsage), ['user', '2026-11-01', 0.01, 0]);
console.log('PASS response without usage: released reservation and reported zero measured cost.');


const providerStatusError = Object.assign(new Error('provider returned 429'), {
  code: 'PROVIDER_HTTP_ERROR', httpStatus: 429, responseReceived: true,
  usage: { prompt_tokens: 1000, completion_tokens: 500 },
});
await assert.rejects(forcedModelReply({
  ok: false, status: 429,
  json: async () => ({ usage: { prompt_tokens: 1000, completion_tokens: 500 } }),
}), (error) => error.code === 'PROVIDER_HTTP_ERROR' && error.responseReceived && error.usage?.completion_tokens === 500 && true);
const providerStatus = await fixture(providerStatusError);
await assert.rejects(providerStatus.call('user', 'run', 's', 'u', 10), (error) => error.httpStatus === 429);
assert.deepEqual(settlement(providerStatus), ['user', '2026-11-01', 0.01, 0.004]);
console.log('PASS provider 429 response: released reservation and recorded reported usage cost.');

const budget = await fixture(null, undefined, 0.005);
const runBudget = { callsUsed: 0, reservedUsd: 0 };
await assert.rejects(budget.call('user', 'run', 's', 'u', 10, { runBudget }), (error) => error.code === 'RUN_CALL_BUDGET');
assert.equal(budget.dispatched, 0, 'money-budget refusal happens before provider dispatch');
console.log('PASS tiny run money budget: refused the $0.01 reservation before provider dispatch.');
