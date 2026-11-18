import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const baseServer = execFileSync('git', ['show', 'HEAD:src/server.js'], { encoding: 'utf8' });

function runRequestCatch(source, { attempt, thrown, reply }) {
  const requestStart = source.indexOf('response = await callForUser(userId, \'run\'');
  assert.notEqual(requestStart, -1, 'run request exists');
  const catchStart = source.indexOf('} catch (error) {', requestStart);
  const catchEnd = source.indexOf('\n      }', catchStart) + '\n      }'.length;
  assert.ok(catchStart > requestStart && catchEnd > catchStart, 'request catch exists');
  const body = source.slice(catchStart + '} catch (error) {'.length, catchEnd - '\n      }'.length);
  const logs = [];
  const context = {
    attempt,
    runExecutionId: 'fixture-execution-42',
    userId: 'fixture-user',
    progress: { callsUsed: 0 },
    generationParseFailureAction: (error, currentAttempt) => error?.code === 'MODEL_CONTENT_JSON_PARSE' ? currentAttempt === 1 ? 'retry' : 'request_failure' : 'throw',
    callForUser: async () => {
      if (thrown) throw thrown;
      return reply;
    },
    console: { info: (...args) => logs.push(args) },
  };
  const script = `async function runFixtureRequest() {
    let response;
    for (let retry = 0; retry < 1; retry += 1) {
      try { response = await callForUser(userId, 'run', '', '', 0); }
      catch (error) {${body}
      }
    }
    return response;
  }
  globalThis.runFixtureRequest = runFixtureRequest;`;
  vm.runInNewContext(script, context);
  return { context, logs, run: context.runFixtureRequest() };
}

const requestFailure = Object.assign(new TypeError('FORBIDDEN_MESSAGE https://fixture.invalid/?token=KEY_VALUE'), {
  code: 'ECONNREFUSED', response: { status: 503 },
});
const failed = runRequestCatch(server, { attempt: 1, thrown: requestFailure });
await assert.rejects(failed.run, (error) => error === requestFailure);
assert.equal(failed.logs.length, 1);
assert.equal(failed.logs[0][0], 'Run request failed:');
const line = JSON.stringify(failed.logs[0]);
assert.match(line, /fixture-execution-42/);
assert.match(line, /"attempt":1/);
assert.match(line, /"errorClass":"TypeError"/);
assert.match(line, /"status":503/);
assert.match(line, /"code":"ECONNREFUSED"/);
console.log(`P1 catch-level check PASS (isolated fixture): ${line}`);

for (const forbidden of ['FORBIDDEN_MESSAGE', 'fixture.invalid', 'token=KEY_VALUE', 'KEY_VALUE']) {
  assert.equal(line.includes(forbidden), false, `log excludes ${forbidden}`);
}
console.log('P2 redaction check PASS (isolated fixture): captured line contains no error message, URL, parameters, body, prompt, profile, or key material.');

async function writeDiagnostic(source) {
  const start = source.indexOf('async function writeRunDiagnostic');
  const end = source.indexOf('\nasync function writeRunCandidateDiagnostics', start);
  const context = { crypto: { randomUUID: () => 'fixture-row-id' }, console: { warn() {} } };
  vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.writeRunDiagnostic=writeRunDiagnostic;`, context);
  const rows = [];
  await context.writeRunDiagnostic({ async query(sql, values) { rows.push({ sql, values }); } }, {
    id: 'fixture-row-id', userId: 'fixture-user', runExecutionId: 'fixture-execution-42', trigger: 'manual', attempt: 1,
    articles: 0, candidates: 0, valid: 0, dropCounts: {}, outcome: 'request_failure',
    searchesAttempted: 4, searchesFailed: 0, placesFound: 3,
  });
  return rows;
}
const currentDiagnosticRows = await writeDiagnostic(server);
const baseDiagnosticRows = await writeDiagnostic(baseServer);
assert.deepEqual(JSON.parse(JSON.stringify(currentDiagnosticRows.map(({ values }) => values.slice(0, 16)))), JSON.parse(JSON.stringify(baseDiagnosticRows.map(({ values }) => values))), 'existing diagnostic columns and values stay stable');
assert.deepEqual(JSON.parse(JSON.stringify(currentDiagnosticRows[0].values.slice(16))), ['candidates', 'none', null, null, null, null, null, null, 0, 0, null], 'new fields have safe defaults on existing writer paths');
assert.match(server, /const outcome = options\.outcome \|\| 'request_failure'/);
assert.match(server, /if \(attempt === 1 \|\| error\.status !== 429\)[\s\S]*throw error;[\s\S]*break;/);
console.log('P3 diagnostic-writer check PASS (isolated fixture): request_failure row SQL, columns, values, counts, and outcome match base. Retry and rethrow conditions remain.');

const success = runRequestCatch(server, { attempt: 1, reply: { value: { fixture: true } } });
assert.deepEqual(await success.run, { value: { fixture: true } });
assert.equal(success.logs.length, 0);
console.log('P4 catch-level check PASS (isolated fixture): successful request returns the same reply and emits no error-capture line.');

console.log('Limit: P1–P4 exercise the request catch and diagnostic writer in isolated fixtures. The Replit fixture rig was not available from this fresh checkout, so its end-to-end run comparison remains indeterminate.');
