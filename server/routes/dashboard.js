const express = require('express');
const AiResult = require('../models/AiResult');
const { protect } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/error');
const { getStoreStats } = require('../services/stats');

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [stats, byStatus, latestInsights, recentResults] = await Promise.all([
      getStoreStats(),
      AiResult.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      AiResult.findOne({ type: 'insights' }).sort({ createdAt: -1 }),
      AiResult.find().sort({ createdAt: -1 }).limit(5).populate('product', 'name'),
    ]);

    const ai = { total: 0, draft: 0, saved: 0, applied: 0 };
    for (const row of byStatus) {
      ai[row._id] = row.count;
      ai.total += row.count;
    }
    res.json({ stats, ai, latestInsights, recentResults });
  })
);

module.exports = router;
