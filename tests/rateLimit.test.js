import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter, getClientKey } from '../src/rateLimit.js';

test('rate limiter tracks clients independently and resets the window', () => {
  let now = 0;
  const limiter = createRateLimiter({
    maxRequests: 2,
    windowMs: 1_000,
    now: () => now,
  });

  assert.equal(limiter.consume('client-a').allowed, true);
  assert.equal(limiter.consume('client-a').allowed, true);
  const blocked = limiter.consume('client-a');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfter, 1);
  assert.equal(limiter.consume('client-b').allowed, true);

  now = 1_000;
  assert.equal(limiter.consume('client-a').allowed, true);
});

test('client keys normalize IPv4-mapped IPv6 addresses', () => {
  assert.equal(
    getClientKey({ socket: { remoteAddress: '::ffff:127.0.0.1' } }),
    '127.0.0.1',
  );
  assert.equal(getClientKey({ socket: {} }), 'unknown');
});