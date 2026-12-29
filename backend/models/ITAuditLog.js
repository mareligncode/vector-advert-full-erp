import mongoose from 'mongoose';
import { IT_AUDIT_ENTITY_TYPE_ENUM } from '../constants/itEnums.js';

const itAuditLogSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      required: [true, 'Audit entity type is required'],
      enum: IT_AUDIT_ENTITY_TYPE_ENUM,
      index: true
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Audit entity ID is required'],
      index: true
    },
    entityCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },
    action: {
      type: String,
      required: [true, 'Audit action is required'],
      trim: true,
      index: true
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor user ID is required'],
      index: true
    },
    isSecuritySensitive: {
      type: Boolean,
      default: false,
      index: true
    },
    previousValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    newValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    ipAddress: {
      type: String,
      trim: true,
      default: ''
    },
    summary: {
      type: String,
      trim: true,
      default: ''
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: false
  }
);

itAuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
itAuditLogSchema.index({ isSecuritySensitive: 1, createdAt: -1 });

const ITAuditLog =
  mongoose.models.ITAuditLog || mongoose.model('ITAuditLog', itAuditLogSchema);

export default ITAuditLog;
