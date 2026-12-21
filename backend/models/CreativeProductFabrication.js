import mongoose from 'mongoose';
import { UNIT_ENUM } from '../constants/inventoryEnums.js';
import { MACHINE_TYPE_ENUM } from '../constants/operationsEnums.js';
import {
  CREATIVE_FABRICATION_METHOD_ENUM,
  CREATIVE_OPERATION_CATEGORY_ENUM,
  CREATIVE_TASK_STATUS_ENUM,
  CREATIVE_FABRICATION_STATUS_ENUM
} from '../constants/creativeEnums.js';

const fabricationMachineSchema = new mongoose.Schema(
  {
    machineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionMachine',
      default: null
    },
    machineType: {
      type: String,
      enum: MACHINE_TYPE_ENUM,
      required: true
    },
    machineName: {
      type: String,
      trim: true
    }
  },
  { _id: true }
);

const fabricationTaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    operationCategory: {
      type: String,
      enum: CREATIVE_OPERATION_CATEGORY_ENUM,
      default: 'machining'
    },
    assignedEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true
    },
    machineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionMachine',
      default: null
    },
    machineName: {
      type: String,
      trim: true
    },
    plannedHours: {
      type: Number,
      default: 0,
      min: 0
    },
    actualHours: {
      type: Number,
      default: 0,
      min: 0
    },
    deadline: {
      type: Date
    },
    status: {
      type: String,
      enum: CREATIVE_TASK_STATUS_ENUM,
      default: 'pending'
    },
    remarks: {
      type: String,
      trim: true
    }
  },
  { _id: true }
);

const fabricationUsageSchema = new mongoose.Schema(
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
    unit: {
      type: String,
      enum: UNIT_ENUM,
      required: true
    },
    issuedQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    returnedUnusedQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    goodProductUsage: {
      type: Number,
      default: 0,
      min: 0
    },
    wasteQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    otherUsage: {
      type: Number,
      default: 0,
      min: 0
    },
    actualUnitCost: {
      type: Number,
      default: 0,
      min: 0
    },
    storeIssueVoucherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StoreIssueVoucher',
      default: null
    },
    staffReturnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffReturn',
      default: null
    },
    productionWastageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionWastage',
      default: null
    }
  },
  { _id: true }
);

const creativeProductFabricationSchema = new mongoose.Schema(
  {
    fabricationNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    prototypeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CreativeProductPrototype',
      required: true,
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
    versionNo: {
      type: Number,
      required: true,
      min: 1
    },
    method: {
      type: String,
      enum: CREATIVE_FABRICATION_METHOD_ENUM,
      required: true
    },
    machines: {
      type: [fabricationMachineSchema],
      default: []
    },
    tasks: {
      type: [fabricationTaskSchema],
      default: []
    },
    usages: {
      type: [fabricationUsageSchema],
      default: []
    },
    status: {
      type: String,
      enum: CREATIVE_FABRICATION_STATUS_ENUM,
      default: 'planned',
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

creativeProductFabricationSchema.index({ prototypeId: 1, versionNo: 1 }, { unique: true });
creativeProductFabricationSchema.index({ 'tasks.assignedEmployeeId': 1, status: 1 });
creativeProductFabricationSchema.index({ 'machines.machineId': 1, status: 1 });

export default mongoose.models.CreativeProductFabrication ||
  mongoose.model('CreativeProductFabrication', creativeProductFabricationSchema);
