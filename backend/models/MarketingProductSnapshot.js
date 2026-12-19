import mongoose from 'mongoose';
import { MARKETING_PRIORITY_ENUM } from './marketing/sharedSubschemas.js';

const marketingProductSnapshotSchema = new mongoose.Schema(
  {
    productCode: { type: String, trim: true },
    snapshotDate: { type: Date, default: Date.now },
    productName: { type: String, trim: true, required: true },
    productDescription: { type: String, trim: true },
    measurementUnit: { type: String, trim: true },
    stockQuantity: { type: Number, default: 0, min: 0 },
    availableStockQuantity: { type: Number, default: 0, min: 0 },
    unitPriceWithVAT: { type: Number, default: 0, min: 0 },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
    stockItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockItem', index: true, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    createdAt: { type: Date, default: Date.now }
  },
  { timestamps: false }
);

marketingProductSnapshotSchema.index({ productCode: 1, snapshotDate: -1 });

export default mongoose.model('MarketingProductSnapshot', marketingProductSnapshotSchema);
