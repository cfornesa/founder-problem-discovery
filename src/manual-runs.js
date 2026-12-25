import crypto from 'node:crypto';

// Search retries end at 19 minutes. Model calls and the save finish within 30 minutes.
export const manualRunOrphanMs = Number(process.env.MANUAL_RUN_ORPHAN_MS || 30 * 60 * 1000);

function runFailureMessage(row) {
  if (row.outcome === 'pool_failure') {
    const counts = row.searches_failed > 0 ? `${row.searches_failed} of ${row.searches_attempted} searches failed. The run needs recent sources.` : '';
    const places = row.places_found < 3 ? `We found sources in ${row.places_found} of the 3 places a set needs.` : '';
    const reason = [places, counts].filter(Boolean).join(' ') || 'There were not enough recent articles for a set.';
    return /try again|wait|ask an administrator/i.test(reason) ? reason : `${reason} Try again later.`;
  }
  if (row.outcome === 'floor_failure') {
    const problems = row.valid < 4 ? `The run found ${row.valid || 0} valid problems. A set needs 4.` : '';
    return [problems, 'Try again later.'].filter(Boolean).join(' ');
  }
  if (row.error_code === 'RUN_ALLOWANCE_REACHED') return 'You have used all 30 runs this month. They start again on the first of next month.';
  if (row.error_code === 'RUN_ORPHANED') return 'The run stopped before it finished. Try again later.';
  if (row.error_code === 'MANUAL_RUN_IN_FLIGHT') return 'A run is already in progress. Wait for it to finish.';
  if (row.outcome === 'guard_refusal') return 'The run could not finish. Try again later.';
  return row.error_code === 'PROFILE_REQUIRED' ? 'Save your profile before you run your week.'
    : row.error_code === 'PROFILE_FACTS_REQUIRED' ? 'Add at least two profile facts, then save your profile.'
      : row.error_code === 'PROFILE_GEOGRAPHY_REQUIRED' ? 'Add your country, region, and city to your profile before the run.'
        : row.outcome === 'RUN_CALL_BUDGET' ? 'This run used all its AI steps before it finished. Nothing was saved. Try again later.'
          : 'The run could not finish. Try again later.';
}

export function registerManualRunRoutes(app, { pool, requireDb, requireUser, sameOrigin, rateLimit, runForUser, writeRunDiagnostic }) {
  const manualRunsInFlight = new Map();

  app.post('/api/run', sameOrigin, requireDb, requireUser, ...(rateLimit ? [rateLimit] : []), async (req, res, next) => {
    try {
      const input = req.body?.userSeed;
      let userSeed = null;
      if (input !== undefined && input !== null) {
        const problem = typeof input.problem === 'string' ? input.problem.trim() : '';
        const plan = typeof input.plan === 'string' ? input.plan.trim() : '';
        if (!problem || (input.plan !== undefined && typeof input.plan !== 'string')) return res.status(400).json({ error: 'Enter a problem and an optional plan in your own words.' });
        if (problem.length > 500) return res.status(400).json({ error: 'A seed problem can hold at most 500 characters.' });
        if (plan.length > 1000) return res.status(400).json({ error: 'A seed plan can hold at most 1000 characters.' });
        userSeed = { problem, ...(plan ? { plan } : {}) };
      }
      const current = manualRunsInFlight.get(req.userId);
      if (current) return res.status(202).json({ outcome: 'running', executionId: current });
      const executionId = crypto.randomUUID();
      manualRunsInFlight.set(req.userId, executionId);
      const recorded = await writeRunDiagnostic(pool, {
        id: crypto.randomUUID(), userId: req.userId, runExecutionId: executionId, trigger: 'manual', attempt: 1,
        articles: 0, candidates: 0, valid: 0, dropCounts: {}, outcome: 'running', stage: 'pool', failureClass: 'none',
      });
      if (!recorded) {
        manualRunsInFlight.delete(req.userId);
        return res.status(503).json({ error: 'The run could not start. Try again later.' });
      }
      void runForUser(req.userId, 'manual', userSeed, executionId)
        .catch(async (error) => {
          await writeRunDiagnostic(pool, {
            id: crypto.randomUUID(), userId: req.userId, runExecutionId: executionId, trigger: 'manual', attempt: 1,
            articles: 0, candidates: 0, valid: 0, dropCounts: {}, outcome: 'request_failure', stage: 'pool',
            failureClass: 'instrument', errorCode: 'MANUAL_RUN_UNHANDLED', httpStatus: error?.status ?? 500,
            errorClass: error?.name || 'Error',
          });
        })
        .finally(() => { if (manualRunsInFlight.get(req.userId) === executionId) manualRunsInFlight.delete(req.userId); });
      return res.status(202).json({ outcome: 'running', executionId });
    } catch (error) {
      await writeRunDiagnostic(pool, {
        id: crypto.randomUUID(), userId: req.userId, runExecutionId: crypto.randomUUID(), trigger: 'manual', attempt: 1,
        articles: 0, candidates: 0, valid: 0, dropCounts: {}, outcome: 'request_failure',
        stage: 'pool', failureClass: 'instrument', errorCode: 'MANUAL_RUN_UNHANDLED',
        httpStatus: error?.httpStatus ?? error?.status ?? 500, errorClass: error?.name || 'Error',
      });
      next(error);
    }
  });

  app.get('/api/run/:executionId', requireDb, requireUser, async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT outcome, stage, failure_class, error_code, http_status, error_class, created_at, searches_attempted, searches_failed,
                articles, candidates, valid, places_found, drop_counts
         FROM run_diagnostics WHERE user_id=$1 AND run_execution_id=$2 AND trigger_kind='manual'
         ORDER BY created_at DESC, id DESC LIMIT 1`,
        [req.userId, req.params.executionId],
      );
      const row = result.rows[0];
      if (!row) return res.status(404).json({ error: 'This run was not found.' });
      if (row.outcome === 'running' || row.outcome === 'stage_completed' || row.outcome === 'floor_passed' || row.outcome === 'instrument_error'
        || (row.outcome === 'provider_error' && manualRunsInFlight.get(req.userId) === req.params.executionId)
        || row.outcome === 'generation_retry' || row.outcome === 'generation_passed') {
        if (Date.now() - new Date(row.created_at).getTime() > manualRunOrphanMs) {
          const recorded = await writeRunDiagnostic(pool, {
            id: crypto.randomUUID(), userId: req.userId, runExecutionId: req.params.executionId, trigger: 'manual', attempt: 1,
            articles: 0, candidates: 0, valid: 0, dropCounts: {}, outcome: 'request_failure', stage: row.stage,
            failureClass: 'instrument', errorCode: 'RUN_ORPHANED',
          });
          if (!recorded) return res.status(503).json({ error: 'The run status could not be saved. Try again later.' });
          if (manualRunsInFlight.get(req.userId) === req.params.executionId) manualRunsInFlight.delete(req.userId);
          return res.json({ outcome: 'request_failure', executionId: req.params.executionId,
            error: 'The run stopped before it finished. Try again later.' });
        }
        return res.json({ outcome: 'running', executionId: req.params.executionId, stage: row.stage });
      }
      if (row.outcome === 'set_saved') {
        const saved = await pool.query(
          `SELECT id FROM weeks WHERE user_id=$1
           AND created_at >= (SELECT MIN(created_at) FROM run_diagnostics WHERE user_id=$1 AND run_execution_id=$2)
           AND created_at <= (SELECT MAX(created_at) FROM run_diagnostics WHERE user_id=$1 AND run_execution_id=$2 AND outcome='set_saved')
           ORDER BY created_at DESC, id DESC LIMIT 1`, [req.userId, req.params.executionId],
        );
        if (!saved.rowCount) return res.status(202).json({ outcome: 'running', executionId: req.params.executionId, stage: row.stage });
        if (manualRunsInFlight.get(req.userId) === req.params.executionId) manualRunsInFlight.delete(req.userId);
        return res.json({ outcome: 'set_saved', executionId: req.params.executionId, weekId: saved.rows[0].id });
      }
      if (manualRunsInFlight.get(req.userId) === req.params.executionId) manualRunsInFlight.delete(req.userId);
      return res.json({ outcome: row.outcome, executionId: req.params.executionId,
        error: runFailureMessage(row), counts: { searchesAttempted: row.searches_attempted, searchesFailed: row.searches_failed,
          articles: row.articles, candidates: row.candidates, valid: row.valid, places: row.places_found, dropCounts: row.drop_counts } });
    } catch (error) { next(error); }
  });
}
