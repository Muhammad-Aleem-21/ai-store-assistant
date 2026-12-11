const mongoose = require('mongoose');

const { Schema } = mongoose;

const aiResultSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['description', 'recommendation', 'inventory', 'faq', 'insights'],
      required: true,
      index: true,
    },
    // draft = just generated, saved = reviewed/kept by a person, applied = written to the product
    status: { type: String, enum: ['draft', 'saved', 'applied'], default: 'draft', index: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    title: { type: String, trim: true, maxlength: 200 },
    input: { type: Schema.Types.Mixed, default: {} },
    output: { type: Schema.Types.Mixed, required: true },
    provider: String,
    model: String,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

aiResultSchema.index({ createdAt: -1 });

aiResultSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('AiResult', aiResultSchema);
