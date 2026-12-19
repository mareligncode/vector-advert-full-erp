import mongoose from 'mongoose';
import {
  CREATIVE_DESIGN_TYPE_ENUM,
  CREATIVE_DESIGN_SOFTWARE_ENUM,
  CREATIVE_DESIGN_STATUS_ENUM,
  CREATIVE_VERSION_STATUS_ENUM,
  CREATIVE_DIMENSION_UNIT_ENUM
} from '../constants/creativeEnums.js';

export const creativeFileSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true },
    fileName: { type: String, trim: true },
    originalName: { type: String, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    fileSize: { type: Number, min: 0 },
    mimeType: { type: String, trim: true }
  },
  { _id: true }
);

const dimensionSchema = new mongoose.Schema(
  {
    isApplicable: { type: Boolean, default: true },
    naReason: { type: String, trim: true },
    unit: {
      type: String,
      enum: CREATIVE_DIMENSION_UNIT_ENUM,
      default: 'centimeter'
    },
    length: { type: Number, min: 0 },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 }
  },
  { _id: false }
);

const designMaterialSchema = new mongoose.Schema(
  {
    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockItem',
      default: null
    },
    materialName: {
      type: String,
      required: true,
      trim: true
    },
    notes: {
      type: String,
      trim: true
    }
  },
  { _id: true }
);

const finishingChecklistSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    isChecked: {
      type: Boolean,
      default: false
    }
  },
  { _id: true }
);

const designVersionSchema = new mongoose.Schema(
  {
    versionNo: {
      type: Number,
      required: true,
      min: 1
    },
    sourceFiles: { type: [creativeFileSchema], default: [] },
    previewFiles: { type: [creativeFileSchema], default: [] },
    machineReadyFiles: { type: [creativeFileSchema], default: [] },
    status: {
      type: String,
      enum: CREATIVE_VERSION_STATUS_ENUM,
      default: 'in_review'
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    submittedAt: {
      type: Date,
      default: Date.now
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
    }
  },
  { _id: true }
);

const creativeProductDesignSchema = new mongoose.Schema(
  {
    designNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    ideaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CreativeProductIdea',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    assignedDesignerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true
    },
    type: {
      type: [
        {
          type: String,
          enum: CREATIVE_DESIGN_TYPE_ENUM
        }
      ],
      default: []
    },
    designSoftware: {
      type: [
        {
          type: String,
          enum: CREATIVE_DESIGN_SOFTWARE_ENUM
        }
      ],
      default: []
    },
    registrationDate: {
      type: Date,
      default: Date.now
    },
    dueDate: {
      type: Date
    },
    status: {
      type: String,
      enum: CREATIVE_DESIGN_STATUS_ENUM,
      default: 'draft',
      index: true
    },
    dimensions: {
      type: dimensionSchema,
      default: () => ({ isApplicable: true, unit: 'centimeter' })
    },
    materials: {
      type: [designMaterialSchema],
      default: []
    },
    finishingChecklists: {
      type: [finishingChecklistSchema],
      default: []
    },
    technicalRequirements: [
      {
        type: String,
        trim: true
      }
    ],
    versions: {
      type: [designVersionSchema],
      default: []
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

creativeProductDesignSchema.index({ ideaId: 1, status: 1 });
creativeProductDesignSchema.index({ assignedDesignerId: 1, status: 1 });

export default mongoose.models.CreativeProductDesign ||
  mongoose.model('CreativeProductDesign', creativeProductDesignSchema);
