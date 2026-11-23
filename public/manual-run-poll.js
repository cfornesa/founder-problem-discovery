window.pollManualRun = async function pollManualRun(executionId, request, onProgress, intervalMs = 2000) {
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const status = await request(`/api/run/${encodeURIComponent(executionId)}`);
    if (status.outcome === 'running') {
      onProgress?.(status);
      continue;
    }
    return status;
  }
};
