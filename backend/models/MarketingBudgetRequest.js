import mongoose from 'mongoose';
import {
  chatMessageSchema,
  MARKETING_PRIORITY_ENUM,
  MARKETING_APPROVAL_STATUS_ENUM
} from './marketing/sharedSubschemas.js';

const budgetItemSchema = new mongoose.Schema(
  {
    itemNumber: { type: String, trim: true },
    itemName: { type: String, trim: true, required: true },
    unitLabel: { type: String, trim: true },
    quantity: { type: Number, default: 1, min: 0 },
    unitPriceBirr: { type: Number, default: 0, min: 0 },
    totalPriceBirr: { type: Number, default: 0, min: 0 },
    sortOrder: { type: Number, default: 0 }
  },
  { _id: true }
);

const budgetApprovalHistorySchema = new mongoose.Schema(
  {
    action: { type: String, trim: true, required: true },
    actionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    comment: { type: String, trim: true },
    date: { type: Date, default: Date.now }
  },
  { _id: true }
);

const marketingBudgetRequestSchema = new mongoose.Schema(
  {
    budgetNumber: { type: String, trim: true, unique: true, sparse: true },
    budgetCode: { type: String, trim: true },
    requestDate: { type: Date, default: Date.now },
    title: { type: String, trim: true, required: true },
    requestType: { type: String, trim: true },
    requestReason: { type: String, trim: true },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
    items: { type: [budgetItemSchema], default: [] },
    subTotalBirr: { type: Number, default: 0, min: 0 },
    vatBirr: { type: Number, default: 0, min: 0 },
    grandTotalBirr: { type: Number, default: 0, min: 0 },
    remark: { type: String, trim: true },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    approvalStatus: {
      type: String,
      enum: MARKETING_APPROVAL_STATUS_ENUM,
      default: 'not_requested'
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    approvalHistory: { type: [budgetApprovalHistorySchema], default: [] },
    comments: { type: [chatMessageSchema], default: [] },
    status: {
      type: String,
      enum: [
        'draft',
        'requested',
        'pending',
        'approved',
        'rejected',
        'returned_for_revision',
        'completed',
        'cancelled'
      ],
      default: 'draft'
    }
  },
  { timestamps: true }
);

marketingBudgetRequestSchema.pre('save', function () {
  if (Array.isArray(this.items) && this.items.length > 0) {
    let subTotal = 0;
    this.items.forEach((item, idx) => {
      if (item.sortOrder === undefined) item.sortOrder = idx + 1;
      const qty = Number(item.quantity || 0);
      const unitPrice = Number(item.unitPriceBirr || 0);
      if (item.totalPriceBirr === undefined || item.totalPriceBirr === 0) {
        item.totalPriceBirr = qty * unitPrice;
      }
      subTotal += Number(item.totalPriceBirr || 0);
    });
    if (this.subTotalBirr === undefined || this.subTotalBirr === 0 || this.isModified('items')) {
      this.subTotalBirr = subTotal;
    }
  }
  const sub = Number(this.subTotalBirr || 0);
  const vat = Number(this.vatBirr || 0);
  if (this.grandTotalBirr === undefined || this.grandTotalBirr === 0 || this.isModified('items') || this.isModified('vatBirr') || this.isModified('subTotalBirr')) {
    this.grandTotalBirr = sub + vat;
  }
});

marketingBudgetRequestSchema.index({ approvalStatus: 1, status: 1, requestDate: -1 });

export default mongoose.model('MarketingBudgetRequest', marketingBudgetRequestSchema);
