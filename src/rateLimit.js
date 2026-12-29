const DEFAULT_MAX_REQUESTS = 60;
const DEFAULT_WINDOW_MS = 60_000;

export function createRateLimiter(options = {}) {
  const {
    maxRequests = DEFAULT_MAX_REQUESTS,
    windowMs = DEFAULT_WINDOW_MS,
    now = Date.now,
  } = options || {};
  const limit = Number.isInteger(maxRequests) && maxRequests > 0
    ? maxRequests
    : DEFAULT_MAX_REQUESTS;
  const window = Number.isFinite(windowMs) && windowMs > 0
    ? windowMs
    : DEFAULT_WINDOW_MS;
  const clients = new Map();
  let lastPrune = now();

  function prune(timestamp) {
    if (timestamp - lastPrune < window) return;
    for (const [key, entry] of clients) {
      if (timestamp >= entry.resetAt) clients.delete(key);
    }
    lastPrune = timestamp;
  }

  return {
    consume(clientKey) {
      const timestamp = now();
      prune(timestamp);
      let entry = clients.get(clientKey);
      if (!entry || timestamp >= entry.resetAt) {
        entry = { count: 0, resetAt: timestamp + window };
        clients.set(clientKey, entry);
      }

      if (entry.count >= limit) {
        return {
          allowed: false,
          retryAfter: Math.max(1, Math.ceil((entry.resetAt - timestamp) / 1000)),
        };
      }

      entry.count += 1;
      return {
        allowed: true,
        remaining: limit - entry.count,
        resetAt: entry.resetAt,
      };
    },
  };
}

export function getClientKey(req) {
  // Do not trust X-Forwarded-For unless a trusted proxy is configured separately.
  const address = req.socket?.remoteAddress || 'unknown';
  return address.startsWith('::ffff:') ? address.slice(7) : address;
}