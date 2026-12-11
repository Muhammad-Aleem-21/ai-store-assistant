// AI layer: talks to Groq and Google Gemini (both have free tiers) using plain fetch.
// Each task prefers one provider and automatically falls back to the other.

const TIMEOUT_MS = 45000;

class AiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

async function postJSON(url, headers, body, label) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = data?.error?.message || res.statusText || 'request failed';
    throw new Error(`${label} ${res.status}: ${reason}`);
  }
  return data;
}

const providers = {
  groq: {
    label: 'Groq',
    enabled: () => Boolean(process.env.GROQ_API_KEY),
    model: () => process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    async call({ system, prompt }) {
      const data = await postJSON(
        'https://api.groq.com/openai/v1/chat/completions',
        { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        {
          model: this.model(),
          temperature: 0.6,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
        },
        'Groq'
      );
      return data?.choices?.[0]?.message?.content;
    },
  },

  gemini: {
    label: 'Gemini',
    enabled: () => Boolean(process.env.GEMINI_API_KEY),
    model: () => process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    async call({ system, prompt }) {
      const data = await postJSON(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model())}:generateContent`,
        { 'x-goog-api-key': process.env.GEMINI_API_KEY },
        {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.6, responseMimeType: 'application/json' },
        },
        'Gemini'
      );
      return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    },
  },
};

// content = quick writing jobs (Groq is fast); analysis = bigger reasoning jobs (Gemini first)
const ROUTING = {
  content: ['groq', 'gemini'],
  analysis: ['gemini', 'groq'],
};

function parseJSON(text) {
  const cleaned = String(text)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    /* fall through */
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      /* fall through */
    }
  }
  throw new Error('AI did not return valid JSON');
}

/**
 * Ask the AI for a JSON answer.
 * `shape(data)` may clean the data or throw; a throw makes us try the next provider.
 */
async function generateJSON({ task = 'content', system, prompt, shape }) {
  const order = (ROUTING[task] || ROUTING.content).filter((name) => providers[name].enabled());
  if (!order.length) {
    throw new AiError(
      'No AI provider is configured. Add GROQ_API_KEY and/or GEMINI_API_KEY to server/.env and restart the server.',
      503
    );
  }

  const errors = [];
  for (const name of order) {
    const provider = providers[name];
    try {
      const text = await provider.call({ system, prompt });
      if (!text) throw new Error('empty response');
      let data = parseJSON(text);
      if (shape) data = shape(data);
      return { data, provider: name, model: provider.model() };
    } catch (err) {
      errors.push(`${provider.label}: ${err.message}`);
      console.warn(`[ai] ${name} failed - ${err.message}`);
    }
  }
  throw new AiError(`AI request failed. ${errors.join(' | ')}`, 502);
}

function providerStatus() {
  return Object.fromEntries(
    Object.entries(providers).map(([name, p]) => [name, { enabled: p.enabled(), model: p.model() }])
  );
}

module.exports = { generateJSON, parseJSON, providerStatus, AiError };
