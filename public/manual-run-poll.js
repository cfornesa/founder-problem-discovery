window.pollManualRun = async function pollManualRun(executionId, request, onProgress, intervalMs = 2000, maxDurationMs = 30 * 60 * 1000) {
  const startedAt = Date.now();
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const status = await request(`/api/run/${encodeURIComponent(executionId)}`);
    if (status.outcome === 'running') {
      if (Date.now() - startedAt >= maxDurationMs) {
        return { outcome: 'request_failure', error: 'The run stopped before it finished. Try again later.' };
      }
      onProgress?.(status);
      continue;
    }
    return status;
  }
};
