import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../server.js';

async function withServer(options, fn) {
  const server = createAppServer(options);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections?.();
    });
  }
}

function postGradbuddy(baseUrl, body, raw = false) {
  return fetch(`${baseUrl}/api/gradbuddy-plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Connection: 'close' },
    body: raw ? body : JSON.stringify(body),
  });
}

const planResponse = {
  person: { major: 'Economics', tuition: 18975 },
  context: { college_id: '174066', college_name: 'University of Minnesota-Twin Cities' },
  outcome: { kind: 'plan' },
  result: { total_borrowed: 39008.32 },
  link: { url: 'https://uat.gradbuddy.io/undergrad-planner?plan=test', partner: null },
};

const validPerson = {
  college: 174066,
  major: 'Economics',
  degree_type: 'bachelors',
  state: 'MN',
  family_income: 48000,
  parent_contribution: 2500,
};

test('POST /api/gradbuddy-plan forwards the documented request and preserves the plan response', async () => {
  let request;
  let firecrawlCalls = 0;
  const body = {
    partner: 'termslint-test',
    person: { ...validPerson },
  };
  const gradbuddyFetchImpl = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, text: async () => JSON.stringify(planResponse) };
  };

  await withServer({
    apiKey: '',
    fetchImpl: async () => { firecrawlCalls += 1; throw new Error('must not call Firecrawl'); },
    gradbuddyFetchImpl,
  }, async (baseUrl) => {
    const res = await postGradbuddy(baseUrl, body);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.person.major, 'Economics');
    assert.equal(data.context.college_id, '174066');
    assert.equal(data.result.total_borrowed, 39008.32);
    assert.equal(data.link.url, planResponse.link.url);
  });

  assert.equal(request.url, 'https://plan.gradbuddy.io/v1/plan');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers['Content-Type'], 'application/json');
  assert.equal(request.options.redirect, 'error');
  assert.deepEqual(JSON.parse(request.options.body), body);
  assert.equal(firecrawlCalls, 0);
});

test('POST /api/gradbuddy-plan rejects invalid envelopes and person data without calling GradBuddy', async () => {
  let calls = 0;
  const gradbuddyFetchImpl = async () => { calls += 1; throw new Error('must not fetch'); };
  await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
    for (const body of [
      { person: {}, extra: 'not allowed' },
      { person: null },
      { person: {}, partner: '' },
      { person: {}, partner: 123 },
      { person: {} },
      { person: { college: 174066 } },
      { person: { ...validPerson, college: 0 } },
      { person: { ...validPerson, major: '' } },
      { person: { ...validPerson, degree_type: '' } },
      { person: { ...validPerson, state: 'M' } },
      { person: { ...validPerson, family_income: -1 } },
      { person: { ...validPerson, parent_contribution: '2500' } },
      { person: { ...validPerson, unexpected: true } },
    ]) {
      const res = await postGradbuddy(baseUrl, body);
      assert.equal(res.status, 400);
      assert.equal((await res.json()).ok, false);
    }
  });
  assert.equal(calls, 0);
});

test('POST /api/gradbuddy-plan rejects invalid JSON and oversized bodies', async () => {
  let calls = 0;
  const gradbuddyFetchImpl = async () => { calls += 1; throw new Error('must not fetch'); };
  await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
    const invalid = await postGradbuddy(baseUrl, '{', true);
    assert.equal(invalid.status, 400);

    const oversized = await postGradbuddy(baseUrl, {
      person: { padding: 'x'.repeat(17_000) },
    });
    assert.equal(oversized.status, 413);
  });
  assert.equal(calls, 0);
});

test('POST /api/gradbuddy-plan sanitizes upstream errors', async () => {
  let responseRead = false;
  const gradbuddyFetchImpl = async () => ({
    ok: false,
    status: 400,
    text: async () => {
      responseRead = true;
      return JSON.stringify({ error: 'secret upstream detail' });
    },
  });
  await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
    const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
    assert.equal(res.status, 502);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.equal(data.error, 'GradBuddy request failed (400).');
    assert.equal(JSON.stringify(data).includes('secret upstream detail'), false);
  });
  assert.equal(responseRead, false);
});

test('POST /api/gradbuddy-plan returns a safe timeout response', async () => {
  const gradbuddyFetchImpl = (_url, options) => new Promise((_, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'TimeoutError'));
    if (options.signal.aborted) abort();
    else options.signal.addEventListener('abort', abort, { once: true });
  });
  await withServer({ gradbuddyFetchImpl, gradbuddyTimeoutMs: 10 }, async (baseUrl) => {
    const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
    assert.equal(res.status, 504);
    assert.equal((await res.json()).error, 'Timed out fetching plan via GradBuddy.');
  });
});

test('POST /api/gradbuddy-plan rejects invalid upstream JSON', async () => {
  const gradbuddyFetchImpl = async () => ({
    ok: true,
    status: 200,
    text: async () => 'not json',
  });
  await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
    const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
    assert.equal(res.status, 502);
    assert.equal((await res.json()).error, 'Could not fetch plan via GradBuddy.');
  });
});

test('POST /api/gradbuddy-plan rejects an oversized upstream response', async () => {
  const gradbuddyFetchImpl = async () => ({
    ok: true,
    status: 200,
    text: async () => 'x'.repeat(1_000_001),
  });
  await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
    const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).error, 'GradBuddy response was too large.');
  });
});

test('POST /api/gradbuddy-plan does not turn an upstream error into ok: true', async () => {
  for (const payload of [
    { ok: false, error: 'secret upstream detail' },
    { success: false, error: 'secret upstream detail' },
  ]) {
    const gradbuddyFetchImpl = async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(payload),
    });
    await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
      const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
      assert.equal(res.status, 502);
      const data = await res.json();
      assert.equal(data.ok, false);
      assert.equal(data.error, 'GradBuddy returned an error response.');
      assert.equal(JSON.stringify(data).includes('secret upstream detail'), false);
    });
  }
});

test('POST /api/gradbuddy-plan rejects non-HTTPS and malformed link URLs', async () => {
  for (const url of ['javascript:alert(1)', 'http://example.com/plan', 'not a URL']) {
    const gradbuddyFetchImpl = async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        ...planResponse,
        link: { ...planResponse.link, url },
      }),
    });
    await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
      const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
      assert.equal(res.status, 502);
      const data = await res.json();
      assert.equal(data.ok, false);
      assert.equal(data.error, 'GradBuddy returned an invalid response.');
      assert.equal(JSON.stringify(data).includes(url), false);
    });
  }
});

test('POST /api/gradbuddy-plan checks Content-Length before reading the response', async () => {
  let responseRead = false;
  const gradbuddyFetchImpl = async () => ({
    ok: true,
    status: 200,
    headers: {
      get: (name) => name === 'content-length' ? '1000001' : null,
    },
    text: async () => {
      responseRead = true;
      return '{}';
    },
  });
  await withServer({ gradbuddyFetchImpl }, async (baseUrl) => {
    const res = await postGradbuddy(baseUrl, { person: { ...validPerson } });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).error, 'GradBuddy response was too large.');
  });
  assert.equal(responseRead, false);
});