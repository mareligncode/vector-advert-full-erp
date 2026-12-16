import mongoose from 'mongoose';
import {
  chatMessageSchema,
  MARKETING_PERIOD_ENUM,
  MARKETING_CHANNEL_ENUM
} from './marketing/sharedSubschemas.js';

const reportKpiSchema = new mongoose.Schema(
  {
    planKpiId: { type: mongoose.Schema.Types.ObjectId, default: null },
    kpiName: { type: String, trim: true },
    measurementUnit: { type: String, trim: true },
    targetNumber: { type: Number, default: 0 },
    actualValue: { type: Number, default: 0 },
    achievedPercentage: { type: Number, default: 0 },
    amountBirr: { type: Number, default: 0 }
  },
  { _id: true }
);

const marketingActivityReportSchema = new mongoose.Schema(
  {
    reportNumber: { type: String, trim: true, unique: true, sparse: true },
    reportCode: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
    createdDate: { type: Date, default: Date.now },
    planID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingPlan' },
    activityID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingActivity' },
    planType: {
      type: String,
      enum: MARKETING_PERIOD_ENUM
    },
    channelType: {
      type: String,
      enum: MARKETING_CHANNEL_ENUM
    },
    isOutOfPlan: { type: Boolean, default: false },
    mainActivityNumber: { type: Number },
    reportDate: { type: Date, default: Date.now },
    periodStart: { type: Date },
    periodEnd: { type: Date },
    locationAddress: { type: String, trim: true },
    kpi: { type: [reportKpiSchema], default: [] },
    timeSpentHours: { type: Number, default: 0, min: 0 },
    taskDescription: { type: String, trim: true },
    challengesProblems: { type: String, trim: true },
    correctiveAction: { type: String, trim: true },
    costBirr: { type: Number, default: 0, min: 0 },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', default: null },
    remark: { type: String, trim: true },
    managementComments: { type: String, trim: true },
    comments: { type: [chatMessageSchema], default: [] },
    status: {
      type: String,
      enum: ['started', 'in_progress', 'completed', 'submitted', 'reviewed'],
      default: 'started'
    }
  },
  { timestamps: true }
);

marketingActivityReportSchema.index({ planID: 1, activityID: 1, status: 1 });
marketingActivityReportSchema.index({ reportDate: -1 });

export default mongoose.model('MarketingActivityReport', marketingActivityReportSchema);
