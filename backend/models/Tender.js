import mongoose from 'mongoose';
import {
  chatMessageSchema,
  MARKETING_APPROVAL_STATUS_ENUM
} from './marketing/sharedSubschemas.js';

const tenderApprovalHistorySchema = new mongoose.Schema(
  {
    action: { type: String, trim: true, required: true },
    actionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    comment: { type: String, trim: true },
    date: { type: Date, default: Date.now }
  },
  { _id: true }
);

const tenderSchema = new mongoose.Schema(
  {
    tenderCode: { type: String, trim: true, unique: true, sparse: true },
    tenderReferenceNumber: { type: String, trim: true },
    entryDate: { type: Date, default: Date.now },
    title: { type: String, trim: true, required: true },
    productsDescription: { type: String, trim: true },
    organizationName: { type: String, trim: true },
    organizationAddress: { type: String, trim: true },
    tenderSource: { type: String, trim: true },
    cpoAmountBirr: { type: Number, default: 0, min: 0 },
    publicationDate: { type: Date },
    documentPriceBirr: { type: Number, default: 0, min: 0 },
    submissionDeadline: { type: Date },
    estimatedValueBirr: { type: Number, default: 0, min: 0 },
    purchaseApproved: { type: Boolean, default: false },
    remark: { type: String, trim: true },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    approvalStatus: {
      type: String,
      enum: MARKETING_APPROVAL_STATUS_ENUM,
      default: 'not_requested'
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    approvalHistory: { type: [tenderApprovalHistorySchema], default: [] },
    comments: { type: [chatMessageSchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'requested', 'pending', 'started', 'approved', 'submitted', 'won', 'lost', 'cancelled'],
      default: 'draft'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }
  },
  { timestamps: true }
);

tenderSchema.index({ status: 1, approvalStatus: 1, submissionDeadline: 1 });

export default mongoose.model('Tender', tenderSchema);
