import mongoose from 'mongoose';
import {
  IT_ASSET_TYPE_ENUM,
  IT_ASSET_STATUS_ENUM,
  IT_ASSET_CONDITION_ENUM,
  IT_ASSET_HISTORY_ACTION_ENUM,
  IT_DISPOSAL_METHOD_ENUM
} from '../constants/itEnums.js';
import { itAttachmentSubSchema } from './itSubSchemas.js';

const assignmentHistorySubSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: IT_ASSET_HISTORY_ACTION_ENUM
    },
    fromEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null
    },
    toEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null
    },
    fromDepartment: {
      type: String,
      trim: true,
      default: ''
    },
    toDepartment: {
      type: String,
      trim: true,
      default: ''
    },
    conditionAtHandover: {
      type: String,
      enum: IT_ASSET_CONDITION_ENUM,
      default: 'good'
    },
    relatedRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ITServiceRequest',
      default: null
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    actionDate: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const itAssetSchema = new mongoose.Schema(
  {
    assetTag: {
      type: String,
      required: [true, 'Asset tag is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Asset name is required'],
      trim: true
    },
    assetType: {
      type: String,
      required: [true, 'Asset type is required'],
      enum: IT_ASSET_TYPE_ENUM,
      index: true
    },
    brand: {
      type: String,
      trim: true,
      default: ''
    },
    model: {
      type: String,
      trim: true,
      default: ''
    },
    serialNumber: {
      type: String,
      trim: true,
      sparse: true,
      unique: true
    },
    status: {
      type: String,
      enum: IT_ASSET_STATUS_ENUM,
      default: 'in_stock',
      index: true
    },
    condition: {
      type: String,
      enum: IT_ASSET_CONDITION_ENUM,
      default: 'good'
    },

    // Current Assignment & Location
    assignedToEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true
    },
    assignedDepartment: {
      type: String,
      trim: true,
      default: '',
      index: true
    },
    branch: {
      type: String,
      trim: true,
      default: ''
    },
    physicalLocation: {
      type: String,
      trim: true,
      default: ''
    },
    assignedAt: {
      type: Date,
      default: null
    },

    // Technical & Network Metadata
    specifications: {
      cpu: { type: String, trim: true, default: '' },
      ram: { type: String, trim: true, default: '' },
      storage: { type: String, trim: true, default: '' },
      operatingSystem: { type: String, trim: true, default: '' },
      hostname: { type: String, trim: true, default: '' },
      ipAddress: { type: String, trim: true, default: '' },
      macAddress: { type: String, trim: true, default: '' },
      licenseKeyMasked: { type: String, trim: true, default: '' }
    },
    isSecuritySensitive: {
      type: Boolean,
      default: false
    },

    // Procurement, Warranty & ERP Links
    purchaseDate: {
      type: Date,
      default: null
    },
    purchaseCost: {
      type: Number,
      default: 0,
      min: 0
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null
    },
    assetRegisterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AssetRegister',
      default: null,
      index: true
    },
    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockItem',
      default: null
    },
    originRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ITServiceRequest',
      default: null
    },
    warranty: {
      provider: { type: String, trim: true, default: '' },
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null, index: true },
      terms: { type: String, trim: true, default: '' }
    },

    // Lifecycle History & Disposal
    assignmentHistory: [assignmentHistorySubSchema],
    disposal: {
      isDisposed: { type: Boolean, default: false },
      disposedDate: { type: Date, default: null },
      method: {
        type: String,
        enum: [...IT_DISPOSAL_METHOD_ENUM, null],
        default: null
      },
      reason: { type: String, trim: true, default: '' },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
      },
      requestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ITServiceRequest',
        default: null
      }
    },

    attachments: [itAttachmentSubSchema],
    notes: {
      type: String,
      trim: true,
      default: ''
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

itAssetSchema.index({ status: 1, assetType: 1 });
itAssetSchema.index({ assignedToEmployeeId: 1, status: 1 });
itAssetSchema.index({ assignedDepartment: 1, status: 1 });
itAssetSchema.index({
  assetTag: 'text',
  name: 'text',
  serialNumber: 'text',
  'specifications.hostname': 'text'
});

const ITAsset =
  mongoose.models.ITAsset || mongoose.model('ITAsset', itAssetSchema);

export default ITAsset;
