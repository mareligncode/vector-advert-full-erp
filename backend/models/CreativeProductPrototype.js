import mongoose from 'mongoose';
import { UNIT_ENUM } from '../constants/inventoryEnums.js';
import {
  CREATIVE_BOM_AVAILABILITY_ENUM,
  CREATIVE_BOM_SOURCE_ENUM,
  CREATIVE_PROTOTYPE_STATUS_ENUM
} from '../constants/creativeEnums.js';

const DISCRETE_ISSUE_UNITS = new Set(['pcs', 'sheet', 'roll', 'set', 'pack', 'box']);

export function computeBomRequiredQuantity({
  quantityPerPrototype = 0,
  plannedQuantity = 1,
  wasteAllowancePercentage = 0,
  unit = 'pcs'
}) {
  const perProto = Math.max(0, Number(quantityPerPrototype) || 0);
  const qty = Math.max(1, Number(plannedQuantity) || 1);
  const wastePct = Math.max(0, Number(wasteAllowancePercentage) || 0);
  const raw = perProto * qty * (1 + wastePct / 100);
  if (DISCRETE_ISSUE_UNITS.has(unit)) {
    return Math.ceil(raw - 1e-9);
  }
  return Number(raw.toFixed(4));
}

const prototypeBomItemSchema = new mongoose.Schema(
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
    description: {
      type: String,
      trim: true
    },
    unit: {
      type: String,
      enum: UNIT_ENUM,
      required: true
    },
    quantityPerPrototype: {
      type: Number,
      required: true,
      min: 0
    },
    wasteAllowancePercentage: {
      type: Number,
      default: 0,
      min: 0
    },
    requiredQuantity: {
      type: Number,
      min: 0,
      default: 0
    },
    stockAvailability: {
      type: String,
      enum: CREATIVE_BOM_AVAILABILITY_ENUM,
      default: 'shortage'
    },
    source: {
      type: String,
      enum: CREATIVE_BOM_SOURCE_ENUM,
      default: 'in_stock'
    },
    estimatedUnitCost: {
      type: Number,
      default: 0,
      min: 0
    },
    staffRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffRequest',
      default: null
    },
    purchaseRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseRequest',
      default: null
    }
  },
  { _id: true }
);

const creativeProductPrototypeSchema = new mongoose.Schema(
  {
    prototypeNo: {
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
    designId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CreativeProductDesign',
      required: true,
      index: true
    },
    designVersionNo: {
      type: Number,
      required: true,
      min: 1
    },
    plannedQuantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },
    estimatedStartDate: {
      type: Date
    },
    estimatedEndDate: {
      type: Date
    },
    actualStartDate: {
      type: Date
    },
    actualEndDate: {
      type: Date
    },
    billOfMaterials: {
      type: [prototypeBomItemSchema],
      default: []
    },
    status: {
      type: String,
      enum: CREATIVE_PROTOTYPE_STATUS_ENUM,
      default: 'draft',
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

creativeProductPrototypeSchema.pre('validate', function () {
  if (Array.isArray(this.billOfMaterials)) {
    for (const item of this.billOfMaterials) {
      item.requiredQuantity = computeBomRequiredQuantity({
        quantityPerPrototype: item.quantityPerPrototype,
        plannedQuantity: this.plannedQuantity,
        wasteAllowancePercentage: item.wasteAllowancePercentage,
        unit: item.unit
      });
    }
  }
});

creativeProductPrototypeSchema.index({ designId: 1, designVersionNo: 1 });
creativeProductPrototypeSchema.index({ ideaId: 1, status: 1 });

export default mongoose.models.CreativeProductPrototype ||
  mongoose.model('CreativeProductPrototype', creativeProductPrototypeSchema);
