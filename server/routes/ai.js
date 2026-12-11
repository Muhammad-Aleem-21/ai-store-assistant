const express = require('express');
const rateLimit = require('express-rate-limit');
const Product = require('../models/Product');
const AiResult = require('../models/AiResult');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');
const { generateJSON, providerStatus, AiError } = require('../services/ai');
const prompts = require('../services/prompts');
const normalize = require('../services/normalize');
const { getStoreStats } = require('../services/stats');

const router = express.Router();
router.use(protect);

router.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many AI requests. Please wait a minute and try again.' },
  })
);

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const bad = (message, status = 400) => Object.assign(new Error(message), { status });

async function productOr404(id) {
  const product = await Product.findById(String(id || '')).lean();
  if (!product) throw bad('Product not found', 404);
  return product;
}

const save = (req, fields) => AiResult.create({ createdBy: req.user._id, ...fields });

router.get('/status', (req, res) => res.json(providerStatus()));

// 1) Product description + SEO title
router.post(
  '/description',
  asyncHandler(async (req, res) => {
    const product = await productOr404(req.body?.productId);
    const tone = clip(req.body?.tone, 60) || 'friendly and professional';

    const { data, provider, model } = await generateJSON({
      task: 'content',
      system: prompts.SYSTEM,
      prompt: prompts.description(product, tone),
      shape: (d) => {
        const out = normalize.description(d);
        if (!out.title || !out.description) throw new Error('missing title or description');
        return out;
      },
    });

    const result = await save(req, {
      type: 'description',
      product: product._id,
      title: `Description & SEO: ${product.name}`,
      input: { tone },
      output: data,
      provider,
      model,
    });
    res.status(201).json({ result });
  })
);

// 2) Recommendations from customer preferences
router.post(
  '/recommendations',
  asyncHandler(async (req, res) => {
    const preferences = clip(req.body?.preferences, 600);
    if (!preferences) throw bad('Describe what the customer is looking for');
    const budget = Number(req.body?.budget) > 0 ? Number(req.body.budget) : null;

    const filter = { stock: { $gt: 0 } };
    if (budget) filter.price = { $lte: budget };
    const catalog = await Product.find(filter).sort({ unitsSold30d: -1 }).limit(60).lean();
    if (!catalog.length) throw bad('There are no in-stock products to recommend' + (budget ? ' within that budget' : ''));
    const byId = new Map(catalog.map((p) => [String(p._id), p]));

    const { data, provider, model } = await generateJSON({
      task: 'analysis',
      system: prompts.SYSTEM,
      prompt: prompts.recommendations(preferences, catalog),
      shape: (d) => {
        const seen = new Set();
        const recs = (Array.isArray(d.recommendations) ? d.recommendations : [])
          .filter((r) => byId.has(String(r?.productId)) && !seen.has(String(r.productId)) && seen.add(String(r.productId)))
          .slice(0, 5)
          .map((r) => {
            const p = byId.get(String(r.productId));
            return { productId: String(p._id), name: p.name, category: p.category, price: p.price, reason: r.reason, matchScore: r.matchScore };
          });
        if (!recs.length) throw new Error('no valid product matches returned');
        return normalize.recommendation({ summary: d.summary, recommendations: recs });
      },
    });

    const result = await save(req, {
      type: 'recommendation',
      title: `Recommendations: ${preferences.slice(0, 60)}`,
      input: { preferences, budget },
      output: data,
      provider,
      model,
    });
    res.status(201).json({ result });
  })
);

// 3) Low-stock analysis + inventory actions
router.post(
  '/inventory',
  asyncHandler(async (req, res) => {
    const low = await Product.find({ $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
      .sort({ stock: 1 })
      .limit(40)
      .lean();
    if (!low.length) return res.json({ result: null, message: 'No products are low on stock right now.' });

    const rows = low.map((p) => {
      const daily = p.unitsSold30d / 30;
      return {
        productId: String(p._id),
        name: p.name,
        category: p.category,
        price: p.price,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        unitsSold30d: p.unitsSold30d,
        daysLeft: daily > 0 ? Math.round((p.stock / daily) * 10) / 10 : null,
      };
    });
    const rowById = new Map(rows.map((r) => [r.productId, r]));
    const order = { critical: 0, high: 1, medium: 2, low: 3 };

    const { data, provider, model } = await generateJSON({
      task: 'analysis',
      system: prompts.SYSTEM,
      prompt: prompts.inventory(rows),
      shape: (d) => {
        const seen = new Set();
        const actions = (Array.isArray(d.actions) ? d.actions : [])
          .filter((a) => rowById.has(String(a?.productId)) && !seen.has(String(a.productId)) && seen.add(String(a.productId)))
          .map((a) => {
            const r = rowById.get(String(a.productId));
            // numbers come from the database, never from the AI
            return { ...a, productId: r.productId, name: r.name, stock: r.stock, daysLeft: r.daysLeft };
          });
        if (!actions.length) throw new Error('no valid inventory actions returned');
        const out = normalize.inventory({ summary: d.summary, actions });
        out.actions.sort((a, b) => order[a.urgency] - order[b.urgency]);
        return out;
      },
    });

    const result = await save(req, {
      type: 'inventory',
      title: `Inventory review (${rows.length} low-stock products)`,
      input: { lowStockCount: rows.length },
      output: data,
      provider,
      model,
    });
    res.status(201).json({ result });
  })
);

// 4) Customer product questions: answer one, or generate common Q&As
router.post(
  '/faq',
  asyncHandler(async (req, res) => {
    const product = await productOr404(req.body?.productId);
    const question = clip(req.body?.question, 500);

    const { data, provider, model } = await generateJSON({
      task: 'content',
      system: prompts.SYSTEM,
      prompt: prompts.faq(product, question),
      shape: (d) => {
        if (question) {
          const out = normalize.faq({ ...d, question });
          if (!out.answer) throw new Error('missing answer');
          return out;
        }
        const out = normalize.faq({ faqs: d.faqs });
        if (!out.faqs?.length) throw new Error('no Q&As returned');
        return out;
      },
    });

    const result = await save(req, {
      type: 'faq',
      product: product._id,
      title: question ? `Q&A: ${question.slice(0, 70)}` : `Common questions: ${product.name}`,
      input: { question: question || null },
      output: data,
      provider,
      model,
    });
    res.status(201).json({ result });
  })
);

// 5) Store-wide insights for the dashboard
router.post(
  '/insights',
  asyncHandler(async (req, res) => {
    const stats = await getStoreStats();
    if (!stats.totalProducts) throw bad('Add some products first, then ask for insights');

    const { data, provider, model } = await generateJSON({
      task: 'analysis',
      system: prompts.SYSTEM,
      prompt: prompts.insights(stats),
      shape: (d) => {
        const out = normalize.insights(d);
        if (!out.insights.length) throw new Error('no insights returned');
        return out;
      },
    });

    const result = await save(req, {
      type: 'insights',
      title: 'Store insights',
      input: { totalProducts: stats.totalProducts },
      output: data,
      provider,
      model,
    });
    res.status(201).json({ result });
  })
);

module.exports = router;
module.exports.AiError = AiError;
