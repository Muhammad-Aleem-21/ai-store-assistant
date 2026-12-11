const mongoose = require('mongoose');

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 500 },
    answer: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { _id: false }
);

const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 150 },
    sku: { type: String, trim: true, maxlength: 60, unique: true, sparse: true },
    category: { type: String, required: [true, 'Category is required'], trim: true, maxlength: 60 },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    stock: { type: Number, required: [true, 'Stock is required'], min: [0, 'Stock cannot be negative'], default: 0, validate: wholeNumber },
    lowStockThreshold: { type: Number, min: 0, default: 10, validate: wholeNumber },
    unitsSold30d: { type: Number, min: 0, default: 0, validate: wholeNumber },

    description: { type: String, trim: true, maxlength: 5000, default: '' },
    seoTitle: { type: String, trim: true, maxlength: 120, default: '' },
    metaDescription: { type: String, trim: true, maxlength: 300, default: '' },
    keywords: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    faqs: { type: [faqSchema], default: [] },
  },
  { timestamps: true }
);

productSchema.virtual('stockStatus').get(function () {
  if (this.stock <= 0) return 'out';
  if (this.stock <= this.lowStockThreshold) return 'low';
  return 'ok';
});

productSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

module.exports = mongoose.model('Product', productSchema);
