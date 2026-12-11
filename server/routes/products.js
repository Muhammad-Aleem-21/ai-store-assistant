const express = require('express');
const Product = require('../models/Product');
const AiResult = require('../models/AiResult');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');

const router = express.Router();
router.use(protect);

const FIELDS = [
  'name', 'sku', 'category', 'price', 'stock', 'lowStockThreshold', 'unitsSold30d',
  'description', 'seoTitle', 'metaDescription', 'keywords', 'tags',
];
const NUMERIC = ['price', 'stock', 'lowStockThreshold', 'unitsSold30d'];
const SORTABLE = ['name', 'price', 'stock', 'createdAt', 'unitsSold30d', 'category'];

const toList = (v) =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [])
    .map((s) => String(s).trim())
    .filter(Boolean)
    .slice(0, 30);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pickFields(body = {}) {
  const out = {};
  for (const f of FIELDS) if (body[f] !== undefined) out[f] = body[f];
  for (const f of NUMERIC) {
    if (out[f] === undefined) continue;
    if (out[f] === '') {
      // a cleared optional box falls back to its default; price and stock stay required
      if (f === 'lowStockThreshold' || f === 'unitsSold30d') delete out[f];
    } else {
      out[f] = Number(out[f]);
    }
  }
  if (out.keywords !== undefined) out.keywords = toList(out.keywords);
  if (out.tags !== undefined) out.tags = toList(out.tags);
  if (out.sku !== undefined && String(out.sku).trim() === '') out.sku = undefined;
  return out;
}

async function findOr404(id) {
  const product = await Product.findById(id);
  if (!product) throw Object.assign(new Error('Product not found'), { status: 404 });
  return product;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filter = {};
    const q = String(req.query.q || '').trim().slice(0, 100);
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { category: rx }, { sku: rx }, { tags: rx }];
    }
    if (req.query.category) filter.category = String(req.query.category);

    const status = req.query.status;
    if (status === 'out') filter.stock = { $lte: 0 };
    else if (status === 'low') filter.$expr = { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }] };
    else if (status === 'ok') filter.$expr = { $gt: ['$stock', '$lowStockThreshold'] };

    let sort = { createdAt: -1 };
    const sortParam = String(req.query.sort || '');
    const sortKey = sortParam.replace(/^-/, '');
    if (SORTABLE.includes(sortKey)) sort = { [sortKey]: sortParam.startsWith('-') ? -1 : 1 };

    const [items, total] = await Promise.all([
      Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const categories = await Product.distinct('category');
    res.json({ categories: categories.sort((a, b) => a.localeCompare(b)) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json({ product: await findOr404(req.params.id) });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const product = await Product.create(pickFields(req.body));
    res.status(201).json({ product });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const product = await findOr404(req.params.id);
    product.set(pickFields(req.body));
    await product.save();
    res.json({ product });
  })
);

// Quick stock change, e.g. after receiving a delivery.
router.patch(
  '/:id/stock',
  asyncHandler(async (req, res) => {
    const product = await findOr404(req.params.id);
    product.stock = Number(req.body?.stock);
    await product.save();
    res.json({ product });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const product = await findOr404(req.params.id);
    await Promise.all([product.deleteOne(), AiResult.deleteMany({ product: product._id })]);
    res.json({ message: 'Product deleted' });
  })
);

module.exports = router;
