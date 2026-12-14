import mongoose from 'mongoose';
import {
  chatMessageSchema,
  MARKETING_PRIORITY_ENUM,
  MARKETING_APPROVAL_STATUS_ENUM
} from './marketing/sharedSubschemas.js';

const marketResearchSchema = new mongoose.Schema(
  {
    researchNumber: { type: String, trim: true, unique: true, sparse: true },
    researchCode: { type: String, trim: true },
    researchDate: { type: Date, default: Date.now },
    title: { type: String, trim: true, required: true },
    researchType: { type: String, trim: true },
    objective: { type: String, trim: true },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
    problemsFound: { type: String, trim: true },
    correctiveAction: { type: String, trim: true },
    costBirr: { type: Number, default: 0, min: 0 },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    approvalStatus: {
      type: String,
      enum: MARKETING_APPROVAL_STATUS_ENUM,
      default: 'not_requested'
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    comments: { type: [chatMessageSchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'requested', 'pending', 'approved', 'rejected', 'completed', 'cancelled'],
      default: 'draft'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }
  },
  { timestamps: true }
);

marketResearchSchema.index({ approvalStatus: 1, status: 1, researchDate: -1 });

export default mongoose.model('MarketResearch', marketResearchSchema);
