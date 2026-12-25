import StockItem from '../models/StockItem.js';
import StockBalance from '../models/StockBalance.js';
import StockMovement from '../models/StockMovement.js';
import Warehouse from '../models/Warehouse.js';
import WarehouseLocation from '../models/WarehouseLocation.js';
import UnitOfMeasure from '../models/UnitOfMeasure.js';
import StockAdjustment from '../models/StockAdjustment.js';
import StockTransfer from '../models/StockTransfer.js';
import StockCount from '../models/StockCount.js';
import AssetRegister from '../models/AssetRegister.js';
import AssetMaintenance from '../models/AssetMaintenance.js';
import EndOfDayReport from '../models/EndOfDayReport.js';
import StoreConfig from '../models/StoreConfig.js';
import MarketingProductSnapshot from '../models/MarketingProductSnapshot.js';
import Employee from '../models/Employee.js';
import {
  calculateQuantityRelationship,
  generateCode,
  withTransaction,
  checkAndCreateAutoPurchaseRequest,
  scanLowStockAndCreateAutoPRs
} from '../utils/inventoryService.js';
import { attachFilesToEvidence, getEvidenceForEntity } from '../utils/evidenceHelper.js';
import { ROLES, MANAGEMENT_ROLES, STORE_MARKETING_ROLES } from '../constants/roles.js';

const userHasAnyRole = (user, allowedRoles) => {
  const userRoles = Array.isArray(user?.roles)
    ? user.roles
    : user?.role
    ? [user.role]
    : [];
  const normalizedUserRoles = userRoles.map((r) => String(r).toLowerCase().trim());
  const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase().trim());
  return normalizedUserRoles.some((r) => normalizedAllowed.includes(r));
};

const GENERAL_STOCK_WRITE_ROLES = [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES];

const syncMarketingStockToSnapshot = async (stockItem, user) => {
  if (!stockItem || stockItem.stockScope !== 'marketing') return;

  const balances = await StockBalance.aggregate([
    { $match: { stockItemId: stockItem._id } },
    {
      $group: {
        _id: '$stockItemId',
        totalOnHand: { $sum: '$balanceQuantity' },
        totalAvailable: { $sum: '$availableQuantity' }
      }
    }
  ]);

  const bal = balances[0];
  const onHand =
    bal?.totalOnHand !== undefined && bal?.totalOnHand !== null
      ? bal.totalOnHand > 0
        ? bal.totalOnHand
        : stockItem.initialQuantity || 0
      : stockItem.initialQuantity || 0;
  const available =
    bal?.totalAvailable !== undefined && bal?.totalAvailable !== null
      ? bal.totalAvailable > 0
        ? bal.totalAvailable
        : onHand
      : onHand;

  const unitCost = Number(stockItem.unitCost) || 0;
  const unitPriceWithVAT = Number((unitCost * 1.15).toFixed(2));

  let employeeId = null;
  if (user?._id) {
    const emp = await Employee.findOne({ user: user._id }).select('_id').lean();
    employeeId = emp?._id || null;
  }

  await MarketingProductSnapshot.findOneAndUpdate(
    { stockItemId: stockItem._id },
    {
      $set: {
        stockItemId: stockItem._id,
        productCode: stockItem.code,
        productName: stockItem.name,
        productDescription: stockItem.description || '',
        measurementUnit: stockItem.unit,
        stockQuantity: onHand,
        availableStockQuantity: available,
        unitPriceWithVAT,
        snapshotDate: new Date()
      },
      $setOnInsert: {
        priority: 'medium',
        ...(employeeId ? { createdBy: employeeId } : {})
      }
    },
    { upsert: true, new: true }
  );
};

// ==========================================
// 1. StockItem Catalog Controllers
// ==========================================

export const getStockItems = async (req, res) => {
  try {
    const { category, search, stockStatus, itemType, stockScope, page = 1, limit = 50 } = req.query;
    const query = {};

    if (stockScope === 'marketing') {
      if (!userHasAnyRole(req.user, STORE_MARKETING_ROLES)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to access marketing stock'
        });
      }
      query.stockScope = 'marketing';
    } else if (stockScope === 'general') {
      query.stockScope = { $ne: 'marketing' };
    }

    if (category) query.category = category;
    if (stockStatus) query.stockStatus = stockStatus;
    if (itemType) query.itemType = itemType;
    if (search) {
      query.$or = [
        { code: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await StockItem.countDocuments(query);
    const items = await StockItem.find(query)
      .populate('defaultWarehouseId', 'name code')
      .populate('supplierId', 'name code')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    // Attach aggregated live stock quantity across all warehouses
    const itemIds = items.map((it) => it._id);
    const balances = await StockBalance.aggregate([
      { $match: { stockItemId: { $in: itemIds } } },
      {
        $group: {
          _id: '$stockItemId',
          totalQuantityOnHand: { $sum: '$balanceQuantity' },
          totalQuantityAvailable: { $sum: '$availableQuantity' },
          totalQuantityReserved: { $sum: '$reservedQuantity' }
        }
      }
    ]);

    const balanceMap = new Map();
    balances.forEach((b) => {
      balanceMap.set(String(b._id), b);
    });

    const itemsWithBalance = items.map((it) => {
      const bal = balanceMap.get(String(it._id));
      const onHand = bal?.totalQuantityOnHand !== undefined && bal?.totalQuantityOnHand !== null
        ? (bal.totalQuantityOnHand > 0 ? bal.totalQuantityOnHand : (it.initialQuantity || 0))
        : (it.initialQuantity || 0);

      const available = bal?.totalQuantityAvailable !== undefined && bal?.totalQuantityAvailable !== null
        ? (bal.totalQuantityAvailable > 0 ? bal.totalQuantityAvailable : onHand)
        : onHand;

      const totalVal = onHand * (Number(it.unitCost) || 0);

      return {
        ...it,
        totalQuantityOnHand: onHand,
        totalQuantityAvailable: available,
        totalQuantityReserved: bal?.totalQuantityReserved || 0,
        totalValuation: totalVal
      };
    });

    res.json({
      success: true,
      count: itemsWithBalance.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      data: itemsWithBalance
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStockItemById = async (req, res) => {
  try {
    const item = await StockItem.findById(req.params.id)
      .populate('defaultWarehouseId', 'name code')
      .populate('supplierId', 'name code phone email');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Stock item not found' });
    }

    const balances = await StockBalance.find({ stockItemId: item._id })
      .populate('warehouseId', 'name code')
      .populate('locationId', 'name code');

    // Universal Evidence polymorphic attachment integration
    const evidence = await getEvidenceForEntity('StockItem', item._id);

    res.json({
      success: true,
      data: {
        ...item.toObject(),
        balances,
        evidence: evidence?.attachments || []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStockItem = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      itemType = 'inventory',
      stockScope = 'general',
      unit,
      baseUnit,
      multiplierNumerator = 1,
      multiplierDenominator = 1,
      reorderLevelQuantity = 0,
      minimumStockQuantity = 0,
      maximumStockQuantity = 0,
      unitCost = 0,
      initialQuantity = 0,
      defaultWarehouseId,
      supplierId,
      attachments = []
    } = req.body;

    const isMarketingScope = stockScope === 'marketing';
    const requiredRoles = isMarketingScope ? STORE_MARKETING_ROLES : GENERAL_STOCK_WRITE_ROLES;
    if (!userHasAnyRole(req.user, requiredRoles)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to register this stock item'
      });
    }

    const codePrefix = isMarketingScope ? 'MKT' : 'STK';
    const code = req.body.code || (await generateCode(codePrefix, StockItem, 'code'));
    const { multiplier } = calculateQuantityRelationship({
      quantity: 1,
      multiplierNumerator,
      multiplierDenominator
    });

    const avgCostPerBase = multiplier > 0 ? unitCost / multiplier : unitCost;
    const initialQtyNum = Number(initialQuantity) || 0;
    const calculatedInitialStockStatus = initialQtyNum > 0 ? 'in_stock' : 'out_of_stock';

    // If no defaultWarehouseId provided, pick the first available warehouse so initial inventory isn't lost
    let targetWarehouseId = defaultWarehouseId;
    if (!targetWarehouseId && initialQtyNum > 0) {
      const firstWh = await Warehouse.findOne({ status: 'active' });
      if (firstWh) targetWarehouseId = firstWh._id;
    }

    const stockItem = new StockItem({
      code,
      name,
      description,
      category,
      itemType,
      stockScope: isMarketingScope ? 'marketing' : 'general',
      unit,
      baseUnit,
      multiplierNumerator,
      multiplierDenominator,
      multiplier,
      reorderLevelQuantity,
      reorderLevelTotalQuantity: reorderLevelQuantity * multiplier,
      minimumStockQuantity,
      minimumStockTotalQuantity: minimumStockQuantity * multiplier,
      maximumStockQuantity,
      maximumStockTotalQuantity: maximumStockQuantity * multiplier,
      initialQuantity: initialQtyNum,
      unitCost,
      totalValuation: initialQtyNum * unitCost,
      averageUnitCost: Number(avgCostPerBase.toFixed(4)),
      defaultWarehouseId: targetWarehouseId || undefined,
      supplierId,
      stockStatus: calculatedInitialStockStatus
    });

    await stockItem.save();

    // If initial quantity registered, create initial StockBalance & Movement
    if (initialQtyNum > 0 && targetWarehouseId) {
      const balanceTotalQty = initialQtyNum * multiplier;
      await StockBalance.create({
        stockItemId: stockItem._id,
        warehouseId: targetWarehouseId,
        balanceQuantity: initialQtyNum,
        balanceTotalQuantity: balanceTotalQty,
        reservedQuantity: 0,
        reservedTotalQuantity: 0,
        availableQuantity: initialQtyNum,
        availableTotalQuantity: balanceTotalQty,
        lastMovementDate: new Date()
      });

      const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
      await StockMovement.create({
        movementCode,
        stockItemId: stockItem._id,
        warehouseId: targetWarehouseId,
        movementType: 'initial_balance',
        referenceType: 'StockAdjustment',
        referenceId: stockItem._id,
        quantityIn: initialQtyNum,
        quantityOut: 0,
        totalQuantityIn: balanceTotalQty,
        totalQuantityOut: 0,
        balanceQuantityAfter: initialQtyNum,
        balanceTotalQuantityAfter: balanceTotalQty,
        unit,
        baseUnit,
        multiplierNumerator,
        multiplierDenominator,
        multiplier,
        unitCost,
        movingAverageCostPerBaseUnit: Number(avgCostPerBase.toFixed(4)),
        totalValue: initialQtyNum * unitCost,
        performedBy: req.user?._id
      });
    }

    // Universal Evidence Table Attachment
    if (attachments.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : attachments;
      await attachFilesToEvidence({
        entityType: 'StockItem',
        entityId: stockItem._id,
        files: filesToAttach,
        user: req.user,
        title: `${stockItem.name} Specifications`,
        description: 'Catalog item attachment / spec sheet'
      });
    }

    await syncMarketingStockToSnapshot(stockItem, req.user);

    res.status(201).json({ success: true, data: stockItem });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateStockItem = async (req, res) => {
  try {
    const item = await StockItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Stock item not found' });
    }

    const targetScope = req.body.stockScope || item.stockScope || 'general';
    const requiredRoles =
      targetScope === 'marketing' ? STORE_MARKETING_ROLES : GENERAL_STOCK_WRITE_ROLES;
    if (!userHasAnyRole(req.user, requiredRoles)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this stock item'
      });
    }

    if (req.body.multiplierNumerator || req.body.multiplierDenominator) {
      const { multiplier } = calculateQuantityRelationship({
        quantity: 1,
        multiplierNumerator: req.body.multiplierNumerator || item.multiplierNumerator,
        multiplierDenominator:
          req.body.multiplierDenominator || item.multiplierDenominator
      });
      req.body.multiplier = multiplier;
    }

    Object.assign(item, req.body);
    await item.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : req.body.attachments;
      await attachFilesToEvidence({
        entityType: 'StockItem',
        entityId: item._id,
        files: filesToAttach,
        user: req.user,
        title: `${item.name} Updated Document`
      });
    }

    if (item.stockScope === 'marketing') {
      await syncMarketingStockToSnapshot(item, req.user);
    }

    res.json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteStockItem = async (req, res) => {
  try {
    const item = await StockItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Stock item not found' });
    }

    // Check if stock balances exist
    const balances = await StockBalance.find({ stockItemId: item._id });
    const hasStock = balances.some((b) => b.balanceQuantity > 0);
    if (hasStock) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete stock item with active inventory on-hand. Deactivate instead.'
      });
    }

    await StockItem.findByIdAndDelete(req.params.id);
    if (item.stockScope === 'marketing') {
      await MarketingProductSnapshot.deleteMany({ stockItemId: item._id });
    }
    res.json({ success: true, message: 'Stock item deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. StockBalance & Movements Controllers
// ==========================================

export const getStockBalances = async (req, res) => {
  try {
    const { warehouseId, stockItemId, search, lowStock } = req.query;
    const query = {};

    if (warehouseId) query.warehouseId = warehouseId;
    if (stockItemId) query.stockItemId = stockItemId;

    let balances = await StockBalance.find(query)
      .populate('stockItemId')
      .populate('warehouseId', 'name code')
      .populate('locationId', 'name code')
      .sort({ updatedAt: -1 });

    if (search) {
      const reg = new RegExp(search, 'i');
      balances = balances.filter(
        (b) =>
          (b.stockItemId && reg.test(b.stockItemId.name)) ||
          (b.stockItemId && reg.test(b.stockItemId.code))
      );
    }

    if (lowStock === 'true') {
      balances = balances.filter(
        (b) =>
          b.stockItemId && b.availableQuantity <= b.stockItemId.reorderLevelQuantity
      );
    }

    res.json({ success: true, count: balances.length, data: balances });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStockMovements = async (req, res) => {
  try {
    const {
      stockItemId,
      warehouseId,
      movementType,
      referenceType,
      page = 1,
      limit = 50
    } = req.query;
    const query = {};

    if (stockItemId) query.stockItemId = stockItemId;
    if (warehouseId) query.warehouseId = warehouseId;
    if (movementType) query.movementType = movementType;
    if (referenceType) query.referenceType = referenceType;

    const total = await StockMovement.countDocuments(query);
    const movements = await StockMovement.find(query)
      .populate('stockItemId', 'name code unit')
      .populate('warehouseId', 'name code')
      .populate('performedBy', 'email')
      .sort({ movementDate: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      count: movements.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      data: movements
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 3. Warehouse & Locations Controllers
// ==========================================

export const getWarehouses = async (req, res) => {
  try {
    const warehouses = await Warehouse.find()
      .populate('managerId', 'employeeNumber name jobTitle')
      .sort({ name: 1 });
    res.json({ success: true, count: warehouses.length, data: warehouses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createWarehouse = async (req, res) => {
  try {
    const code = req.body.code || (await generateCode('WH', Warehouse, 'code'));
    const warehouse = new Warehouse({ ...req.body, code });
    await warehouse.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : req.body.attachments;
      await attachFilesToEvidence({
        entityType: 'Warehouse',
        entityId: warehouse._id,
        files: filesToAttach,
        user: req.user,
        title: `Warehouse ${warehouse.code} Attachments`
      });
    }

    res.status(201).json({ success: true, data: warehouse });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateWarehouse = async (req, res) => {
  try {
    const warehouse = await Warehouse.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!warehouse) {
      return res.status(404).json({ success: false, message: 'Warehouse not found' });
    }
    res.json({ success: true, data: warehouse });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteWarehouse = async (req, res) => {
  try {
    const hasStock = await StockBalance.findOne({
      warehouseId: req.params.id,
      balanceQuantity: { $gt: 0 }
    });
    if (hasStock) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete warehouse with active stock balance.'
      });
    }
    await Warehouse.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Warehouse deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getWarehouseLocations = async (req, res) => {
  try {
    const { warehouseId } = req.query;
    const query = warehouseId ? { warehouseId } : {};
    const locations = await WarehouseLocation.find(query)
      .populate('warehouseId', 'name code')
      .sort({ code: 1 });
    res.json({ success: true, count: locations.length, data: locations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createWarehouseLocation = async (req, res) => {
  try {
    const code = req.body.code?.trim() || (await generateCode('LOC', WarehouseLocation, 'code'));
    const location = new WarehouseLocation({ ...req.body, code });
    await location.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : req.body.attachments;
      await attachFilesToEvidence({
        entityType: 'WarehouseLocation',
        entityId: location._id,
        files: filesToAttach,
        user: req.user,
        title: `Location ${location.code} Attachments`
      });
    }

    res.status(201).json({ success: true, data: location });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateWarehouseLocation = async (req, res) => {
  try {
    const location = await WarehouseLocation.findByIdAndUpdate(req.params.id, req.body, {
      new: true
    });
    if (!location) {
      return res.status(404).json({ success: false, message: 'Location not found' });
    }
    res.json({ success: true, data: location });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ==========================================
// 4. Units of Measure Controllers
// ==========================================

export const getUnitsOfMeasure = async (req, res) => {
  try {
    const units = await UnitOfMeasure.find().sort({ name: 1 });
    res.json({ success: true, count: units.length, data: units });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createUnitOfMeasure = async (req, res) => {
  try {
    const unit = new UnitOfMeasure(req.body);
    await unit.save();
    res.status(201).json({ success: true, data: unit });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ==========================================
// 5. Stock Adjustments & Transfers
// ==========================================

export const getStockAdjustments = async (req, res) => {
  try {
    const { warehouseId, status } = req.query;
    const query = {};
    if (warehouseId) query.warehouseId = warehouseId;
    if (status) query.status = status;

    const adjustments = await StockAdjustment.find(query)
      .populate('warehouseId', 'name code')
      .populate('requestedBy', 'email')
      .populate('approvedBy', 'email')
      .populate('items.stockItemId', 'name code unit')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: adjustments.length, data: adjustments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStockAdjustment = async (req, res) => {
  try {
    const {
      warehouseId,
      adjustmentType,
      direction,
      reason,
      items = [],
      stockItemId,
      quantity,
      notes = ''
    } = req.body;

    let rawItems = Array.isArray(items) ? items : [];
    if (rawItems.length === 0 && stockItemId) {
      rawItems = [{ stockItemId, quantity, direction, reason }];
    }

    if (rawItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one stock item is required for adjustment'
      });
    }

    const stockIds = rawItems.map((it) => it.stockItemId).filter(Boolean);
    const [stockDocs, balanceDocs] = await Promise.all([
      StockItem.find({ _id: { $in: stockIds } }).lean(),
      StockBalance.find({ warehouseId, stockItemId: { $in: stockIds } }).lean()
    ]);

    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));
    const balanceMap = new Map(balanceDocs.map((b) => [String(b.stockItemId), b]));

    const isDecreaseDefault =
      direction === 'decrease' ||
      adjustmentType === 'decrease' ||
      ['damage', 'expiration', 'theft_loss'].includes(adjustmentType);

    let totalQuantity = 0;
    let totalTotalQuantity = 0;

    const formattedItems = [];
    for (const item of rawItems) {
      const stock = stockMap.get(String(item.stockItemId));
      const balance = balanceMap.get(String(item.stockItemId));
      const multiplier = stock?.multiplier || Number(item.multiplier) || 1;
      const previousQuantity = Number(item.previousQuantity ?? balance?.balanceQuantity ?? 0);
      const previousTotalQuantity = Number(
        item.previousTotalQuantity ?? balance?.balanceTotalQuantity ?? previousQuantity * multiplier
      );

      let adjustedQuantity;
      let differenceQuantity;

      if (item.adjustedQuantity !== undefined && item.adjustedQuantity !== null) {
        adjustedQuantity = Number(item.adjustedQuantity);
        differenceQuantity = Number(
          item.differenceQuantity ?? (adjustedQuantity - previousQuantity).toFixed(4)
        );
      } else {
        const qty = Math.abs(Number(item.quantity ?? item.differenceQuantity) || 0);
        const itemDecrease =
          item.direction !== undefined ? item.direction === 'decrease' : isDecreaseDefault;
        differenceQuantity = itemDecrease ? -qty : qty;
        adjustedQuantity = Number((previousQuantity + differenceQuantity).toFixed(4));
      }

      if (adjustedQuantity < 0) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${stock?.name || 'item'}: available ${previousQuantity}, cannot decrease by ${Math.abs(differenceQuantity)}`
        });
      }

      const differenceTotalQuantity = Number((differenceQuantity * multiplier).toFixed(4));
      const adjustedTotalQuantity = Number((adjustedQuantity * multiplier).toFixed(4));

      totalQuantity += Math.abs(differenceQuantity);
      totalTotalQuantity += Math.abs(differenceTotalQuantity);

      formattedItems.push({
        ...item,
        stockItemId: item.stockItemId,
        previousQuantity,
        previousTotalQuantity,
        adjustedQuantity,
        adjustedTotalQuantity,
        differenceQuantity,
        differenceTotalQuantity,
        unit: item.unit || stock?.unit,
        baseUnit: item.baseUnit || stock?.baseUnit,
        multiplier,
        reason: item.reason || reason
      });
    }

    const adjustmentCode = await generateCode('ADJ', StockAdjustment, 'adjustmentCode');
    const adjustment = new StockAdjustment({
      warehouseId,
      adjustmentType,
      reason,
      items: formattedItems,
      totalQuantity,
      totalTotalQuantity,
      notes,
      adjustmentCode,
      requestedBy: req.user._id,
      status: 'pending_approval'
    });
    await adjustment.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      await attachFilesToEvidence({
        entityType: 'StockAdjustment',
        entityId: adjustment._id,
        files: req.files?.length > 0 ? req.files : req.body.attachments,
        user: req.user,
        title: `Adjustment ${adjustment.adjustmentCode} Verification Proof`
      });
    }

    res.status(201).json({ success: true, data: adjustment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const approveStockAdjustment = async (req, res) => {
  try {
    const { approvalComment, comments, notes } = req.body || {};
    const reviewNote = approvalComment || comments || notes;

    const adjustment = await StockAdjustment.findById(req.params.id);
    if (!adjustment) {
      return res.status(404).json({ success: false, message: 'Adjustment not found' });
    }

    if (adjustment.status === 'approved') {
      return res.status(400).json({ success: false, message: 'Already approved' });
    }
    if (adjustment.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'Cannot approve a rejected adjustment' });
    }

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      for (const item of adjustment.items) {
        const diff = item.differenceQuantity || 0;
        let balance = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: adjustment.warehouseId
        }).session(session);

        if (!balance) {
          if (diff < 0) {
            throw new Error('Stock balance record does not exist in target warehouse for decrease adjustment.');
          }
          balance = new StockBalance({
            stockItemId: item.stockItemId,
            warehouseId: adjustment.warehouseId,
            balanceQuantity: 0,
            balanceTotalQuantity: 0,
            reservedQuantity: 0,
            reservedTotalQuantity: 0,
            availableQuantity: 0,
            availableTotalQuantity: 0
          });
        }

        balance.balanceQuantity = Number(item.adjustedQuantity.toFixed(4));
        balance.balanceTotalQuantity = Number(item.adjustedTotalQuantity.toFixed(4));
        balance.availableQuantity = Number(
          (balance.balanceQuantity - balance.reservedQuantity).toFixed(4)
        );
        balance.availableTotalQuantity = Number(
          (balance.balanceTotalQuantity - balance.reservedTotalQuantity).toFixed(4)
        );
        balance.lastMovementDate = new Date();
        await balance.save(opts);

        const stockItemDoc = await StockItem.findById(item.stockItemId).session(session);
        if (stockItemDoc) {
          await checkAndCreateAutoPurchaseRequest({
            stockItem: stockItemDoc,
            availableQuantity: balance.availableQuantity,
            userId: req.user?._id,
            session
          });
        }

        const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
        const movement = new StockMovement({
          movementCode,
          stockItemId: item.stockItemId,
          warehouseId: adjustment.warehouseId,
          movementType: diff >= 0 ? 'adjustment_plus' : 'adjustment_minus',
          referenceType: 'StockAdjustment',
          referenceId: adjustment._id,
          quantityIn: diff >= 0 ? diff : 0,
          quantityOut: diff < 0 ? Math.abs(diff) : 0,
          totalQuantityIn: diff >= 0 ? item.differenceTotalQuantity : 0,
          totalQuantityOut: diff < 0 ? Math.abs(item.differenceTotalQuantity) : 0,
          balanceQuantityAfter: balance.balanceQuantity,
          balanceTotalQuantityAfter: balance.balanceTotalQuantity,
          unit: item.unit || 'pcs',
          baseUnit: item.baseUnit || 'pcs',
          multiplier: item.multiplier || 1,
          performedBy: req.user._id,
          movementDate: new Date(),
          notes: `Stock Adjustment: ${adjustment.reason}${reviewNote ? ` (${reviewNote})` : ''}`
        });
        await movement.save(opts);
      }

      adjustment.status = 'approved';
      adjustment.approvedBy = req.user._id;
      adjustment.approvedAt = new Date();
      if (reviewNote) {
        adjustment.approvalComment = reviewNote;
      }
      await adjustment.save(opts);
    });

    res.json({ success: true, message: 'Adjustment approved and stock updated', data: adjustment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectStockAdjustment = async (req, res) => {
  try {
    const { rejectionReason, comments, notes } = req.body || {};
    const adjustment = await StockAdjustment.findById(req.params.id);
    if (!adjustment) {
      return res.status(404).json({ success: false, message: 'Adjustment not found' });
    }

    if (adjustment.status === 'approved') {
      return res.status(400).json({ success: false, message: 'Cannot reject an already approved adjustment' });
    }
    if (adjustment.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'Adjustment is already rejected' });
    }

    adjustment.status = 'rejected';
    adjustment.rejectionReason =
      rejectionReason || comments || notes || 'Stock adjustment rejected by Management';
    adjustment.rejectedBy = req.user._id;
    adjustment.rejectedAt = new Date();
    await adjustment.save();

    res.json({ success: true, message: 'Stock adjustment rejected', data: adjustment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStockTransfers = async (req, res) => {
  try {
    const { sourceWarehouseId, destinationWarehouseId, status } = req.query;
    const query = {};
    if (sourceWarehouseId) query.sourceWarehouseId = sourceWarehouseId;
    if (destinationWarehouseId) query.destinationWarehouseId = destinationWarehouseId;
    if (status) query.status = status;

    const transfers = await StockTransfer.find(query)
      .populate('sourceWarehouseId', 'name code')
      .populate('destinationWarehouseId', 'name code')
      .populate('requestedBy', 'email')
      .populate('receivedBy', 'email')
      .populate('items.stockItemId', 'name code unit')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: transfers.length, data: transfers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStockTransfer = async (req, res) => {
  try {
    const {
      sourceWarehouseId: bodySourceId,
      fromWarehouseId,
      destinationWarehouseId: bodyDestId,
      toWarehouseId,
      items = [],
      notes = ''
    } = req.body;

    const sourceWarehouseId = bodySourceId || fromWarehouseId;
    const destinationWarehouseId = bodyDestId || toWarehouseId;

    if (!sourceWarehouseId || !destinationWarehouseId) {
      return res.status(400).json({
        success: false,
        message: 'Both source and destination warehouses are required'
      });
    }

    if (String(sourceWarehouseId) === String(destinationWarehouseId)) {
      return res.status(400).json({
        success: false,
        message: 'Source and destination warehouses must be different'
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one stock item is required for transfer'
      });
    }

    const stockIds = items.map((it) => it.stockItemId).filter(Boolean);
    const stockDocs = await StockItem.find({ _id: { $in: stockIds } }).lean();
    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));

    let totalQuantity = 0;
    let totalTotalQuantity = 0;

    const formattedItems = items.map((item) => {
      const stock = stockMap.get(String(item.stockItemId));
      const multNum = stock?.multiplierNumerator ?? Number(item.multiplierNumerator) ?? 1;
      const multDen = stock?.multiplierDenominator ?? Number(item.multiplierDenominator) ?? 1;
      const multiplier =
        stock?.multiplier ||
        (multDen !== 0 ? Number((multNum / multDen).toFixed(6)) : Number(item.multiplier) || 1);

      const sentQty = Number(item.sentQuantity ?? item.quantity) || 0;
      const sentTotal = Number((sentQty * multiplier).toFixed(4));

      totalQuantity += sentQty;
      totalTotalQuantity += sentTotal;

      return {
        ...item,
        sentQuantity: sentQty,
        sentTotalQuantity: sentTotal,
        unit: item.unit || stock?.unit,
        baseUnit: item.baseUnit || stock?.baseUnit,
        multiplierNumerator: multNum,
        multiplierDenominator: multDen,
        multiplier
      };
    });

    const transferCode = await generateCode('TRF', StockTransfer, 'transferCode');
    const transfer = new StockTransfer({
      sourceWarehouseId,
      destinationWarehouseId,
      items: formattedItems,
      totalItems: formattedItems.length,
      totalQuantity,
      totalTotalQuantity,
      notes,
      transferCode,
      requestedBy: req.user._id,
      status: 'pending_approval'
    });
    await transfer.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      await attachFilesToEvidence({
        entityType: 'StockTransfer',
        entityId: transfer._id,
        files: req.files?.length > 0 ? req.files : req.body.attachments,
        user: req.user,
        title: `Transfer ${transfer.transferCode} Waybill`
      });
    }

    res.status(201).json({ success: true, data: transfer });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const approveStockTransfer = async (req, res) => {
  try {
    const transfer = await StockTransfer.findById(req.params.id);
    if (!transfer) {
      return res.status(404).json({ success: false, message: 'Transfer not found' });
    }
    if (transfer.status === 'in_transit' || transfer.status === 'received') {
      return res.status(400).json({ success: false, message: `Transfer is already ${transfer.status}` });
    }
    if (transfer.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot approve a cancelled transfer' });
    }

    transfer.status = 'in_transit';
    transfer.approvedBy = req.user._id;
    transfer.transferredBy = req.user._id;
    await transfer.save();

    res.json({ success: true, message: 'Stock transfer approved and in transit', data: transfer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectStockTransfer = async (req, res) => {
  try {
    const { rejectionReason, comments, notes } = req.body || {};
    const transfer = await StockTransfer.findById(req.params.id);
    if (!transfer) {
      return res.status(404).json({ success: false, message: 'Transfer not found' });
    }
    if (transfer.status === 'received') {
      return res.status(400).json({ success: false, message: 'Cannot reject an already received transfer' });
    }
    if (transfer.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Transfer is already cancelled' });
    }

    const reasonText = rejectionReason || comments || notes || 'Transfer rejected by Management';
    transfer.status = 'cancelled';
    transfer.notes = transfer.notes ? `${transfer.notes} | Rejected: ${reasonText}` : `Rejected: ${reasonText}`;
    await transfer.save();

    res.json({ success: true, message: 'Stock transfer rejected', data: transfer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const receiveStockTransfer = async (req, res) => {
  try {
    const { notes, receiverComment, comments } = req.body || {};
    const receiveNote = receiverComment || comments || notes;

    const transfer = await StockTransfer.findById(req.params.id);
    if (!transfer) {
      return res.status(404).json({ success: false, message: 'Transfer not found' });
    }
    if (transfer.status === 'received') {
      return res.status(400).json({ success: false, message: 'Transfer has already been received' });
    }
    if (transfer.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot receive a cancelled transfer' });
    }

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      for (const item of transfer.items) {
        const receivedQty = item.receivedQuantity || item.sentQuantity;
        const receivedTotal = item.receivedTotalQuantity || item.sentTotalQuantity;

        // Deduct from source warehouse
        const sourceBal = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: transfer.sourceWarehouseId
        }).session(session);

        if (sourceBal) {
          sourceBal.balanceQuantity = Math.max(0, Number((sourceBal.balanceQuantity - item.sentQuantity).toFixed(4)));
          sourceBal.balanceTotalQuantity = Math.max(
            0,
            Number((sourceBal.balanceTotalQuantity - item.sentTotalQuantity).toFixed(4))
          );
          sourceBal.availableQuantity = Math.max(
            0,
            Number((sourceBal.balanceQuantity - sourceBal.reservedQuantity).toFixed(4))
          );
          sourceBal.availableTotalQuantity = Math.max(
            0,
            Number((sourceBal.balanceTotalQuantity - sourceBal.reservedTotalQuantity).toFixed(4))
          );
          sourceBal.lastMovementDate = new Date();
          await sourceBal.save(opts);
        }

        // Add to destination warehouse
        let destBal = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: transfer.destinationWarehouseId
        }).session(session);

        if (!destBal) {
          destBal = new StockBalance({
            stockItemId: item.stockItemId,
            warehouseId: transfer.destinationWarehouseId,
            balanceQuantity: 0,
            balanceTotalQuantity: 0,
            reservedQuantity: 0,
            reservedTotalQuantity: 0,
            availableQuantity: 0,
            availableTotalQuantity: 0
          });
        }

        destBal.balanceQuantity = Number((destBal.balanceQuantity + receivedQty).toFixed(4));
        destBal.balanceTotalQuantity = Number((destBal.balanceTotalQuantity + receivedTotal).toFixed(4));
        destBal.availableQuantity = Number((destBal.balanceQuantity - destBal.reservedQuantity).toFixed(4));
        destBal.availableTotalQuantity = Number(
          (destBal.balanceTotalQuantity - destBal.reservedTotalQuantity).toFixed(4)
        );
        destBal.lastMovementDate = new Date();
        await destBal.save(opts);

        // Movements for source and destination
        const movOutCode = await generateCode('MOV', StockMovement, 'movementCode');
        const movOut = new StockMovement({
          movementCode: movOutCode,
          stockItemId: item.stockItemId,
          warehouseId: transfer.sourceWarehouseId,
          movementType: 'transfer_out',
          referenceType: 'StockTransfer',
          referenceId: transfer._id,
          quantityOut: item.sentQuantity,
          totalQuantityOut: item.sentTotalQuantity,
          unit: item.unit || 'pcs',
          baseUnit: item.baseUnit || 'pcs',
          performedBy: req.user._id,
          movementDate: new Date(),
          notes: `Transfer Out: ${transfer.transferCode}`
        });
        await movOut.save(opts);

        const movInCode = await generateCode('MOV', StockMovement, 'movementCode');
        const movIn = new StockMovement({
          movementCode: movInCode,
          stockItemId: item.stockItemId,
          warehouseId: transfer.destinationWarehouseId,
          movementType: 'transfer_in',
          referenceType: 'StockTransfer',
          referenceId: transfer._id,
          quantityIn: receivedQty,
          totalQuantityIn: receivedTotal,
          unit: item.unit || 'pcs',
          baseUnit: item.baseUnit || 'pcs',
          performedBy: req.user._id,
          movementDate: new Date(),
          notes: `Transfer In: ${transfer.transferCode}`
        });
        await movIn.save(opts);
      }

      transfer.status = 'received';
      transfer.receivedBy = req.user._id;
      transfer.receivedDate = new Date();
      if (receiveNote) {
        transfer.notes = transfer.notes ? `${transfer.notes} | Receiver note: ${receiveNote}` : receiveNote;
      }
      await transfer.save(opts);
    });

    res.json({ success: true, message: 'Stock transfer received and balances updated', data: transfer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 6. Stock Count & Physical Audit Cycle
// ==========================================

export const getStockCounts = async (req, res) => {
  try {
    const counts = await StockCount.find()
      .populate('warehouseId', 'name code')
      .populate('countedBy', 'email')
      .populate('items.stockItemId', 'name code unit')
      .sort({ countDate: -1 });
    res.json({ success: true, count: counts.length, data: counts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStockCount = async (req, res) => {
  try {
    const { warehouseId, countDate, notes = '', items = [] } = req.body;
    const validItems = (Array.isArray(items) ? items : []).filter((it) => it.stockItemId);

    const stockIds = validItems.map((it) => it.stockItemId);
    const [stockDocs, balanceDocs] = await Promise.all([
      stockIds.length > 0 ? StockItem.find({ _id: { $in: stockIds } }).lean() : [],
      stockIds.length > 0 && warehouseId
        ? StockBalance.find({ warehouseId, stockItemId: { $in: stockIds } }).lean()
        : []
    ]);

    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));
    const balanceMap = new Map(balanceDocs.map((b) => [String(b.stockItemId), b]));

    const formattedItems = validItems.map((item) => {
      const stock = stockMap.get(String(item.stockItemId));
      const balance = balanceMap.get(String(item.stockItemId));
      const multiplier = stock?.multiplier || Number(item.multiplier) || 1;
      const systemQuantity = Number(item.systemQuantity ?? balance?.balanceQuantity ?? 0);
      const systemTotalQuantity = Number(
        item.systemTotalQuantity ?? balance?.balanceTotalQuantity ?? systemQuantity * multiplier
      );
      const physicalQuantity = Number(item.physicalQuantity ?? item.countedQuantity ?? 0);
      const physicalTotalQuantity = Number((physicalQuantity * multiplier).toFixed(4));
      const differenceQuantity = Number((physicalQuantity - systemQuantity).toFixed(4));
      const differenceTotalQuantity = Number((physicalTotalQuantity - systemTotalQuantity).toFixed(4));

      return {
        ...item,
        systemQuantity,
        systemTotalQuantity,
        physicalQuantity,
        physicalTotalQuantity,
        differenceQuantity,
        differenceTotalQuantity,
        unit: item.unit || stock?.unit,
        baseUnit: item.baseUnit || stock?.baseUnit,
        multiplier
      };
    });

    const countCode = await generateCode('CNT', StockCount, 'countCode');
    const stockCount = new StockCount({
      warehouseId,
      countDate: countDate || new Date(),
      notes,
      items: formattedItems,
      totalItems: formattedItems.length,
      countCode,
      countedBy: req.user._id,
      status: 'in_progress'
    });
    await stockCount.save();
    res.status(201).json({ success: true, data: stockCount });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const reconcileStockCount = async (req, res) => {
  try {
    const { approvalComment, comments, notes } = req.body || {};
    const reconcileNote = approvalComment || comments || notes;

    const count = await StockCount.findById(req.params.id);
    if (!count) {
      return res.status(404).json({ success: false, message: 'Stock count not found' });
    }
    if (count.status === 'reconciled') {
      return res.status(400).json({ success: false, message: 'Stock count is already reconciled' });
    }
    if (count.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot reconcile a cancelled stock count' });
    }

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      for (const item of count.items) {
        let balance = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: count.warehouseId
        }).session(session);

        if (!balance && item.physicalQuantity > 0) {
          balance = new StockBalance({
            stockItemId: item.stockItemId,
            warehouseId: count.warehouseId,
            balanceQuantity: 0,
            balanceTotalQuantity: 0,
            reservedQuantity: 0,
            reservedTotalQuantity: 0,
            availableQuantity: 0,
            availableTotalQuantity: 0
          });
        }

        if (balance) {
          const prevQty = balance.balanceQuantity;
          const diff = Number((item.physicalQuantity - prevQty).toFixed(4));
          const diffTotal = Number((item.physicalTotalQuantity - balance.balanceTotalQuantity).toFixed(4));

          balance.balanceQuantity = Number(item.physicalQuantity.toFixed(4));
          balance.balanceTotalQuantity = Number(item.physicalTotalQuantity.toFixed(4));
          balance.availableQuantity = Number(
            (balance.balanceQuantity - balance.reservedQuantity).toFixed(4)
          );
          balance.availableTotalQuantity = Number(
            (balance.balanceTotalQuantity - balance.reservedTotalQuantity).toFixed(4)
          );
          balance.lastMovementDate = new Date();
          await balance.save(opts);

          const stockItemDoc = await StockItem.findById(item.stockItemId).session(session);
          if (stockItemDoc) {
            await checkAndCreateAutoPurchaseRequest({
              stockItem: stockItemDoc,
              availableQuantity: balance.availableQuantity,
              userId: req.user?._id,
              session
            });
          }

          if (diff !== 0) {
            const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
            const movement = new StockMovement({
              movementCode,
              stockItemId: item.stockItemId,
              warehouseId: count.warehouseId,
              movementType: diff >= 0 ? 'adjustment_plus' : 'adjustment_minus',
              referenceType: 'StockCount',
              referenceId: count._id,
              quantityIn: diff >= 0 ? diff : 0,
              quantityOut: diff < 0 ? Math.abs(diff) : 0,
              totalQuantityIn: diff >= 0 ? diffTotal : 0,
              totalQuantityOut: diff < 0 ? Math.abs(diffTotal) : 0,
              balanceQuantityAfter: balance.balanceQuantity,
              balanceTotalQuantityAfter: balance.balanceTotalQuantity,
              unit: item.unit || 'pcs',
              baseUnit: item.baseUnit || 'pcs',
              multiplier: item.multiplier || 1,
              performedBy: req.user._id,
              movementDate: new Date(),
              notes: `Stock Count Reconciliation: ${count.countCode}${reconcileNote ? ` (${reconcileNote})` : ''}`
            });
            await movement.save(opts);
          }
        }
      }

      count.status = 'reconciled';
      count.approvedBy = req.user._id;
      count.approvedAt = new Date();
      if (reconcileNote) {
        count.approvalComment = reconcileNote;
      }
      await count.save(opts);
    });

    res.json({ success: true, message: 'Stock count reconciled with inventory', data: count });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const cancelStockCount = async (req, res) => {
  try {
    const { rejectionReason, comments, notes } = req.body || {};
    const count = await StockCount.findById(req.params.id);
    if (!count) {
      return res.status(404).json({ success: false, message: 'Stock count not found' });
    }
    if (count.status === 'reconciled') {
      return res.status(400).json({ success: false, message: 'Cannot cancel a reconciled stock count' });
    }
    if (count.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Stock count is already cancelled' });
    }

    const reasonText = rejectionReason || comments || notes || 'Cancelled by Management';
    count.status = 'cancelled';
    count.approvalComment = reasonText;
    count.approvedBy = req.user._id;
    count.approvedAt = new Date();
    await count.save();

    res.json({ success: true, message: 'Stock count cancelled', data: count });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 7. Asset & Maintenance Controllers
// ==========================================

export const getAssetRegisters = async (req, res) => {
  try {
    const assets = await AssetRegister.find()
      .populate('warehouseId', 'name code')
      .populate('supplierId', 'name code')
      .populate('assignedTo', 'firstName lastName employeeNumber')
      .sort({ createdAt: -1 });
    res.json({ success: true, count: assets.length, data: assets });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAssetRegisterById = async (req, res) => {
  try {
    const asset = await AssetRegister.findById(req.params.id)
      .populate('warehouseId', 'name code')
      .populate('supplierId', 'name code phone')
      .populate('assignedTo', 'firstName lastName employeeNumber');

    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found' });
    }

    const maintenances = await AssetMaintenance.find({ assetId: asset._id }).sort({
      maintenanceDate: -1
    });

    // Universal Evidence Table integration for Asset manuals/warranty
    const evidence = await getEvidenceForEntity('AssetRegister', asset._id);

    res.json({
      success: true,
      data: {
        ...asset.toObject(),
        maintenances,
        evidence: evidence?.attachments || []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createAssetRegister = async (req, res) => {
  try {
    const assetCode = await generateCode('AST', AssetRegister, 'assetCode');
    const asset = new AssetRegister({ ...req.body, assetCode });
    await asset.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      await attachFilesToEvidence({
        entityType: 'AssetRegister',
        entityId: asset._id,
        files: req.files?.length > 0 ? req.files : req.body.attachments,
        user: req.user,
        title: `${asset.name} Warranty & Purchase Document`
      });
    }

    res.status(201).json({ success: true, data: asset });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateAssetRegister = async (req, res) => {
  try {
    const asset = await AssetRegister.findByIdAndUpdate(req.params.id, req.body, {
      new: true
    });
    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found' });
    }
    res.json({ success: true, data: asset });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const getAssetMaintenances = async (req, res) => {
  try {
    const { assetId } = req.query;
    const query = assetId ? { assetId } : {};
    const maintenances = await AssetMaintenance.find(query)
      .populate('assetId', 'name assetCode')
      .populate('performedBy', 'email')
      .sort({ maintenanceDate: -1 });
    res.json({ success: true, count: maintenances.length, data: maintenances });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createAssetMaintenance = async (req, res) => {
  try {
    const maintenanceCode = await generateCode('MNT', AssetMaintenance, 'maintenanceCode');
    const maintenance = new AssetMaintenance({
      ...req.body,
      maintenanceCode,
      performedBy: req.user._id
    });
    await maintenance.save();
    res.status(201).json({ success: true, data: maintenance });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ==========================================
// 8. End of Day Store Reports
// ==========================================

export const getEndOfDayReports = async (req, res) => {
  try {
    const { warehouseId } = req.query;
    const query = warehouseId ? { warehouseId } : {};
    const reports = await EndOfDayReport.find(query)
      .populate('warehouseId', 'name code')
      .populate('preparedBy', 'email')
      .sort({ reportDate: -1 });
    res.json({ success: true, count: reports.length, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const generateEndOfDayReport = async (req, res) => {
  try {
    const { warehouseId, reportDate = new Date() } = req.body;
    const reportCode = await generateCode('EOD', EndOfDayReport, 'reportCode');

    // Aggregate movements for the day
    const startOfDay = new Date(reportDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(reportDate);
    endOfDay.setHours(23, 59, 59, 999);

    const movements = await StockMovement.find({
      warehouseId,
      movementDate: { $gte: startOfDay, $lte: endOfDay }
    });

    let receivedTotalQuantity = 0;
    let issuedTotalQuantity = 0;
    let returnedTotalQuantity = 0;
    let wasteTotalQuantity = 0;

    for (const m of movements) {
      if (m.movementType === 'grv_receipt') receivedTotalQuantity += m.totalQuantityIn;
      if (m.movementType === 'siv_issue') issuedTotalQuantity += m.totalQuantityOut;
      if (m.movementType === 'staff_return') returnedTotalQuantity += m.totalQuantityIn;
      if (m.movementType === 'waste') wasteTotalQuantity += m.totalQuantityOut;
    }

    const balances = await StockBalance.find({ warehouseId });
    const closingTotalQuantity = balances.reduce((sum, b) => sum + (b.balanceTotalQuantity || 0), 0);

    const report = new EndOfDayReport({
      reportCode,
      warehouseId,
      reportDate,
      openingTotalQuantity: closingTotalQuantity - receivedTotalQuantity - returnedTotalQuantity + issuedTotalQuantity + wasteTotalQuantity,
      receivedTotalQuantity,
      issuedTotalQuantity,
      returnedTotalQuantity,
      wasteTotalQuantity,
      closingTotalQuantity,
      preparedBy: req.user._id
    });

    await report.save();
    res.status(201).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ==========================================
// 7. CAO / Management Delete Handlers
// ==========================================

const deleteInventoryRecord = async (Model, req, res, label) => {
  try {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: `${label} not found` });
    }
    res.json({ success: true, message: `${label} deleted` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteStockBalance = (req, res) =>
  deleteInventoryRecord(StockBalance, req, res, 'Stock balance');

export const deleteStockMovement = (req, res) =>
  deleteInventoryRecord(StockMovement, req, res, 'Stock movement');

export const deleteWarehouseLocation = (req, res) =>
  deleteInventoryRecord(WarehouseLocation, req, res, 'Warehouse location');

export const deleteStockAdjustment = (req, res) =>
  deleteInventoryRecord(StockAdjustment, req, res, 'Stock adjustment');

export const deleteStockTransfer = (req, res) =>
  deleteInventoryRecord(StockTransfer, req, res, 'Stock transfer');

export const deleteStockCount = (req, res) =>
  deleteInventoryRecord(StockCount, req, res, 'Stock count');

export const deleteEndOfDayReport = (req, res) =>
  deleteInventoryRecord(EndOfDayReport, req, res, 'End of day report');

// ==========================================
// Store Configuration (Auto Purchase Request)
// ==========================================

export const getStoreConfig = async (req, res) => {
  try {
    let config = await StoreConfig.findOne({ key: 'default' });
    if (!config) {
      config = await StoreConfig.create({ key: 'default', autoPurchaseRequestEnabled: false });
    }
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateStoreConfig = async (req, res) => {
  try {
    const enabled = Boolean(req.body.autoPurchaseRequestEnabled);
    const config = await StoreConfig.findOneAndUpdate(
      { key: 'default' },
      {
        key: 'default',
        autoPurchaseRequestEnabled: enabled,
        updatedBy: req.user._id
      },
      { upsert: true, new: true }
    );

    let generatedPRs = [];
    if (enabled) {
      generatedPRs = await scanLowStockAndCreateAutoPRs(req.user._id);
    }

    res.json({
      success: true,
      data: config,
      autoCreatedCount: generatedPRs.length,
      message: enabled
        ? `Auto Purchase Request enabled.${generatedPRs.length > 0 ? ` Created ${generatedPRs.length} PR(s) for items at/below minimum safety stock.` : ''}`
        : 'Auto Purchase Request disabled.'
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
