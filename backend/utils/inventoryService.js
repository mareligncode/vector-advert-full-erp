import mongoose from 'mongoose';
import StockItem from '../models/StockItem.js';
import StockBalance from '../models/StockBalance.js';
import StockMovement from '../models/StockMovement.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import CreditTransaction from '../models/CreditTransaction.js';
import StaffRequest from '../models/StaffRequest.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import StoreConfig from '../models/StoreConfig.js';

/**
 * Execute operations within a MongoDB transaction if replica set is enabled;
 * otherwise fallback to standard sequential execution for standalone dev instances.
 */
export async function withTransaction(fn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    session.startTransaction();
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    if (session) {
      try {
        await session.abortTransaction();
      } catch (abortErr) {
        // Ignore abort error if transaction was already aborted or not supported
      }
    }
    // If standalone MongoDB does not support transactions, execute directly
    const msg = error?.message || '';
    const origMsg = error?.originalError?.message || error?.originalError?.errmsg || '';
    const combinedMsg = `${msg} ${origMsg}`;
    if (
      combinedMsg.includes('replica set') ||
      combinedMsg.includes('Transaction numbers are only allowed') ||
      combinedMsg.includes('Transactions are not supported') ||
      combinedMsg.includes('does not support retryable writes') ||
      combinedMsg.includes('retryWrites=false')
    ) {
      return await fn(null);
    }
    throw error;
  } finally {
    if (session) {
      session.endSession();
    }
  }
}

/**
 * Calculate derived rational multiplier and total quantity
 */
export function calculateQuantityRelationship({
  quantity = 0,
  multiplierNumerator = 1,
  multiplierDenominator = 1
}) {
  const num =
    multiplierNumerator !== undefined && multiplierNumerator !== null
      ? Number(multiplierNumerator)
      : 1;
  const den =
    multiplierDenominator !== undefined && multiplierDenominator !== null
      ? Number(multiplierDenominator)
      : 1;
  if (den === 0) {
    throw new Error('multiplierDenominator cannot be zero');
  }
  const multiplier = Number((num / den).toFixed(6));
  const totalQuantity = Number((Number(quantity) * multiplier).toFixed(4));
  return {
    multiplierNumerator: num,
    multiplierDenominator: den,
    multiplier,
    totalQuantity
  };
}

/**
 * Calculate Moving Weighted Average Cost (MAC) per base unit
 */
export function calculateMovingAverageCost({
  currentBaseQty = 0,
  currentAvgCost = 0,
  incomingBaseQty = 0,
  incomingUnitCostPerBaseUnit = 0
}) {
  const curQty = Math.max(0, Number(currentBaseQty) || 0);
  const curCost = Math.max(0, Number(currentAvgCost) || 0);
  const incQty = Math.max(0, Number(incomingBaseQty) || 0);
  const incCost = Math.max(0, Number(incomingUnitCostPerBaseUnit) || 0);

  const totalBaseQty = curQty + incQty;
  if (totalBaseQty <= 0) {
    return incCost > 0 ? incCost : curCost;
  }

  const newAvgCost = (curQty * curCost + incQty * incCost) / totalBaseQty;
  return Number(newAvgCost.toFixed(4));
}

/**
 * Generate sequential/timestamped code for records (e.g. GRV-2026-0001)
 */
export async function generateCode(prefix, Model, fieldName = 'code') {
  const currentYear = new Date().getFullYear();
  const searchPattern = new RegExp(`^${prefix}-${currentYear}-(\\d+)`);

  const latest = await Model.findOne({ [fieldName]: searchPattern })
    .sort({ createdAt: -1 })
    .lean();

  const getNestedVal = (obj, path) =>
    path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

  const val = latest ? (latest[fieldName] || getNestedVal(latest, fieldName)) : undefined;

  let nextSequence = 1;
  if (val) {
    const match = String(val).match(searchPattern);
    if (match && match[1]) {
      nextSequence = parseInt(match[1], 10) + 1;
    }
  }

  let candidate = `${prefix}-${currentYear}-${String(nextSequence).padStart(4, '0')}`;
  let exists = await Model.exists({ [fieldName]: candidate });
  while (exists) {
    nextSequence++;
    candidate = `${prefix}-${currentYear}-${String(nextSequence).padStart(4, '0')}`;
    exists = await Model.exists({ [fieldName]: candidate });
  }

  return candidate;
}

/**
 * Generate the next unique StockItem code continuing from the highest existing STK-YYYY-XXXX code
 */
export async function generateNextStockCode(usedCodes = new Set(), session = null) {
  const currentYear = new Date().getFullYear();
  const yearPattern = new RegExp(`^STK-${currentYear}-(\\d+)$`, 'i');
  const existing = await StockItem.find({ code: yearPattern })
    .select('code')
    .session(session)
    .lean();

  let maxSeq = 0;
  for (const doc of existing) {
    const m = String(doc.code || '').match(yearPattern);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  for (const code of usedCodes) {
    const m = String(code || '').match(yearPattern);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `STK-${currentYear}-${String(nextSeq).padStart(4, '0')}`;
  while (
    usedCodes.has(candidate) ||
    (await StockItem.exists({ code: candidate }).session(session))
  ) {
    nextSeq++;
    candidate = `STK-${currentYear}-${String(nextSeq).padStart(4, '0')}`;
  }
  return candidate;
}

/**
 * Atomic processing of GRV Storekeeper Acceptance
 * 1. Checks item existence or auto-registers new StockItem
 * 2. Upserts StockBalance in target warehouse
 * 3. Recalculates Moving Weighted Average Cost
 * 4. Logs immutable StockMovement
 * 5. Updates PurchaseOrder received & remaining quantities
 * 6. Generates CreditTransaction if credit terms apply
 */
export async function processGRVAcceptance({
  grv,
  storeKeeperId,
  storeKeeperComment = '',
  deliveryStatus = 'fully_delivered',
  deliveryStatusRemarks = '',
  session = null
}) {
  const opts = session ? { session } : {};
  const acceptedMovements = [];

  for (const item of grv.items) {
    const acceptedQty = Number(item.acceptedQuantity) || 0;
    if (acceptedQty <= 0) continue;

    const acceptedTotalQty =
      Number(item.acceptedTotalQuantity) ||
      acceptedQty * (Number(item.multiplier) || 1);

    let stockItem = null;

    // Check if item exists in StockItem catalog
    if (item.stockItemId) {
      stockItem = await StockItem.findById(item.stockItemId).session(session);
    } else if (item.itemCode) {
      stockItem = await StockItem.findOne({ code: item.itemCode }).session(session);
    } else if (item.itemName) {
      stockItem = await StockItem.findOne({
        name: new RegExp(`^${item.itemName.trim()}$`, 'i')
      }).session(session);
    }

    // Auto-register new StockItem if item is new or not found
    if (!stockItem) {
      let generatedItemCode = item.itemCode ? String(item.itemCode).trim() : '';
      if (
        !generatedItemCode ||
        (await StockItem.exists({ code: generatedItemCode }).session(session))
      ) {
        generatedItemCode = await generateNextStockCode(new Set(), session);
      }
      const unitCost = Number(item.unitCost) || 0;
      const multNum = Number(item.multiplierNumerator) || 1;
      const multDen = Number(item.multiplierDenominator) || 1;
      const multiplier =
        Number(item.multiplier) || (multDen !== 0 ? Number((multNum / multDen).toFixed(6)) : 1);
      const avgCostPerBase = multiplier > 0 ? unitCost / multiplier : unitCost;
      const reorderQty = Number(item.reorderLevelQuantity) || 0;
      const minQty = Number(item.minimumStockQuantity) || 0;
      const maxQty = Number(item.maximumStockQuantity) || 0;

      const newStockItemData = {
        code: generatedItemCode,
        name: item.itemName,
        description: item.description || '',
        category: item.category || 'General Inventory',
        itemType: item.itemType || 'inventory',
        unit: item.unit || 'pcs',
        baseUnit: item.baseUnit || item.unit || 'pcs',
        multiplierNumerator: multNum,
        multiplierDenominator: multDen,
        multiplier,
        reorderLevelQuantity: reorderQty,
        reorderLevelTotalQuantity: Number((reorderQty * multiplier).toFixed(4)),
        minimumStockQuantity: minQty,
        minimumStockTotalQuantity: Number((minQty * multiplier).toFixed(4)),
        maximumStockQuantity: maxQty,
        maximumStockTotalQuantity: Number((maxQty * multiplier).toFixed(4)),
        initialQuantity: acceptedQty,
        unitCost,
        totalValuation: Number((acceptedQty * unitCost).toFixed(2)),
        averageUnitCost: Number(avgCostPerBase.toFixed(4)),
        defaultWarehouseId: grv.warehouseId,
        supplierId: grv.supplierId,
        stockStatus: 'in_stock',
        autoRegisteredFromGRV: true,
        status: 'active'
      };

      const [createdItem] = await StockItem.create([newStockItemData], opts);
      stockItem = createdItem;
      item.stockItemId = createdItem._id;
      item.itemCode = createdItem.code;
    }

    // Find or create StockBalance for warehouse and location
    const balanceQuery = {
      stockItemId: stockItem._id,
      warehouseId: grv.warehouseId,
      locationId: item.targetLocationId || null,
      batchNumber: item.batchNumber || null
    };

    let stockBalance = await StockBalance.findOne(balanceQuery).session(session);
    if (!stockBalance) {
      stockBalance = new StockBalance({
        ...balanceQuery,
        binLocation: item.binLocation || '',
        balanceQuantity: 0,
        balanceTotalQuantity: 0,
        reservedQuantity: 0,
        reservedTotalQuantity: 0,
        availableQuantity: 0,
        availableTotalQuantity: 0,
        lotNumber: item.lotNumber || '',
        expiryDate: item.expiryDate || null,
        lastMovementDate: new Date()
      });
    }

    // Capture previous balances for moving cost calculation
    const prevBaseQty = stockBalance.balanceTotalQuantity || 0;
    const prevAvgCost = stockItem.averageUnitCost || 0;
    const incomingCostPerBase =
      item.multiplier > 0 ? item.unitCost / item.multiplier : item.unitCost;

    // Increment balances
    stockBalance.balanceQuantity = Number(
      (stockBalance.balanceQuantity + acceptedQty).toFixed(4)
    );
    stockBalance.balanceTotalQuantity = Number(
      (stockBalance.balanceTotalQuantity + acceptedTotalQty).toFixed(4)
    );
    stockBalance.availableQuantity = Number(
      (stockBalance.balanceQuantity - stockBalance.reservedQuantity).toFixed(4)
    );
    stockBalance.availableTotalQuantity = Number(
      (
        stockBalance.balanceTotalQuantity - stockBalance.reservedTotalQuantity
      ).toFixed(4)
    );
    stockBalance.lastMovementDate = new Date();
    await stockBalance.save(opts);

    // Update Moving Weighted Average Cost on Master Item
    const updatedAvgCost = calculateMovingAverageCost({
      currentBaseQty: prevBaseQty,
      currentAvgCost: prevAvgCost,
      incomingBaseQty: acceptedTotalQty,
      incomingUnitCostPerBaseUnit: incomingCostPerBase
    });

    stockItem.unitCost = item.unitCost;
    stockItem.averageUnitCost = updatedAvgCost;
    stockItem.stockStatus =
      stockBalance.availableQuantity > stockItem.reorderLevelQuantity
        ? 'in_stock'
        : 'low_stock';
    await stockItem.save(opts);

    // Create immutable StockMovement
    const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
    const movement = new StockMovement({
      movementCode,
      stockItemId: stockItem._id,
      warehouseId: grv.warehouseId,
      locationId: item.targetLocationId || null,
      movementType: 'grv_receipt',
      referenceType: 'GoodsReceivedVoucher',
      referenceId: grv._id,
      quantityIn: acceptedQty,
      quantityOut: 0,
      totalQuantityIn: acceptedTotalQty,
      totalQuantityOut: 0,
      balanceQuantityAfter: stockBalance.balanceQuantity,
      balanceTotalQuantityAfter: stockBalance.balanceTotalQuantity,
      unit: item.unit,
      baseUnit: item.baseUnit,
      multiplierNumerator: item.multiplierNumerator,
      multiplierDenominator: item.multiplierDenominator,
      multiplier: item.multiplier,
      unitCost: item.unitCost,
      totalCost: item.totalCost || acceptedQty * item.unitCost,
      batchNumber: item.batchNumber || '',
      lotNumber: item.lotNumber || '',
      expiryDate: item.expiryDate || null,
      performedBy: storeKeeperId,
      movementDate: new Date(),
      notes: `Store GRV Receipt: ${grv.grvCode} - ${storeKeeperComment}`
    });
    await movement.save(opts);
    acceptedMovements.push(movement);
  }

  // Generate official store acceptance sequence number
  const storeGrvNumber = await generateCode('SGRV', grv.constructor, 'storeGrvNumber');
  grv.storeGrvNumber = storeGrvNumber;
  grv.storeKeeperId = storeKeeperId;
  grv.storeAcceptedAt = new Date();
  grv.storeKeeperComment = storeKeeperComment;
  grv.deliveryStatus = deliveryStatus;
  grv.deliveryStatusRemarks = deliveryStatusRemarks;
  grv.status =
    grv.totalAcceptedQuantity + 1e-6 >= grv.totalReceivedQuantity
      ? 'accepted'
      : 'partially_accepted';

  await grv.save(opts);

  // Update PurchaseOrder if linked
  if (grv.purchaseOrderId) {
    const po = await PurchaseOrder.findById(grv.purchaseOrderId).session(session);
    if (po) {
      let allFulfilled = true;
      for (const poItem of po.items) {
        const matchingGrvItems = grv.items.filter(
          (gi) =>
            gi.purchaseOrderItemId &&
            gi.purchaseOrderItemId.toString() === poItem._id.toString()
        );
        for (const mItem of matchingGrvItems) {
          poItem.receivedQuantity = Number(
            (poItem.receivedQuantity + (mItem.acceptedQuantity || 0)).toFixed(4)
          );
          poItem.receivedTotalQuantity = Number(
            (
              poItem.receivedTotalQuantity +
              (mItem.acceptedTotalQuantity || 0)
            ).toFixed(4)
          );
        }
        poItem.remainingQuantity = Math.max(
          0,
          Number((poItem.quantity - poItem.receivedQuantity).toFixed(4))
        );
        poItem.remainingTotalQuantity = Math.max(
          0,
          Number((poItem.totalQuantity - poItem.receivedTotalQuantity).toFixed(4))
        );
        if (poItem.receivedQuantity >= poItem.quantity) {
          poItem.fulfillmentStatus = 'fulfilled';
        } else if (poItem.receivedQuantity > 0) {
          poItem.fulfillmentStatus = 'partially_fulfilled';
          allFulfilled = false;
        } else {
          allFulfilled = false;
        }
      }

      po.status = allFulfilled ? 'completed' : 'partially_received';
      await po.save(opts);

      // Create Finance CreditTransaction if payable
      if (po.paymentTerms && po.paymentTerms.toLowerCase().includes('credit')) {
        const transactionCode = await generateCode(
          'CTX',
          CreditTransaction,
          'transactionCode'
        );
        const creditTx = new CreditTransaction({
          transactionCode,
          supplierId: grv.supplierId,
          purchaseOrderId: po._id,
          grvId: grv._id,
          transactionType: 'invoice_credit',
          transactionDate: new Date(),
          dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // Default 30 days
          description: `Payable bill for accepted GRV ${grv.grvCode} (PO ${po.purchaseOrderCode})`,
          creditAmount: grv.totalAmount,
          debitAmount: 0,
          balance: grv.totalAmount,
          paymentStatus: 'unpaid',
          createdBy: storeKeeperId,
          notes: storeKeeperComment
        });
        await creditTx.save(opts);
      }
    }
  }

  return { grv, acceptedMovements };
}

/**
 * Reserve stock when a StaffRequest is approved
 */
export async function reserveStockForRequest({ staffRequest, session = null }) {
  const opts = session ? { session } : {};
  for (const item of staffRequest.items) {
    if (item.approvalStatus !== 'approved' || item.approvedQuantity <= 0) continue;

    const balance = await StockBalance.findOne({
      stockItemId: item.stockItemId,
      warehouseId: staffRequest.warehouseId
    }).session(session);

    if (!balance) {
      throw new Error(
        `Cannot approve item ${item.itemName}: Stock balance record does not exist in target warehouse.`
      );
    }

    if (balance.availableQuantity < item.approvedQuantity) {
      throw new Error(
        `Insufficient available stock for ${item.itemName}. Available: ${balance.availableQuantity}, Approved: ${item.approvedQuantity}`
      );
    }

    balance.reservedQuantity = Number(
      (balance.reservedQuantity + item.approvedQuantity).toFixed(4)
    );
    balance.reservedTotalQuantity = Number(
      (balance.reservedTotalQuantity + item.approvedTotalQuantity).toFixed(4)
    );
    balance.availableQuantity = Number(
      (balance.balanceQuantity - balance.reservedQuantity).toFixed(4)
    );
    balance.availableTotalQuantity = Number(
      (balance.balanceTotalQuantity - balance.reservedTotalQuantity).toFixed(4)
    );
    await balance.save(opts);
  }
}

/**
 * Process Store Issue Voucher (SIV) dispensing stock
 */
export async function processSIVIssuance({ siv, issuedBy, session = null }) {
  const opts = session ? { session } : {};
  const movements = [];

  for (const item of siv.items) {
    const issuedQty = Number(item.issuedQuantity) || 0;
    if (issuedQty <= 0) continue;

    const issuedTotalQty =
      Number(item.issuedTotalQuantity) ||
      issuedQty * (Number(item.multiplier) || 1);

    const balance = await StockBalance.findOne({
      stockItemId: item.stockItemId,
      warehouseId: siv.warehouseId
    }).session(session);

    if (!balance || balance.balanceQuantity < issuedQty) {
      throw new Error(
        `Insufficient on-hand stock for item ${item.itemName} in issuing warehouse.`
      );
    }

    // Decrement physical and reserved balances
    balance.balanceQuantity = Number(
      (balance.balanceQuantity - issuedQty).toFixed(4)
    );
    balance.balanceTotalQuantity = Number(
      (balance.balanceTotalQuantity - issuedTotalQty).toFixed(4)
    );
    balance.reservedQuantity = Math.max(
      0,
      Number((balance.reservedQuantity - (item.approvedQuantity || issuedQty)).toFixed(4))
    );
    balance.reservedTotalQuantity = Math.max(
      0,
      Number(
        (
          balance.reservedTotalQuantity -
          (item.approvedTotalQuantity || issuedTotalQty)
        ).toFixed(4)
      )
    );
    balance.availableQuantity = Number(
      (balance.balanceQuantity - balance.reservedQuantity).toFixed(4)
    );
    balance.availableTotalQuantity = Number(
      (balance.balanceTotalQuantity - balance.reservedTotalQuantity).toFixed(4)
    );
    balance.lastMovementDate = new Date();
    await balance.save(opts);

    // Update StockItem status
    const stockItem = await StockItem.findById(item.stockItemId).session(session);
    if (stockItem) {
      item.unitCost = stockItem.averageUnitCost;
      item.totalCost = Number((issuedTotalQty * stockItem.averageUnitCost).toFixed(2));
      stockItem.stockStatus =
        balance.availableQuantity <= 0
          ? 'out_of_stock'
          : balance.availableQuantity <= stockItem.reorderLevelQuantity
          ? 'low_stock'
          : 'in_stock';
      await stockItem.save(opts);

      await checkAndCreateAutoPurchaseRequest({
        stockItem,
        availableQuantity: balance.availableQuantity,
        userId: issuedBy,
        session
      });
    }

    // Log StockMovement
    const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
    const movement = new StockMovement({
      movementCode,
      stockItemId: item.stockItemId,
      warehouseId: siv.warehouseId,
      movementType: 'siv_issue',
      referenceType: 'StoreIssueVoucher',
      referenceId: siv._id,
      quantityIn: 0,
      quantityOut: issuedQty,
      totalQuantityIn: 0,
      totalQuantityOut: issuedTotalQty,
      balanceQuantityAfter: balance.balanceQuantity,
      balanceTotalQuantityAfter: balance.balanceTotalQuantity,
      unit: item.unit,
      baseUnit: item.baseUnit,
      multiplierNumerator: item.multiplierNumerator,
      multiplierDenominator: item.multiplierDenominator,
      multiplier: item.multiplier,
      unitCost: item.unitCost,
      totalCost: item.totalCost,
      performedBy: issuedBy,
      movementDate: new Date(),
      notes: `SIV Issue: ${siv.sivCode}`
    });
    await movement.save(opts);
    movements.push(movement);
  }

  // Update StaffRequest issued status
  if (siv.staffRequestId) {
    const staffReq = await StaffRequest.findById(siv.staffRequestId).session(session);
    if (staffReq) {
      let allIssued = true;
      for (const rItem of staffReq.items) {
        const matchingSivItems = siv.items.filter(
          (si) =>
            (si.staffRequestItemId &&
              si.staffRequestItemId.toString() === rItem._id.toString()) ||
            (!si.staffRequestItemId &&
              si.stockItemId &&
              rItem.stockItemId &&
              si.stockItemId.toString() === rItem.stockItemId.toString())
        );
        for (const mItem of matchingSivItems) {
          rItem.issuedQuantity = Number(
            (rItem.issuedQuantity + (mItem.issuedQuantity || 0)).toFixed(4)
          );
          rItem.issuedTotalQuantity = Number(
            (rItem.issuedTotalQuantity + (mItem.issuedTotalQuantity || 0)).toFixed(4)
          );
        }
        if (rItem.issuedQuantity < rItem.approvedQuantity) {
          allIssued = false;
        }
      }
      staffReq.issuedStatus = allIssued ? 'fully_issued' : 'partially_issued';
      await staffReq.save(opts);
    }
  }

  return { siv, movements };
}

/**
 * Automatically send a PurchaseRequest to Purchaser when StoreConfig.autoPurchaseRequestEnabled is ON
 * and the item's available quantity reaches or drops below its minimum safety stock (minimumStockQuantity).
 * Requested quantity equals the item's reorderLevelQuantity.
 */
export async function checkAndCreateAutoPurchaseRequest({
  stockItem,
  availableQuantity,
  userId = null,
  session = null
}) {
  if (!stockItem || stockItem.isActive === false) return null;

  const opts = session ? { session } : {};
  const config = await StoreConfig.findOne({ key: 'default' }).session(session || null);
  if (!config?.autoPurchaseRequestEnabled) return null;

  const minSafety = Number(stockItem.minimumStockQuantity || 0);
  const reorderQty = Number(stockItem.reorderLevelQuantity || 0);
  const avail = Number(availableQuantity ?? 0);

  // Trigger only when item reaches or drops below minimum safety stock, and reorderLevelQuantity > 0
  if (avail > minSafety || reorderQty <= 0) return null;

  // Prevent duplicate open PRs for the same item
  const existingPR = await PurchaseRequest.findOne({
    'items.stockItemId': stockItem._id,
    approvalStatus: { $in: ['pending', 'approved'] },
    procurementStatus: { $nin: ['completed', 'cancelled', 'closed', 'delivered'] }
  }).session(session || null);
  if (existingPR) return null;

  const requesterId = userId || stockItem.createdBy;
  if (!requesterId) return null;

  const multiplier = Number(stockItem.multiplier || 1);
  const totalQty = Number((reorderQty * multiplier).toFixed(4));
  const estUnitCost = Number(stockItem.unitCost || stockItem.averageUnitCost || 0);
  const estTotalCost = Number((reorderQty * estUnitCost).toFixed(2));
  const requestCode = await generateCode('PR', PurchaseRequest, 'requestCode');

  const pr = new PurchaseRequest({
    requestCode,
    requestedBy: requesterId,
    requestType: 'store_replenishment',
    requiredDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    purpose: `Auto Replenishment: ${stockItem.name} (${stockItem.code}) reached minimum safety stock (${avail} <= ${minSafety} ${stockItem.unit})`,
    items: [
      {
        stockItemId: stockItem._id,
        isNewItem: false,
        itemType: stockItem.itemType || 'inventory',
        itemName: stockItem.name,
        itemDescription: stockItem.description || '',
        category: stockItem.category || 'General',
        quantity: reorderQty,
        unit: stockItem.unit,
        baseUnit: stockItem.baseUnit || stockItem.unit,
        multiplierNumerator: Number(stockItem.multiplierNumerator || 1),
        multiplierDenominator: Number(stockItem.multiplierDenominator || 1),
        multiplier,
        totalQuantity: totalQty,
        estimatedUnitCost: estUnitCost,
        estimatedTotalCost: estTotalCost,
        notes: `Auto-generated when available stock (${avail}) <= minimum safety (${minSafety}). Reorder qty: ${reorderQty} ${stockItem.unit}.`
      }
    ],
    totalItems: 1,
    totalQuantity: reorderQty,
    totalTotalQuantity: totalQty,
    estimatedTotalCost: estTotalCost,
    approvalStatus: 'pending',
    procurementStatus: 'unassigned'
  });

  await pr.save(opts);
  return pr;
}

/**
 * Scan all active stock items and create auto PurchaseRequests for any already at/below minimum safety stock.
 */
export async function scanLowStockAndCreateAutoPRs(userId) {
  const config = await StoreConfig.findOne({ key: 'default' });
  if (!config?.autoPurchaseRequestEnabled) return [];

  const items = await StockItem.find({ isActive: { $ne: false }, reorderLevelQuantity: { $gt: 0 } });
  const balances = await StockBalance.aggregate([
    { $group: { _id: '$stockItemId', totalAvailable: { $sum: '$availableQuantity' } } }
  ]);
  const balanceMap = new Map(balances.map((b) => [String(b._id), Number(b.totalAvailable || 0)]));

  const created = [];
  for (const item of items) {
    const avail = balanceMap.get(String(item._id)) ?? 0;
    const pr = await checkAndCreateAutoPurchaseRequest({
      stockItem: item,
      availableQuantity: avail,
      userId
    });
    if (pr) created.push(pr);
  }
  return created;
}
