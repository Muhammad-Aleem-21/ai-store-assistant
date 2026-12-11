const express = require('express');
const AiResult = require('../models/AiResult');
const Product = require('../models/Product');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');
const { normalizeOutput } = require('../services/normalize');

const router = express.Router();
router.use(protect);

const TYPES = ['description', 'recommendation', 'inventory', 'faq', 'insights'];
const STATUSES = ['draft', 'saved', 'applied'];
const bad = (message, status = 400) => Object.assign(new Error(message), { status });

async function findOr404(id) {
  const result = await AiResult.findById(id).populate('product', 'name category');
  if (!result) throw bad('Suggestion not found', 404);
  return result;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const filter = {};
    if (TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.product) filter.product = String(req.query.product);

    const [items, total] = await Promise.all([
      AiResult.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('product', 'name category'),
      AiResult.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json({ result: await findOr404(req.params.id) });
  })
);

// Edit the text of a suggestion and/or keep it (draft -> saved).
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await findOr404(req.params.id);

    if (req.body?.output !== undefined) {
      const o = req.body.output;
      if (!o || typeof o !== 'object' || Array.isArray(o)) throw bad('"output" must be an object');
      result.output = normalizeOutput(result.type, o);
      result.markModified('output');
    }
    if (['draft', 'saved'].includes(req.body?.status) && result.status !== 'applied') {
      result.status = req.body.status;
    }
    await result.save();
    res.json({ result });
  })
);

// Write an accepted suggestion onto the product (descriptions/SEO and Q&As).
router.post(
  '/:id/apply',
  asyncHandler(async (req, res) => {
    const result = await findOr404(req.params.id);
    if (!['description', 'faq'].includes(result.type)) {
      throw bad('This kind of suggestion has nothing to apply. Use Save to keep it.');
    }
    if (!result.product) throw bad('The product for this suggestion no longer exists', 404);
    const product = await Product.findById(result.product._id);
    if (!product) throw bad('The product for this suggestion no longer exists', 404);

    const out = result.output;
    if (result.type === 'description') {
      product.description = out.description;
      product.seoTitle = out.title;
      product.metaDescription = out.metaDescription;
      product.keywords = out.keywords;
    } else {
      const items = out.faqs?.length ? out.faqs : out.question && out.answer ? [{ question: out.question, answer: out.answer }] : [];
      if (!items.length) throw bad('There is no answer to apply yet');
      const known = new Set(product.faqs.map((f) => f.question.toLowerCase()));
      for (const item of items) {
        if (!known.has(item.question.toLowerCase())) product.faqs.push(item);
      }
    }
    await product.save();

    result.status = 'applied';
    await result.save();
    res.json({ result, product });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await findOr404(req.params.id);
    await result.deleteOne();
    res.json({ message: 'Suggestion deleted' });
  })
);

module.exports = router;
