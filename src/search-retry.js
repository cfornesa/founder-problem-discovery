const DEFAULT_429_DELAYS_MS = [5000, 15000, 30000];

function retryAfterMs(response, now) {
  const value = response.headers?.get?.('retry-after');
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

export async function fetchWith429Retry(url, options, { fetchImpl = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), deadline = Infinity, now = Date.now, onRetry = () => {} } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetchImpl(url, options);
    if (response.status !== 429 || attempt === DEFAULT_429_DELAYS_MS.length) return response;
    onRetry(response, attempt + 1);
    const requestedDelay = retryAfterMs(response, now());
    const delay = requestedDelay === null ? DEFAULT_429_DELAYS_MS[attempt] : Math.max(DEFAULT_429_DELAYS_MS[attempt], requestedDelay);
    const remaining = deadline - now();
    if (remaining <= 0 || delay >= remaining) return response;
    await sleep(delay);
  }
}

export async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (true) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await mapper(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
