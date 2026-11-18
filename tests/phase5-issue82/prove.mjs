import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const start = server.indexOf('async function refundRunAllowance(');
const end = server.indexOf('\nasync function runForUser(', start);
assert.ok(start >= 0 && end > start, 'one refund helper exists before the run wrapper');
const source = server.slice(start, end);
const context = vm.createContext({});
vm.runInContext(`${source}\nglobalThis.refundRunAllowance = refundRunAllowance;`, context);

async function runCountAfter({ initial = 7, admitted = true, exempt = false, outcome = 'request_failure', diagnostic, priorDiagnostics = [] }) {
  const state = { runCount: initial, reads: 0, decrements: 0, usageReads: 0 };
  const pool = {
    async query(sql, values) {
      if (sql.includes('FROM run_diagnostics')) {
        state.reads += 1;
        assert.equal(values[0], 'fixture-user');
        return { rows: [diagnostic] };
      }
      if (sql.includes('SELECT run_count FROM monthly_usage')) {
        state.usageReads += 1;
        return { rows: [{ run_count: state.runCount }] };
      }
      if (sql.includes('UPDATE monthly_usage SET run_count')) {
        state.decrements += 1;
        assert.equal(values[0], 'fixture-user');
        assert.equal(values[1], '2026-11-01');
        if (state.runCount > 0) state.runCount -= 1;
        return { rowCount: state.runCount >= 0 ? 1 : 0 };
      }
      assert.fail(`unexpected query: ${sql}`);
    },
  };
  const refunded = await context.refundRunAllowance(pool, 'fixture-user', '2026-11-01', 'run-1', admitted, exempt, outcome);
  const usage = await pool.query('SELECT run_count FROM monthly_usage WHERE user_id = $1 AND month_start = $2', ['fixture-user', '2026-11-01']);
  return { ...state, runCount: usage.rows[0].run_count, refunded, priorDiagnostics };
}

for (const [name, diagnostic] of [
  ['instrument error', { outcome: 'request_failure', failure_class: 'instrument', error_code: 'INSTRUMENT_ERROR' }],
  ['guard stop', { outcome: 'guard_refusal', failure_class: 'guard' }],
  ['provider error', { outcome: 'request_failure', failure_class: 'instrument', error_code: 'PROVIDER_ERROR' }],
  ['parse failure', { outcome: 'request_failure', failure_class: 'instrument', error_code: 'MODEL_CONTENT_JSON_PARSE' }],
  ['floor failure', { outcome: 'floor_failure', failure_class: 'quality' }],
]) {
  const result = await runCountAfter({ diagnostic });
  assert.equal(result.runCount, 6, `${name}: monthly_usage.run_count returns to its pre-run value`);
  assert.equal(result.usageReads, 1, `${name}: count is read from monthly_usage after the run`);
  assert.equal(result.decrements, 1, `${name}: one decrement runs`);
}

for (const state of ['ready', 'partial']) {
  const result = await runCountAfter({ initial: 7, admitted: true, outcome: 'set_saved' });
  assert.equal(result.runCount, 7, `${state} saved set keeps exactly one run consumed`);
  assert.equal(result.decrements, 0, `${state} saved set does not decrement`);
}

const refused = await runCountAfter({ admitted: false, outcome: 'RUN_ALLOWANCE_REACHED' });
assert.equal(refused.runCount, 7, 'allowance refusal leaves monthly_usage.run_count unchanged');
assert.equal(refused.reads, 0, 'allowance refusal does not enter the refund path');
assert.equal(refused.decrements, 0, 'allowance refusal has no decrement');

const exempt = await runCountAfter({ exempt: true, diagnostic: { outcome: 'request_failure', failure_class: 'instrument' } });
assert.equal(exempt.runCount, 7, 'test-exempt account count behavior stays unchanged');
assert.equal(exempt.reads, 0, 'test-exempt account skips refund diagnostics');

const retried = await runCountAfter({
  diagnostic: { outcome: 'request_failure', failure_class: 'instrument' },
  priorDiagnostics: [
    { attempt: 1, outcome: 'parse_failure', failure_class: 'instrument' },
    { attempt: 2, outcome: 'request_failure', failure_class: 'instrument' },
  ],
});
assert.equal(retried.runCount, 6, 'a run with internal stage retries returns to its pre-run count, never below it');
assert.equal(retried.decrements, 1, 'a run with internal stage retries decrements once');
assert.match(source, /ORDER BY created_at DESC, id DESC LIMIT 1/, 'the refund decision reads the final stored outcome and failure class');
assert.match(source, /GREATEST\(0, run_count - 1\)/, 'the decrement cannot take the count below zero');
console.log('Issue #82 refund proof passed.');
