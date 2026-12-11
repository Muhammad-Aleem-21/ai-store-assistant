const test = require('node:test');
const assert = require('node:assert');
const { generateJSON, parseJSON, AiError } = require('../services/ai');
const normalize = require('../services/normalize');

const realFetch = global.fetch;
const reply = (status, body) => Promise.resolve({ ok: status < 400, status, statusText: 'x', json: async () => body });
const groqOk = (obj) => reply(200, { choices: [{ message: { content: JSON.stringify(obj) } }] });
const geminiOk = (obj) => reply(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });

function withKeys(keys, fn) {
  return async () => {
    const saved = { g: process.env.GROQ_API_KEY, m: process.env.GEMINI_API_KEY };
    process.env.GROQ_API_KEY = keys.groq || '';
    process.env.GEMINI_API_KEY = keys.gemini || '';
    try {
      await fn();
    } finally {
      global.fetch = realFetch;
      process.env.GROQ_API_KEY = saved.g || '';
      process.env.GEMINI_API_KEY = saved.m || '';
    }
  };
}

test('parseJSON handles code fences and surrounding text', () => {
  assert.deepStrictEqual(parseJSON('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepStrictEqual(parseJSON('Sure! {"a":2} hope that helps'), { a: 2 });
  assert.throws(() => parseJSON('no json here'));
});

test('no keys configured -> clear 503 error', withKeys({}, async () => {
  await assert.rejects(generateJSON({ system: 's', prompt: 'p' }), (e) => e instanceof AiError && e.status === 503);
}));

test('content task uses Groq first', withKeys({ groq: 'k1', gemini: 'k2' }, async () => {
  const urls = [];
  global.fetch = (url) => {
    urls.push(String(url));
    return groqOk({ ok: true });
  };
  const out = await generateJSON({ task: 'content', system: 's', prompt: 'p' });
  assert.strictEqual(out.provider, 'groq');
  assert.match(urls[0], /groq\.com/);
}));

test('analysis task uses Gemini first, key sent in header not URL', withKeys({ groq: 'k1', gemini: 'k2' }, async () => {
  let seen;
  global.fetch = (url, opts) => {
    seen = { url: String(url), headers: opts.headers };
    return geminiOk({ ok: true });
  };
  const out = await generateJSON({ task: 'analysis', system: 's', prompt: 'p' });
  assert.strictEqual(out.provider, 'gemini');
  assert.ok(!seen.url.includes('k2'));
  assert.strictEqual(seen.headers['x-goog-api-key'], 'k2');
}));

test('falls back to the other provider when the first fails (rate limit)', withKeys({ groq: 'k1', gemini: 'k2' }, async () => {
  global.fetch = (url) =>
    String(url).includes('groq')
      ? reply(429, { error: { message: 'rate limit' } })
      : geminiOk({ fine: true });
  const out = await generateJSON({ task: 'content', system: 's', prompt: 'p' });
  assert.strictEqual(out.provider, 'gemini');
  assert.deepStrictEqual(out.data, { fine: true });
}));

test('shape() failure triggers fallback; both failing gives a 502', withKeys({ groq: 'k1', gemini: 'k2' }, async () => {
  global.fetch = (url) => (String(url).includes('groq') ? groqOk({ bad: 1 }) : geminiOk({ title: 'T' }));
  const shape = (d) => {
    if (!d.title) throw new Error('missing title');
    return d;
  };
  const out = await generateJSON({ task: 'content', system: 's', prompt: 'p', shape });
  assert.strictEqual(out.provider, 'gemini');

  global.fetch = () => groqOk({ bad: 1 });
  await assert.rejects(generateJSON({ task: 'content', system: 's', prompt: 'p', shape }), (e) => e.status === 502);
}));

test('works with only one provider configured', withKeys({ gemini: 'k2' }, async () => {
  global.fetch = () => geminiOk({ x: 1 });
  const out = await generateJSON({ task: 'content', system: 's', prompt: 'p' });
  assert.strictEqual(out.provider, 'gemini');
}));

test('normalize: description coerces types and trims lengths', () => {
  const out = normalize.description({ title: 'x'.repeat(500), keywords: 'a, b, c', bulletPoints: null });
  assert.strictEqual(out.title.length, 120);
  assert.deepStrictEqual(out.keywords, ['a', 'b', 'c']);
  assert.deepStrictEqual(out.bulletPoints, []);
});

test('normalize: inventory fixes bad urgency and negative numbers', () => {
  const out = normalize.inventory({
    actions: [{ productId: '1', urgency: 'URGENT!!', suggestedReorderQty: -5, stock: '3', daysLeft: null }],
  });
  assert.strictEqual(out.actions[0].urgency, 'medium');
  assert.strictEqual(out.actions[0].suggestedReorderQty, 0);
  assert.strictEqual(out.actions[0].stock, 3);
  assert.strictEqual(out.actions[0].daysLeft, null);
});

test('normalize: faq drops incomplete pairs; recommendation clamps score', () => {
  const f = normalize.faq({ faqs: [{ question: 'Q', answer: '' }, { question: 'Q2', answer: 'A2' }] });
  assert.strictEqual(f.faqs.length, 1);
  const r = normalize.recommendation({ recommendations: [{ productId: 'a', matchScore: 99 }] });
  assert.strictEqual(r.recommendations[0].matchScore, 10);
});

test('normalizeOutput rejects unknown types', () => {
  assert.throws(() => normalize.normalizeOutput('nope', {}), /Unknown result type/);
});
