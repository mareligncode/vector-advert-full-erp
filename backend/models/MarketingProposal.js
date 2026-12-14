import mongoose from 'mongoose';
import {
  chatMessageSchema,
  MARKETING_PRIORITY_ENUM,
  MARKETING_APPROVAL_STATUS_ENUM
} from './marketing/sharedSubschemas.js';

const marketingProposalSchema = new mongoose.Schema(
  {
    proposalNumber: { type: String, trim: true, unique: true, sparse: true },
    proposalCode: { type: String, trim: true },
    proposalDate: { type: Date, default: Date.now },
    title: { type: String, trim: true, required: true },
    proposalType: { type: String, trim: true },
    objective: { type: String, trim: true },
    priority: {
      type: String,
      enum: MARKETING_PRIORITY_ENUM,
      default: 'medium'
    },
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

marketingProposalSchema.index({ approvalStatus: 1, status: 1, proposalDate: -1 });

export default mongoose.model('MarketingProposal', marketingProposalSchema);
