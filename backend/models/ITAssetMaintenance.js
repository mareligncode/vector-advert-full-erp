import mongoose from 'mongoose';
import {
  IT_MAINTENANCE_TYPE_ENUM,
  IT_MAINTENANCE_STATUS_ENUM
} from '../constants/itEnums.js';
import { itAttachmentSubSchema } from './itSubSchemas.js';

const itAssetMaintenanceSchema = new mongoose.Schema(
  {
    maintenanceNo: {
      type: String,
      required: [true, 'Maintenance number is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ITAsset',
      required: [true, 'IT asset reference is required'],
      index: true
    },
    serviceRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ITServiceRequest',
      default: null,
      index: true
    },
    maintenanceType: {
      type: String,
      required: [true, 'Maintenance type is required'],
      enum: IT_MAINTENANCE_TYPE_ENUM
    },
    summary: {
      type: String,
      required: [true, 'Maintenance summary is required'],
      trim: true
    },
    workPerformed: {
      type: String,
      trim: true,
      default: ''
    },
    partsReplaced: {
      type: String,
      trim: true,
      default: ''
    },
    cost: {
      type: Number,
      default: 0,
      min: 0
    },
    vendorName: {
      type: String,
      trim: true,
      default: ''
    },
    performedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    scheduledDate: {
      type: Date,
      default: null
    },
    completedDate: {
      type: Date,
      default: null
    },
    nextCheckupDate: {
      type: Date,
      default: null,
      index: true
    },
    status: {
      type: String,
      enum: IT_MAINTENANCE_STATUS_ENUM,
      default: 'scheduled',
      index: true
    },
    attachments: [itAttachmentSubSchema],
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

itAssetMaintenanceSchema.index({ assetId: 1, status: 1, scheduledDate: -1 });

const ITAssetMaintenance =
  mongoose.models.ITAssetMaintenance ||
  mongoose.model('ITAssetMaintenance', itAssetMaintenanceSchema);

export default ITAssetMaintenance;
