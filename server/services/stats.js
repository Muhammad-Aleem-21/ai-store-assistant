const Product = require('../models/Product');

const isLow = { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }] };

async function getStoreStats() {
  const [totals] = await Product.aggregate([
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        totalUnits: { $sum: '$stock' },
        inventoryValue: { $sum: { $multiply: ['$price', '$stock'] } },
        avgPrice: { $avg: '$price' },
        unitsSold30d: { $sum: '$unitsSold30d' },
        estRevenue30d: { $sum: { $multiply: ['$price', '$unitsSold30d'] } },
        outOfStock: { $sum: { $cond: [{ $lte: ['$stock', 0] }, 1, 0] } },
        lowStock: { $sum: { $cond: [isLow, 1, 0] } },
      },
    },
  ]);

  const byCategory = await Product.aggregate([
    {
      $group: {
        _id: '$category',
        products: { $sum: 1 },
        units: { $sum: '$stock' },
        value: { $sum: { $multiply: ['$price', '$stock'] } },
        lowStock: { $sum: { $cond: [{ $lte: ['$stock', '$lowStockThreshold'] }, 1, 0] } },
      },
    },
    { $sort: { products: -1, _id: 1 } },
    { $project: { _id: 0, category: '$_id', products: 1, units: 1, value: 1, lowStock: 1 } },
  ]);

  const lowStockItems = await Product.find({ $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
    .sort({ stock: 1 })
    .limit(8)
    .select('name category stock lowStockThreshold unitsSold30d')
    .lean();

  const topSellers = await Product.find({ unitsSold30d: { $gt: 0 } })
    .sort({ unitsSold30d: -1 })
    .limit(5)
    .select('name category price stock unitsSold30d')
    .lean();

  const t = totals || {};
  return {
    totalProducts: t.totalProducts || 0,
    totalUnits: t.totalUnits || 0,
    inventoryValue: round(t.inventoryValue),
    avgPrice: round(t.avgPrice),
    unitsSold30d: t.unitsSold30d || 0,
    estRevenue30d: round(t.estRevenue30d),
    outOfStock: t.outOfStock || 0,
    lowStock: t.lowStock || 0,
    byCategory,
    lowStockItems,
    topSellers,
  };
}

function round(n) {
  return Math.round((n || 0) * 100) / 100;
}

module.exports = { getStoreStats };
