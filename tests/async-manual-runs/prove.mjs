import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import express from 'express';
import { registerManualRunRoutes } from '../../src/manual-runs.js';

const userId = 'fixture-founder-user';
const diagnostics = [];
const weeks = [];
let sequence = 0;
let runCount = 0;
let searchPhaseCount = 0;
let behavior = { delays: [], failAt: null };
let releaseProvider;
const doneByExecution = new Map();

const pool = {
  async query(sql, values) {
    if (sql.includes('SELECT outcome, stage') && sql.includes('FROM run_diagnostics WHERE user_id=$1 AND run_execution_id=$2')) {
      const rows = diagnostics.filter((row) => row.user_id === values[0] && row.run_execution_id === values[1]);
      return { rows: rows.sort((a, b) => b.order - a.order).slice(0, 1) };
    }
    if (sql.includes('SELECT id FROM weeks WHERE user_id=$1')) {
      const [requestedUser, executionId] = values;
      const owned = diagnostics.filter((row) => row.user_id === requestedUser && row.run_execution_id === executionId);
      const start = Math.min(...owned.map((row) => row.order));
      const finish = Math.max(...owned.filter((row) => row.outcome === 'set_saved').map((row) => row.order));
      const week = weeks.filter((item) => item.userId === requestedUser && item.order >= start && item.order <= finish).at(-1);
      return { rows: week ? [{ id: week.id }] : [], rowCount: week ? 1 : 0 };
    }
    if (sql.includes('SELECT * FROM weeks WHERE user_id=$1 AND id=$2')) {
      const week = weeks.find((item) => item.userId === values[0] && item.id === values[1]);
      return { rows: week ? [{ id: week.id, problems: week.problems }] : [], rowCount: week ? 1 : 0 };
    }
    assert.fail(`Unexpected fixture query: ${sql}`);
  },
};

async function writeRunDiagnostic(_db, record) {
  diagnostics.push({ ...record, user_id: record.userId, run_execution_id: record.runExecutionId, order: ++sequence });
  return true;
}

async function runForUser(founderId, trigger, _seed, executionId) {
  runCount += 1;
  let resolveDone;
  const done = new Promise((resolve) => { resolveDone = resolve; });
  doneByExecution.set(executionId, { done, resolve: resolveDone });
  searchPhaseCount += 1;
  try {
    if (behavior.holdProvider) {
      await writeRunDiagnostic(pool, {
        userId: founderId, runExecutionId: executionId, outcome: 'provider_error', stage: 'candidates',
      });
      await new Promise((resolve) => { releaseProvider = resolve; });
      if (!behavior.leaveProvider) {
        await writeRunDiagnostic(pool, {
          userId: founderId, runExecutionId: executionId, outcome: 'request_failure', stage: 'candidates',
        });
      }
      return;
    }
    const stages = ['pool', 'candidates', 'options', 'support', 'select'];
    for (const [index, stage] of stages.entries()) {
      if (behavior.delays[index]) await new Promise((resolve) => setTimeout(resolve, behavior.delays[index]));
      if (behavior.failAt === stage) throw new Error('Fixture stage failed.');
      await writeRunDiagnostic(pool, {
        id: `stage-${++sequence}`, userId: founderId, runExecutionId: executionId, trigger,
        attempt: 1, articles: 4, candidates: 4, valid: 4, dropCounts: {},
        outcome: 'stage_completed', stage, failureClass: 'none',
      });
    }
    const week = { id: `fixture-week-${executionId}`, userId: founderId, problems: [{ title: 'Fixture problem set' }], order: sequence + 1 };
    weeks.push(week);
    await writeRunDiagnostic(pool, {
      id: `saved-${++sequence}`, userId: founderId, runExecutionId: executionId, trigger,
      attempt: 1, articles: 4, candidates: 4, valid: 4, dropCounts: {},
      outcome: 'set_saved', stage: 'save', failureClass: 'none',
    });
  } catch (error) {
    await writeRunDiagnostic(pool, {
      id: `failed-${++sequence}`, userId: founderId, runExecutionId: executionId, trigger,
      attempt: 1, articles: 4, candidates: 4, valid: 0, dropCounts: {},
      outcome: 'request_failure', stage: behavior.failAt || 'options', failureClass: 'instrument',
      errorCode: 'FIXTURE_STAGE_FAILURE', errorClass: error.name,
    });
  } finally {
    doneByExecution.get(executionId)?.resolve();
  }
}

const app = express();
app.use(express.json());
const requireDb = (_req, _res, next) => next();
const requireUser = (req, _res, next) => { req.userId = userId; next(); };
const sameOrigin = (req, res, next) => req.get('origin') === `http://${req.get('host')}` ? next() : res.status(403).json({ error: 'blocked' });
registerManualRunRoutes(app, { pool, requireDb, requireUser, sameOrigin, runForUser, writeRunDiagnostic });
app.get('/api/weeks/:weekId', async (req, res) => {
  const result = await pool.query('SELECT * FROM weeks WHERE user_id=$1 AND id=$2', [userId, req.params.weekId]);
  return result.rowCount ? res.json({ week: result.rows[0] }) : res.status(404).json({ error: 'missing' });
});
const server = await new Promise((resolve) => {
  const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
});
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const request = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { origin: baseUrl, ...(options.body ? { 'content-type': 'application/json' } : {}), ...options.headers },
  });
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.error || 'request failed'), { outcome: body });
  return body;
};
const browserContext = vm.createContext({ window: {}, setTimeout, Promise, encodeURIComponent });
vm.runInContext(await readFile(new URL('../../public/manual-run-poll.js', import.meta.url), 'utf8'), browserContext);
const poll = (executionId, pollRequest = request, onProgress = () => {}, interval = 2000) =>
  browserContext.window.pollManualRun(executionId, pollRequest, onProgress, interval);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  if (!process.argv.includes('--skip-a1')) {
  behavior = { delays: [61000, 61000, 61000], failAt: null };
  runCount = 0; searchPhaseCount = 0;
  const startedAt = Date.now();
  console.log('A1 fixture: sending start request.');
  const startResponse = await request('/api/run', { method: 'POST', body: '{}' });
  const startResponseMs = Date.now() - startedAt;
  console.log(`A1 fixture: start returned in ${startResponseMs} ms.`);
  assert.equal(startResponse.outcome, 'running');
  const runStartedAt = Date.now();
  let pollCount = 0;
  const progressStages = [];
  const finished = await poll(startResponse.executionId, async (path) => {
    pollCount += 1;
    if (pollCount % 30 === 0) console.log(`A1 fixture: poll ${pollCount}.`);
    return request(path);
  }, (status) => progressStages.push(status.stage));
  const totalRunMs = Date.now() - runStartedAt;
  assert.equal(finished.outcome, 'set_saved');
  assert.ok(totalRunMs > 180000, `fixture run must pass 180 seconds (actual ${totalRunMs})`);
  const loaded = await request(`/api/weeks/${encodeURIComponent(finished.weekId)}`);
  console.log('A1 fixture: finished status returned; loading the saved set.');
  assert.equal(loaded.week.problems[0].title, 'Fixture problem set');
  assert.ok(progressStages.length > 0);
  assert.equal(runCount, 1);
  console.log(`A1 EXERCISED: start response ${startResponseMs} ms; run ${totalRunMs} ms; ${pollCount} polls; saved set loaded as ${loaded.week.id}.`);
  }

  behavior = { delays: [], failAt: 'options' };
  runCount = 0;
  const failureStart = await request('/api/run', { method: 'POST', body: '{}' });
  let failurePolls = 0;
  const failurePaths = [];
  const failed = await poll(failureStart.executionId, async (path) => {
    failurePolls += 1;
    failurePaths.push(path);
    return request(path);
  }, () => {}, 10);
  assert.equal(failed.outcome, 'request_failure');
  assert.equal(failed.error, 'The run could not finish. Try again later.');
  assert.equal(diagnostics.find((row) => row.run_execution_id === failureStart.executionId && row.outcome === 'request_failure')?.stage, 'options');
  assert.ok(failurePaths.every((path) => path === `/api/run/${failureStart.executionId}`), 'the client did not reload a page');
  assert.ok(failurePolls >= 1);
  await doneByExecution.get(failureStart.executionId).done;
  await wait(0);
  console.log(`A2 EXERCISED: options-stage failure recorded; poller returned ${failed.outcome} with the recorded banner wording after ${failurePolls} polls; no reload.`);

  behavior = { delays: [30, 30, 30], failAt: null };
  runCount = 0;
  const closedClientStart = await request('/api/run', { method: 'POST', body: '{}' });
  console.log(`A3 fixture: started ${closedClientStart.executionId}; pipeline count ${runCount}.`);
  const noClientDone = doneByExecution.get(closedClientStart.executionId).done;
  await noClientDone;
  assert.equal(diagnostics.find((row) => row.run_execution_id === closedClientStart.executionId)?.outcome, 'running');
  console.log(`A3 fixture: outcomes ${diagnostics.filter((row) => row.run_execution_id === closedClientStart.executionId).map((row) => row.outcome).join(',')}.`);
  assert.ok(diagnostics.some((row) => row.run_execution_id === closedClientStart.executionId && row.outcome === 'set_saved'));
  const nextLoad = await request(`/api/weeks/${encodeURIComponent(`fixture-week-${closedClientStart.executionId}`)}`);
  assert.equal(nextLoad.week.problems[0].title, 'Fixture problem set');
  console.log('A3 EXERCISED: client made no status polls; server saved the set and the next load returned it.');

  behavior = { delays: [100, 100, 100], failAt: null };
  runCount = 0; searchPhaseCount = 0;
  const [firstStart, secondStart] = await Promise.all([
    request('/api/run', { method: 'POST', body: '{}' }),
    request('/api/run', { method: 'POST', body: '{}' }),
  ]);
  assert.equal(runCount, 1, 'only one pipeline starts for simultaneous starts');
  assert.equal(searchPhaseCount, 1, 'only one search phase starts');
  assert.equal(firstStart.executionId, secondStart.executionId, 'second request returns the in-flight execution');
  await doneByExecution.get(firstStart.executionId).done;
  console.log('A4 EXERCISED: two concurrent HTTP starts returned one execution ID; one pipeline and one search phase began.');

  behavior = { holdProvider: true };
  const held = await request('/api/run', { method: 'POST', body: '{}' });
  assert.equal((await request(`/api/run/${held.executionId}`)).outcome, 'running');
  console.log('Provider poll 1 EXERCISED: active provider error returns running.');
  releaseProvider();
  await doneByExecution.get(held.executionId).done;
  await wait(0);
  const finalFailure = await request(`/api/run/${held.executionId}`);
  assert.equal(finalFailure.outcome, 'request_failure');
  assert.equal(finalFailure.error, 'The run could not finish. Try again later.');
  console.log('Provider poll 3 EXERCISED: later request failure is returned.');

  behavior = { holdProvider: true, leaveProvider: true };
  const abandoned = await request('/api/run', { method: 'POST', body: '{}' });
  releaseProvider();
  await doneByExecution.get(abandoned.executionId).done;
  await wait(0);
  const providerFailure = await request(`/api/run/${abandoned.executionId}`);
  assert.equal(providerFailure.outcome, 'provider_error');
  assert.equal(providerFailure.error, 'The run could not finish. Try again later.');
  console.log('Provider poll 2 EXERCISED: inactive provider error returns failure.');
} finally {
  await new Promise((resolve) => server.close(resolve));
}
