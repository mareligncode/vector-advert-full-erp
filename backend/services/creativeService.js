import mongoose from 'mongoose';
import CreativeProductIdea from '../models/CreativeProductIdea.js';
import CreativeProductDesign from '../models/CreativeProductDesign.js';
import CreativeProductPrototype, { computeBomRequiredQuantity } from '../models/CreativeProductPrototype.js';
import CreativeProductFabrication from '../models/CreativeProductFabrication.js';
import StockItem from '../models/StockItem.js';
import StockBalance from '../models/StockBalance.js';
import ProductionMachine from '../models/ProductionMachine.js';
import StaffRequest from '../models/StaffRequest.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import Employee from '../models/Employee.js';
import { generateCode } from '../utils/inventoryService.js';
import {
  CREATIVE_DESIGN_STATUS_ENUM,
  CREATIVE_FABRICATION_STATUS_ENUM
} from '../constants/creativeEnums.js';

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function parsePagination(query = {}) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function buildMeta(total, page, limit) {
  return {
    total,
    page,
    limit,
    pages: Math.ceil(total / limit) || 1
  };
}

async function resolveEmployeeFromUser(user) {
  if (!user?._id) return null;
  const emp = await Employee.findOne({ user: user._id }).select('_id').lean();
  return emp?._id || null;
}

async function resolveFabricationMachines(machines = []) {
  const resolved = [];
  for (const m of machines) {
    if (m.machineId) {
      const dbMachine = await ProductionMachine.findById(m.machineId).lean();
      if (!dbMachine) {
        throw createHttpError(`Referenced ProductionMachine ${m.machineId} not found`, 404);
      }
      resolved.push({
        machineId: dbMachine._id,
        machineType: m.machineType || dbMachine.machineType,
        machineName: m.machineName || dbMachine.machineName
      });
    } else {
      resolved.push({
        machineId: null,
        machineType: m.machineType,
        machineName: m.machineName || m.machineType
      });
    }
  }
  return resolved;
}

// ==========================================
// Dashboard Summary
// ==========================================

export async function getCreativeDashboard() {
  const [ideaStats, designStats, prototypeStats, fabricationStats, shortageCount] = await Promise.all([
    CreativeProductIdea.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    CreativeProductDesign.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    CreativeProductPrototype.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    CreativeProductFabrication.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    CreativeProductPrototype.countDocuments({ 'billOfMaterials.stockAvailability': 'shortage' })
  ]);

  const toMap = (rows) =>
    rows.reduce((acc, r) => {
      acc[r._id] = r.count;
      acc.total = (acc.total || 0) + r.count;
      return acc;
    }, { total: 0 });

  return {
    ideas: toMap(ideaStats),
    designs: toMap(designStats),
    prototypes: { ...toMap(prototypeStats), withBomShortages: shortageCount },
    fabrications: toMap(fabricationStats)
  };
}

// ==========================================
// 1. Creative Product Ideas
// ==========================================

export async function createIdea(data, user) {
  const ideaNo = await generateCode('CPI', CreativeProductIdea, 'ideaNo');
  const submittedByEmployeeId = data.submittedByEmployeeId || (await resolveEmployeeFromUser(user));

  const idea = new CreativeProductIdea({
    ...data,
    ideaNo,
    submittedByEmployeeId,
    createdBy: user._id
  });

  return await idea.save();
}

export async function getIdeas(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status) filter.status = query.status;
  if (query.productCategory) filter.productCategory = query.productCategory;
  if (query.type) filter.type = query.type;
  if (query.source) filter.source = query.source;
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(String(query.search).trim(), 'i');
    filter.$or = [{ ideaNo: regex }, { productName: regex }, { description: regex }];
  }

  const [items, total] = await Promise.all([
    CreativeProductIdea.find(filter)
      .populate('submittedByEmployeeId', 'employeeNumber name department')
      .populate('reviewedBy', 'email roles')
      .populate('createdBy', 'email roles')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CreativeProductIdea.countDocuments(filter)
  ]);

  return { items, meta: buildMeta(total, page, limit) };
}

export async function getIdeaById(id) {
  const idea = await CreativeProductIdea.findById(id)
    .populate('clientId', 'clientCode displayName legalName')
    .populate('leadId', 'leadNumber clientName')
    .populate('submittedByEmployeeId', 'employeeNumber name department')
    .populate('reviewedBy', 'email roles')
    .populate('createdBy', 'email roles');

  if (!idea) throw createHttpError('Creative product idea not found', 404);
  return idea;
}

export async function updateIdea(id, data, user) {
  const idea = await CreativeProductIdea.findById(id);
  if (!idea) throw createHttpError('Creative product idea not found', 404);

  if (idea.status === 'approved') {
    throw createHttpError('Approved ideas cannot be edited directly', 409);
  }

  const allowedFields = [
    'registrationDate',
    'productName',
    'productCategory',
    'type',
    'source',
    'clientId',
    'leadId',
    'description',
    'customerNeedOrProblem',
    'uniqueFeaturesOrBenefits',
    'potentialCustomers',
    'referenceLinks',
    'status'
  ];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      idea[field] = data[field];
    }
  }
  idea.updatedBy = user._id;
  return await idea.save();
}

export async function reviewIdea(id, { status, reviewSummary }, user) {
  const idea = await CreativeProductIdea.findById(id);
  if (!idea) throw createHttpError('Creative product idea not found', 404);

  idea.status = status;
  idea.reviewedBy = user._id;
  idea.reviewedAt = new Date();
  if (reviewSummary !== undefined) idea.reviewSummary = reviewSummary;
  idea.updatedBy = user._id;

  return await idea.save();
}

export async function deleteIdea(id) {
  const idea = await CreativeProductIdea.findById(id);
  if (!idea) throw createHttpError('Creative product idea not found', 404);

  const linkedDesign = await CreativeProductDesign.exists({ ideaId: idea._id });
  if (linkedDesign) {
    throw createHttpError('Cannot delete idea linked to existing product designs', 409);
  }

  await idea.deleteOne();
  return { deletedId: id };
}

// ==========================================
// 2. Creative Product Designs
// ==========================================

export async function createDesign(data, user) {
  const idea = await CreativeProductIdea.findById(data.ideaId);
  if (!idea) throw createHttpError('Referenced CreativeProductIdea not found', 404);
  if (idea.status !== 'approved') {
    throw createHttpError('Design requires an approved CreativeProductIdea', 409);
  }

  const designNo = await generateCode('CPD', CreativeProductDesign, 'designNo');
  const design = new CreativeProductDesign({
    ...data,
    designNo,
    createdBy: user._id
  });

  return await design.save();
}

export async function getDesigns(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status) filter.status = query.status;
  if (query.ideaId) filter.ideaId = query.ideaId;
  if (query.assignedDesignerId) filter.assignedDesignerId = query.assignedDesignerId;
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(String(query.search).trim(), 'i');
    filter.$or = [{ designNo: regex }, { title: regex }, { description: regex }];
  }

  const [items, total] = await Promise.all([
    CreativeProductDesign.find(filter)
      .populate('ideaId', 'ideaNo productName productCategory status')
      .populate('assignedDesignerId', 'employeeNumber name department')
      .populate('createdBy', 'email roles')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CreativeProductDesign.countDocuments(filter)
  ]);

  return { items, meta: buildMeta(total, page, limit) };
}

export async function getDesignById(id) {
  const design = await CreativeProductDesign.findById(id)
    .populate('ideaId', 'ideaNo productName productCategory status')
    .populate('assignedDesignerId', 'employeeNumber name department')
    .populate('materials.stockItemId', 'code name unit unitCost averageUnitCost')
    .populate('versions.submittedBy', 'email roles')
    .populate('versions.reviewedBy', 'email roles')
    .populate('createdBy', 'email roles');

  if (!design) throw createHttpError('Creative product design not found', 404);
  return design;
}

export async function updateDesign(id, data, user) {
  const design = await CreativeProductDesign.findById(id);
  if (!design) throw createHttpError('Creative product design not found', 404);

  const allowedFields = [
    'title',
    'description',
    'assignedDesignerId',
    'type',
    'designSoftware',
    'registrationDate',
    'dueDate',
    'status',
    'dimensions',
    'materials',
    'finishingChecklists',
    'technicalRequirements'
  ];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      design[field] = data[field];
    }
  }
  design.updatedBy = user._id;
  return await design.save();
}

export async function updateDesignStatus(id, status, user) {
  if (!CREATIVE_DESIGN_STATUS_ENUM.includes(status)) {
    throw createHttpError(`Invalid design status. Allowed: ${CREATIVE_DESIGN_STATUS_ENUM.join(', ')}`, 400);
  }
  const design = await CreativeProductDesign.findById(id);
  if (!design) throw createHttpError('Creative product design not found', 404);

  design.status = status;
  design.updatedBy = user._id;
  return await design.save();
}

export async function toggleFinishingChecklistItem(designId, checklistId, isChecked, user) {
  const design = await CreativeProductDesign.findById(designId);
  if (!design) throw createHttpError('Creative product design not found', 404);

  const item = design.finishingChecklists.id(checklistId);
  if (!item) throw createHttpError('Checklist item not found', 404);

  item.isChecked = isChecked !== undefined ? Boolean(isChecked) : !item.isChecked;
  design.updatedBy = user._id;
  return await design.save();
}

export async function addDesignVersion(designId, versionData, user) {
  const design = await CreativeProductDesign.findById(designId);
  if (!design) throw createHttpError('Creative product design not found', 404);

  const maxVersion = design.versions.reduce((max, v) => Math.max(max, v.versionNo || 0), 0);
  const versionNo = versionData.versionNo ? Number(versionData.versionNo) : maxVersion + 1;

  if (design.versions.some((v) => v.versionNo === versionNo)) {
    throw createHttpError(`Design version ${versionNo} already exists`, 409);
  }

  design.versions.push({
    versionNo,
    sourceFiles: versionData.sourceFiles || [],
    previewFiles: versionData.previewFiles || [],
    machineReadyFiles: versionData.machineReadyFiles || [],
    status: 'in_review',
    submittedBy: user._id,
    submittedAt: new Date()
  });

  if (['draft', 'in_progress', 'revision_required'].includes(design.status)) {
    design.status = 'submitted';
  }
  design.updatedBy = user._id;

  return await design.save();
}

export async function reviewDesignVersion(designId, versionNo, { status, reviewSummary }, user) {
  const design = await CreativeProductDesign.findById(designId);
  if (!design) throw createHttpError('Creative product design not found', 404);

  const targetVersionNo = Number(versionNo);
  const version = design.versions.find((v) => v.versionNo === targetVersionNo);
  if (!version) throw createHttpError(`Design version ${targetVersionNo} not found`, 404);

  version.status = status;
  version.reviewedBy = user._id;
  version.reviewedAt = new Date();
  if (reviewSummary !== undefined) version.reviewSummary = reviewSummary;

  if (status === 'approved') {
    design.status = 'approved';
  } else if (status === 'rejected') {
    design.status = 'revision_required';
  }
  design.updatedBy = user._id;

  return await design.save();
}

export async function deleteDesign(id) {
  const design = await CreativeProductDesign.findById(id);
  if (!design) throw createHttpError('Creative product design not found', 404);

  const linkedPrototype = await CreativeProductPrototype.exists({ designId: design._id });
  if (linkedPrototype) {
    throw createHttpError('Cannot delete design linked to existing prototypes', 409);
  }

  await design.deleteOne();
  return { deletedId: id };
}

// ==========================================
// 3. Creative Product Prototypes & BOM
// ==========================================

export async function createPrototype(data, user) {
  const design = await CreativeProductDesign.findById(data.designId);
  if (!design) throw createHttpError('Referenced CreativeProductDesign not found', 404);

  const targetVersion = design.versions.find((v) => v.versionNo === Number(data.designVersionNo));
  if (!targetVersion) {
    throw createHttpError(`Design version ${data.designVersionNo} not found on design ${design.designNo}`, 404);
  }
  if (targetVersion.status !== 'approved') {
    throw createHttpError(
      `Prototype requires an approved design version (version ${data.designVersionNo} is ${targetVersion.status})`,
      409
    );
  }

  const ideaId = data.ideaId || design.ideaId;
  if (String(ideaId) !== String(design.ideaId)) {
    throw createHttpError('ideaId does not match the referenced design ideaId', 400);
  }

  const prototypeNo = await generateCode('CPP', CreativeProductPrototype, 'prototypeNo');
  const plannedQuantity = Number(data.plannedQuantity) || 1;
  const bom = (data.billOfMaterials || []).map((item) => ({
    ...item,
    requiredQuantity: computeBomRequiredQuantity({
      quantityPerPrototype: item.quantityPerPrototype,
      plannedQuantity,
      wasteAllowancePercentage: item.wasteAllowancePercentage,
      unit: item.unit
    })
  }));

  const prototype = new CreativeProductPrototype({
    ...data,
    prototypeNo,
    ideaId,
    plannedQuantity,
    billOfMaterials: bom,
    createdBy: user._id
  });

  return await prototype.save();
}

export async function getPrototypes(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status) filter.status = query.status;
  if (query.ideaId) filter.ideaId = query.ideaId;
  if (query.designId) filter.designId = query.designId;
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(String(query.search).trim(), 'i');
    filter.$or = [{ prototypeNo: regex }];
  }

  const [items, total] = await Promise.all([
    CreativeProductPrototype.find(filter)
      .populate('ideaId', 'ideaNo productName')
      .populate('designId', 'designNo title status')
      .populate('reviewedBy', 'email roles')
      .populate('createdBy', 'email roles')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CreativeProductPrototype.countDocuments(filter)
  ]);

  return { items, meta: buildMeta(total, page, limit) };
}

export async function getPrototypeById(id) {
  const prototype = await CreativeProductPrototype.findById(id)
    .populate('ideaId', 'ideaNo productName productCategory')
    .populate('designId', 'designNo title status versions')
    .populate('billOfMaterials.stockItemId', 'code name unit baseUnit unitCost averageUnitCost stockStatus')
    .populate('billOfMaterials.staffRequestId', 'requestCode approvalStatus issuedStatus')
    .populate('billOfMaterials.purchaseRequestId', 'requestCode approvalStatus procurementStatus')
    .populate('reviewedBy', 'email roles')
    .populate('createdBy', 'email roles');

  if (!prototype) throw createHttpError('Creative product prototype not found', 404);
  return prototype;
}

export async function updatePrototype(id, data, user) {
  const prototype = await CreativeProductPrototype.findById(id);
  if (!prototype) throw createHttpError('Creative product prototype not found', 404);

  const allowedFields = [
    'plannedQuantity',
    'estimatedStartDate',
    'estimatedEndDate',
    'actualStartDate',
    'actualEndDate',
    'billOfMaterials',
    'status'
  ];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      prototype[field] = data[field];
    }
  }
  prototype.updatedBy = user._id;
  return await prototype.save();
}

export async function checkPrototypeStockAvailability(prototypeId, { warehouseId } = {}, user) {
  const prototype = await CreativeProductPrototype.findById(prototypeId);
  if (!prototype) throw createHttpError('Creative product prototype not found', 404);

  const availabilityDetails = [];

  for (const item of prototype.billOfMaterials) {
    const requiredQty = computeBomRequiredQuantity({
      quantityPerPrototype: item.quantityPerPrototype,
      plannedQuantity: prototype.plannedQuantity,
      wasteAllowancePercentage: item.wasteAllowancePercentage,
      unit: item.unit
    });
    item.requiredQuantity = requiredQty;

    if (!item.stockItemId) {
      if (item.purchaseRequestId) {
        item.stockAvailability = 'purchase_request';
      } else if (item.source === 'customer_supplied' || item.source === 'reuse') {
        item.stockAvailability = 'available';
      } else {
        item.stockAvailability = 'shortage';
      }
      availabilityDetails.push({
        bomItemId: item._id,
        stockItemId: null,
        materialName: item.materialName,
        unit: item.unit,
        requiredQuantity: requiredQty,
        availableQuantity: 0,
        shortageQuantity: item.stockAvailability === 'shortage' ? requiredQty : 0,
        stockAvailability: item.stockAvailability
      });
      continue;
    }

    const balanceQuery = { stockItemId: item.stockItemId };
    if (warehouseId && mongoose.Types.ObjectId.isValid(warehouseId)) {
      balanceQuery.warehouseId = warehouseId;
    }

    const [balances, stockItem] = await Promise.all([
      StockBalance.find(balanceQuery).lean(),
      StockItem.findById(item.stockItemId).lean()
    ]);

    const availableQuantity = balances.reduce((sum, b) => sum + Math.max(0, Number(b.availableQuantity) || 0), 0);

    if (!item.estimatedUnitCost && stockItem) {
      item.estimatedUnitCost = Number(stockItem.averageUnitCost) || Number(stockItem.unitCost) || 0;
    }

    if (availableQuantity + 1e-9 >= requiredQty) {
      item.stockAvailability = 'available';
    } else if (item.purchaseRequestId) {
      item.stockAvailability = 'purchase_request';
    } else {
      item.stockAvailability = 'shortage';
    }

    availabilityDetails.push({
      bomItemId: item._id,
      stockItemId: item.stockItemId,
      materialName: item.materialName,
      unit: item.unit,
      requiredQuantity: requiredQty,
      availableQuantity,
      shortageQuantity: Math.max(0, Number((requiredQty - availableQuantity).toFixed(4))),
      stockAvailability: item.stockAvailability
    });
  }

  if (user?._id) prototype.updatedBy = user._id;
  await prototype.save();

  return { prototype, availabilityDetails };
}

export async function requestPrototypeMaterials(prototypeId, options = {}, user) {
  const prototype = await CreativeProductPrototype.findById(prototypeId);
  if (!prototype) throw createHttpError('Creative product prototype not found', 404);

  if (!['approved', 'in_fabrication'].includes(prototype.status)) {
    throw createHttpError('Prototype must be approved before requesting materials', 409);
  }

  const { availabilityDetails } = await checkPrototypeStockAvailability(prototypeId, { warehouseId: options.warehouseId }, user);

  const staffRequestItems = [];
  const staffBomRefs = [];
  const purchaseRequestItems = [];
  const purchaseBomRefs = [];

  for (const item of prototype.billOfMaterials) {
    const detail = availabilityDetails.find((d) => String(d.bomItemId) === String(item._id));
    if (!item.requiredQuantity || item.requiredQuantity <= 0) continue;

    if (
      item.source === 'in_stock' &&
      item.stockItemId &&
      item.stockAvailability === 'available' &&
      !item.staffRequestId
    ) {
      const stockItem = await StockItem.findById(item.stockItemId).lean();
      if (!stockItem) continue;
      const multiplier = Number(stockItem.multiplier) || 1;
      staffRequestItems.push({
        stockItemId: stockItem._id,
        itemCode: stockItem.code,
        itemName: stockItem.name,
        requestedQuantity: item.requiredQuantity,
        requestedTotalQuantity: Number((item.requiredQuantity * multiplier).toFixed(4)),
        unit: stockItem.unit,
        baseUnit: stockItem.baseUnit || stockItem.unit,
        multiplierNumerator: Number(stockItem.multiplierNumerator) || 1,
        multiplierDenominator: Number(stockItem.multiplierDenominator) || 1,
        multiplier,
        purpose: `Creative prototype ${prototype.prototypeNo}: ${item.materialName}`
      });
      staffBomRefs.push(item);
    } else if (
      ['in_stock', 'purchase'].includes(item.source) &&
      item.stockAvailability === 'shortage' &&
      !item.purchaseRequestId
    ) {
      const qtyToBuy =
        item.source === 'in_stock' && detail && detail.shortageQuantity > 0
          ? detail.shortageQuantity
          : item.requiredQuantity;
      const stockItem = item.stockItemId ? await StockItem.findById(item.stockItemId).lean() : null;
      const multiplier = Number(stockItem?.multiplier) || 1;
      const unit = stockItem?.unit || item.unit;
      const baseUnit = stockItem?.baseUnit || unit;
      const unitCost = Number(item.estimatedUnitCost) || Number(stockItem?.averageUnitCost) || Number(stockItem?.unitCost) || 0;

      purchaseRequestItems.push({
        stockItemId: stockItem?._id || null,
        isNewItem: !stockItem,
        itemType: stockItem?.itemType || 'inventory',
        itemName: stockItem?.name || item.materialName,
        itemDescription: item.description || '',
        category: stockItem?.category || 'Creative Prototype',
        quantity: qtyToBuy,
        unit,
        baseUnit,
        multiplierNumerator: Number(stockItem?.multiplierNumerator) || 1,
        multiplierDenominator: Number(stockItem?.multiplierDenominator) || 1,
        multiplier,
        totalQuantity: Number((qtyToBuy * multiplier).toFixed(4)),
        estimatedUnitCost: unitCost,
        estimatedTotalCost: Number((qtyToBuy * unitCost).toFixed(2)),
        notes: `Creative prototype ${prototype.prototypeNo}`
      });
      purchaseBomRefs.push(item);
    }
  }

  let staffRequest = null;
  if (staffRequestItems.length > 0) {
    const requestCode = await generateCode('REQ', StaffRequest, 'requestCode');
    const totalRequestedQuantity = staffRequestItems.reduce((sum, i) => sum + i.requestedQuantity, 0);
    const totalRequestedTotalQuantity = staffRequestItems.reduce((sum, i) => sum + i.requestedTotalQuantity, 0);

    staffRequest = await new StaffRequest({
      requestCode,
      requestType: 'workshop',
      creativePrototypeId: prototype._id,
      requestedBy: user._id,
      warehouseId: options.warehouseId || undefined,
      requiredDate: options.requiredDate || prototype.estimatedStartDate || new Date(),
      purpose: options.purpose || `Materials for Creative Prototype ${prototype.prototypeNo}`,
      items: staffRequestItems,
      totalItems: staffRequestItems.length,
      totalRequestedQuantity,
      totalRequestedTotalQuantity
    }).save();

    for (const bomItem of staffBomRefs) {
      bomItem.staffRequestId = staffRequest._id;
    }
  }

  let purchaseRequest = null;
  if (purchaseRequestItems.length > 0) {
    const requestCode = await generateCode('PR', PurchaseRequest, 'requestCode');
    const totalQuantity = purchaseRequestItems.reduce((sum, i) => sum + i.quantity, 0);
    const totalTotalQuantity = purchaseRequestItems.reduce((sum, i) => sum + i.totalQuantity, 0);
    const estimatedTotalCost = purchaseRequestItems.reduce((sum, i) => sum + i.estimatedTotalCost, 0);

    purchaseRequest = await new PurchaseRequest({
      requestCode,
      requestType: 'workshop',
      creativePrototypeId: prototype._id,
      requestedBy: user._id,
      requiredDate: options.requiredDate || prototype.estimatedStartDate || new Date(Date.now() + 3 * 86400000),
      purpose: options.purpose || `Purchase materials for Creative Prototype ${prototype.prototypeNo}`,
      items: purchaseRequestItems,
      totalItems: purchaseRequestItems.length,
      totalQuantity,
      totalTotalQuantity,
      estimatedTotalCost
    }).save();

    for (const bomItem of purchaseBomRefs) {
      bomItem.purchaseRequestId = purchaseRequest._id;
      bomItem.stockAvailability = 'purchase_request';
    }
  }

  prototype.updatedBy = user._id;
  await prototype.save();

  return { prototype, staffRequest, purchaseRequest };
}

export async function reviewPrototype(id, { status, reviewSummary }, user) {
  const prototype = await CreativeProductPrototype.findById(id);
  if (!prototype) throw createHttpError('Creative product prototype not found', 404);

  prototype.status = status;
  prototype.reviewedBy = user._id;
  prototype.reviewedAt = new Date();
  if (reviewSummary !== undefined) prototype.reviewSummary = reviewSummary;
  prototype.updatedBy = user._id;

  return await prototype.save();
}

export async function deletePrototype(id) {
  const prototype = await CreativeProductPrototype.findById(id);
  if (!prototype) throw createHttpError('Creative product prototype not found', 404);

  const linkedFab = await CreativeProductFabrication.exists({ prototypeId: prototype._id });
  if (linkedFab) {
    throw createHttpError('Cannot delete prototype linked to existing fabrications', 409);
  }

  await prototype.deleteOne();
  return { deletedId: id };
}

// ==========================================
// 4. Creative Product Fabrications
// ==========================================

export async function createFabrication(data, user) {
  const prototype = await CreativeProductPrototype.findById(data.prototypeId);
  if (!prototype) throw createHttpError('Referenced CreativeProductPrototype not found', 404);

  if (!['approved', 'in_fabrication'].includes(prototype.status)) {
    throw createHttpError(
      `Fabrication requires an approved prototype (current status: ${prototype.status})`,
      409
    );
  }

  const latestRun = await CreativeProductFabrication.findOne({ prototypeId: prototype._id })
    .sort({ versionNo: -1 })
    .select('versionNo')
    .lean();

  const versionNo = data.versionNo ? Number(data.versionNo) : (latestRun?.versionNo || 0) + 1;
  const exists = await CreativeProductFabrication.exists({ prototypeId: prototype._id, versionNo });
  if (exists) {
    throw createHttpError(`Fabrication version ${versionNo} already exists for prototype ${prototype.prototypeNo}`, 409);
  }

  const machines = await resolveFabricationMachines(data.machines || []);
  const fabricationNo = await generateCode('CPF', CreativeProductFabrication, 'fabricationNo');

  const fabrication = new CreativeProductFabrication({
    ...data,
    fabricationNo,
    prototypeId: prototype._id,
    ideaId: prototype.ideaId,
    designId: prototype.designId,
    versionNo,
    machines,
    createdBy: user._id
  });

  const saved = await fabrication.save();

  if (prototype.status === 'approved') {
    prototype.status = 'in_fabrication';
    if (!prototype.actualStartDate) prototype.actualStartDate = new Date();
    prototype.updatedBy = user._id;
    await prototype.save();
  }

  return saved;
}

export async function getFabrications(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status) filter.status = query.status;
  if (query.prototypeId) filter.prototypeId = query.prototypeId;
  if (query.ideaId) filter.ideaId = query.ideaId;
  if (query.designId) filter.designId = query.designId;
  if (query.method) filter.method = query.method;
  if (query.assignedEmployeeId) filter['tasks.assignedEmployeeId'] = query.assignedEmployeeId;
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(String(query.search).trim(), 'i');
    filter.$or = [{ fabricationNo: regex }];
  }

  const [items, total] = await Promise.all([
    CreativeProductFabrication.find(filter)
      .populate('prototypeId', 'prototypeNo plannedQuantity status')
      .populate('ideaId', 'ideaNo productName')
      .populate('designId', 'designNo title')
      .populate('machines.machineId', 'machineCode machineName machineType currentOperationalStatus')
      .populate('tasks.assignedEmployeeId', 'employeeNumber name department')
      .populate('reviewedBy', 'email roles')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CreativeProductFabrication.countDocuments(filter)
  ]);

  return { items, meta: buildMeta(total, page, limit) };
}

export async function getFabricationById(id) {
  const fabrication = await CreativeProductFabrication.findById(id)
    .populate('prototypeId', 'prototypeNo plannedQuantity status billOfMaterials')
    .populate('ideaId', 'ideaNo productName productCategory')
    .populate('designId', 'designNo title')
    .populate('machines.machineId', 'machineCode machineName machineType currentOperationalStatus hourlyCostRateETB')
    .populate('tasks.assignedEmployeeId', 'employeeNumber name department jobTitle')
    .populate('tasks.machineId', 'machineCode machineName machineType')
    .populate('usages.stockItemId', 'code name unit unitCost averageUnitCost')
    .populate('usages.storeIssueVoucherId', 'sivCode status totalCost')
    .populate('usages.staffReturnId', 'returnCode status')
    .populate('usages.productionWastageId', 'wastageCode status totalWastageCostETB')
    .populate('reviewedBy', 'email roles')
    .populate('createdBy', 'email roles');

  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);
  return fabrication;
}

export async function updateFabrication(id, data, user) {
  const fabrication = await CreativeProductFabrication.findById(id);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  if (data.method !== undefined) fabrication.method = data.method;
  if (data.machines !== undefined) fabrication.machines = await resolveFabricationMachines(data.machines);
  if (data.tasks !== undefined) fabrication.tasks = data.tasks;
  if (data.usages !== undefined) fabrication.usages = data.usages;
  if (data.status !== undefined) fabrication.status = data.status;

  fabrication.updatedBy = user._id;
  return await fabrication.save();
}

export async function updateFabricationStatus(id, status, user) {
  if (!CREATIVE_FABRICATION_STATUS_ENUM.includes(status)) {
    throw createHttpError(
      `Invalid fabrication status. Allowed: ${CREATIVE_FABRICATION_STATUS_ENUM.join(', ')}`,
      400
    );
  }
  const fabrication = await CreativeProductFabrication.findById(id);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  fabrication.status = status;
  fabrication.updatedBy = user._id;
  return await fabrication.save();
}

export async function addFabricationTask(fabricationId, taskData, user) {
  const fabrication = await CreativeProductFabrication.findById(fabricationId);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  fabrication.tasks.push(taskData);
  fabrication.updatedBy = user._id;
  return await fabrication.save();
}

export async function updateFabricationTask(fabricationId, taskId, taskData, user, { restrictToAssignee = false } = {}) {
  const fabrication = await CreativeProductFabrication.findById(fabricationId);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  const task = fabrication.tasks.id(taskId);
  if (!task) throw createHttpError('Fabrication task not found', 404);

  if (restrictToAssignee) {
    const empId = await resolveEmployeeFromUser(user);
    if (!empId || String(task.assignedEmployeeId) !== String(empId)) {
      throw createHttpError('Forbidden: you can only update fabrication tasks assigned to you', 403);
    }
  }

  const allowedFields = [
    'title',
    'operationCategory',
    'assignedEmployeeId',
    'machineId',
    'machineName',
    'plannedHours',
    'actualHours',
    'deadline',
    'status',
    'remarks'
  ];

  for (const field of allowedFields) {
    if (taskData[field] !== undefined) {
      task[field] = taskData[field];
    }
  }
  fabrication.updatedBy = user._id;
  return await fabrication.save();
}

export async function upsertFabricationUsages(fabricationId, usages = [], user) {
  const fabrication = await CreativeProductFabrication.findById(fabricationId);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  fabrication.usages = usages;
  fabrication.updatedBy = user._id;
  return await fabrication.save();
}

export async function reviewFabrication(id, { status, reviewSummary }, user) {
  const fabrication = await CreativeProductFabrication.findById(id);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  fabrication.status = status;
  fabrication.reviewedBy = user._id;
  fabrication.reviewedAt = new Date();
  if (reviewSummary !== undefined) fabrication.reviewSummary = reviewSummary;
  fabrication.updatedBy = user._id;

  const saved = await fabrication.save();

  if (status === 'completed') {
    await CreativeProductPrototype.findByIdAndUpdate(fabrication.prototypeId, {
      status: 'completed',
      actualEndDate: new Date(),
      updatedBy: user._id
    });
  }

  return saved;
}

export async function deleteFabrication(id) {
  const fabrication = await CreativeProductFabrication.findById(id);
  if (!fabrication) throw createHttpError('Creative product fabrication not found', 404);

  if (['in_progress', 'testing', 'completed'].includes(fabrication.status)) {
    throw createHttpError(`Cannot delete fabrication in status ${fabrication.status}`, 409);
  }

  await fabrication.deleteOne();
  return { deletedId: id };
}
