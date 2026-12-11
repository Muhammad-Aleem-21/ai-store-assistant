// Turns whatever the AI (or an edited form) sends into a clean, predictable shape.

const str = (v, max = 2000) => (v == null ? '' : String(v)).trim().slice(0, max);
const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const arr = (v) => (Array.isArray(v) ? v : []);
const strList = (v, max, len) =>
  arr(typeof v === 'string' ? v.split(/\r?\n|,/) : v)
    .map((x) => str(x, len))
    .filter(Boolean)
    .slice(0, max);
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);

function description(o = {}) {
  return {
    title: str(o.title, 120),
    metaDescription: str(o.metaDescription, 160),
    description: str(o.description, 5000),
    bulletPoints: strList(o.bulletPoints, 8, 300),
    keywords: strList(o.keywords, 12, 60),
  };
}

function faq(o = {}) {
  const out = {};
  if (o.question !== undefined || o.answer !== undefined) {
    out.question = str(o.question, 500);
    out.answer = str(o.answer, 3000);
    out.confidence = oneOf(o.confidence, ['high', 'medium', 'low'], 'medium');
    out.needsHumanReview = Boolean(o.needsHumanReview);
  }
  if (Array.isArray(o.faqs)) {
    out.faqs = o.faqs
      .map((f) => ({ question: str(f?.question, 500), answer: str(f?.answer, 3000) }))
      .filter((f) => f.question && f.answer)
      .slice(0, 10);
  }
  return out;
}

function recommendation(o = {}) {
  return {
    summary: str(o.summary, 600),
    recommendations: arr(o.recommendations)
      .slice(0, 10)
      .map((r) => ({
        productId: str(r?.productId, 40),
        name: str(r?.name, 150),
        category: str(r?.category, 60),
        price: num(r?.price),
        reason: str(r?.reason, 600),
        matchScore: clamp(Math.round(num(r?.matchScore)), 0, 10),
      })),
  };
}

const URGENCY = ['critical', 'high', 'medium', 'low'];

function inventory(o = {}) {
  return {
    summary: str(o.summary, 800),
    actions: arr(o.actions)
      .slice(0, 50)
      .map((a) => ({
        productId: str(a?.productId, 40),
        name: str(a?.name, 150),
        stock: Math.max(0, Math.round(num(a?.stock))),
        daysLeft: a?.daysLeft == null || a?.daysLeft === '' ? null : Math.max(0, num(a.daysLeft)),
        urgency: oneOf(a?.urgency, URGENCY, 'medium'),
        action: str(a?.action, 200),
        suggestedReorderQty: Math.max(0, Math.round(num(a?.suggestedReorderQty))),
        reason: str(a?.reason, 600),
      })),
  };
}

function insights(o = {}) {
  return {
    headline: str(o.headline, 400),
    insights: arr(o.insights)
      .slice(0, 10)
      .map((i) => ({
        title: str(i?.title, 150),
        detail: str(i?.detail, 800),
        type: oneOf(i?.type, ['opportunity', 'risk', 'info'], 'info'),
      }))
      .filter((i) => i.title || i.detail),
    recommendedActions: strList(o.recommendedActions, 8, 300),
  };
}

const byType = { description, faq, recommendation, inventory, insights };

function normalizeOutput(type, output) {
  const fn = byType[type];
  if (!fn) throw Object.assign(new Error(`Unknown result type "${type}"`), { status: 400 });
  return fn(output);
}

module.exports = { description, faq, recommendation, inventory, insights, normalizeOutput, URGENCY };
