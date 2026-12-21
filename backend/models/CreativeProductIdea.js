import mongoose from 'mongoose';
import {
  CREATIVE_PRODUCT_CATEGORY_ENUM,
  CREATIVE_IDEA_TYPE_ENUM,
  CREATIVE_IDEA_SOURCE_ENUM,
  CREATIVE_IDEA_STATUS_ENUM
} from '../constants/creativeEnums.js';

const creativeProductIdeaSchema = new mongoose.Schema(
  {
    ideaNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    registrationDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    productName: {
      type: String,
      required: true,
      trim: true
    },
    productCategory: {
      type: String,
      enum: CREATIVE_PRODUCT_CATEGORY_ENUM,
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: CREATIVE_IDEA_TYPE_ENUM,
      required: true
    },
    source: {
      type: String,
      enum: CREATIVE_IDEA_SOURCE_ENUM,
      required: true
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      default: null
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null
    },
    description: {
      type: String,
      trim: true
    },
    customerNeedOrProblem: {
      type: String,
      trim: true
    },
    uniqueFeaturesOrBenefits: {
      type: String,
      trim: true
    },
    potentialCustomers: {
      type: String,
      trim: true
    },
    referenceLinks: [
      {
        type: String,
        trim: true
      }
    ],
    status: {
      type: String,
      enum: CREATIVE_IDEA_STATUS_ENUM,
      default: 'in_review',
      index: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewSummary: {
      type: String,
      trim: true
    },
    submittedByEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

creativeProductIdeaSchema.index({ status: 1, productCategory: 1 });
creativeProductIdeaSchema.index({ productName: 'text', description: 'text' });

export default mongoose.models.CreativeProductIdea ||
  mongoose.model('CreativeProductIdea', creativeProductIdeaSchema);
