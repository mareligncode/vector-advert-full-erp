import mongoose from 'mongoose';
import { MARKETING_PERIOD_ENUM } from './marketing/sharedSubschemas.js';

const marketingKPITrackerSchema = new mongoose.Schema(
  {
    trackerNumber: { type: String, trim: true, unique: true, sparse: true },
    planID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingPlan' },
    planKpiId: { type: mongoose.Schema.Types.ObjectId, default: null },
    activityID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingActivity', default: null },
    reportID: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingActivityReport', default: null },
    sourceType: {
      type: String,
      enum: ['manual', 'activity_report'],
      default: 'manual'
    },
    kpiName: { type: String, trim: true },
    measurementUnit: { type: String, trim: true },
    planType: {
      type: String,
      enum: MARKETING_PERIOD_ENUM
    },
    customDate: { type: Date },
    recordedDate: { type: Date, default: Date.now },
    mainTask: { type: String, trim: true },
    plannedValue: { type: Number, default: 0 },
    actualValue: { type: Number, default: 0 },
    varianceValue: { type: Number, default: 0 },
    achievedPercentage: { type: Number, default: 0 },
    revenueGenerated: { type: Number, default: 0, min: 0 },
    analysisNotes: { type: String, trim: true },
    activityStatus: {
      type: String,
      enum: ['poor', 'fair', 'good', 'very_good', 'excellent']
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }
  },
  { timestamps: true }
);

marketingKPITrackerSchema.pre('save', function () {
  const planned = Number(this.plannedValue || 0);
  const actual = Number(this.actualValue || 0);
  if (
    this.varianceValue === undefined ||
    this.isModified('plannedValue') ||
    this.isModified('actualValue')
  ) {
    this.varianceValue = actual - planned;
  }
  this.achievedPercentage = planned > 0 ? Number(((actual / planned) * 100).toFixed(2)) : 0;
});

marketingKPITrackerSchema.index({ planID: 1, planKpiId: 1, recordedDate: -1 });
marketingKPITrackerSchema.index({ reportID: 1 });
marketingKPITrackerSchema.index({ activityID: 1 });

export default mongoose.model('MarketingKPITracker', marketingKPITrackerSchema);
